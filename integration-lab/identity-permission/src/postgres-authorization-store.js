/**
 * PostgreSQL persistence adapter for the sandbox authorization contracts.
 * Pool is injected so this module does not own connection credentials.
 */
export class PostgresAuthorizationStore {
  #pool;
  constructor(pool) {
    if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
      throw new TypeError("A PostgreSQL-compatible pool is required");
    }
    this.#pool = pool;
  }

  async migrate(sql) {
    if (typeof sql !== "string" || !sql.trim()) throw new TypeError("Migration SQL required");
    await this.#pool.query(sql);
  }

  async revokePrincipal(tenantId, principalId, reasonCode = "REVOKED") {
    const result = await this.#pool.query(
      `INSERT INTO identity_revocations (tenant_id, principal_id, reason_code)
       VALUES ($1,$2,$3)
       ON CONFLICT (tenant_id, principal_id)
       DO UPDATE SET revoked_at = NOW(), reason_code = EXCLUDED.reason_code
       RETURNING tenant_id, principal_id, revoked_at`,
      [tenantId, principalId, reasonCode]
    );
    return result.rows[0];
  }

  async isPrincipalRevoked(tenantId, principalId) {
    const result = await this.#pool.query(
      "SELECT 1 FROM identity_revocations WHERE tenant_id=$1 AND principal_id=$2",
      [tenantId, principalId]
    );
    return result.rowCount === 1;
  }

  async putGrant(grant) {
    await this.#pool.query(
      `INSERT INTO permission_grants
       (tenant_id,grant_id,actor_id,capability,resource,access_level,expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [grant.tenantId,grant.grantId,grant.actorId,grant.capability,grant.resource,grant.access,grant.expiresAt]
    );
  }

  async revokeGrant(tenantId, grantId) {
    const result = await this.#pool.query(
      `UPDATE permission_grants SET revoked_at=NOW()
       WHERE tenant_id=$1 AND grant_id=$2 AND revoked_at IS NULL RETURNING grant_id`,
      [tenantId,grantId]
    );
    return result.rowCount === 1;
  }

  async isGrantActive(tenantId, grantId, at = new Date()) {
    const result = await this.#pool.query(
      `SELECT 1 FROM permission_grants
       WHERE tenant_id=$1 AND grant_id=$2 AND revoked_at IS NULL AND expires_at > $3`,
      [tenantId,grantId,at]
    );
    return result.rowCount === 1;
  }

  async putApproval(approval) {
    await this.#pool.query(
      `INSERT INTO operation_approvals
       (tenant_id,approval_id,operation_digest,expires_at,approved_by)
       VALUES ($1,$2,$3,$4,$5)`,
      [approval.tenantId,approval.approvalId,approval.operationDigest,approval.expiresAt,approval.approvedBy]
    );
  }

  async consumeApproval({tenantId,approvalId,operationDigest,at=new Date()}) {
    const result = await this.#pool.query(
      `UPDATE operation_approvals SET consumed_at=$5
       WHERE tenant_id=$1 AND approval_id=$2 AND operation_digest=$3
         AND expires_at > $5 AND consumed_at IS NULL
       RETURNING approval_id, consumed_at`,
      [tenantId,approvalId,operationDigest,at,at]
    );
    return result.rowCount === 1 ? result.rows[0] : null;
  }

  async appendAudit(event) {
    await this.#pool.query(
      `INSERT INTO authorization_audit_events
       (tenant_id,actor_id,operation_id,outcome,decision_code,metadata)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      [event.tenantId,event.actorId ?? null,event.operationId ?? null,
       event.outcome,event.decisionCode,JSON.stringify(event.metadata ?? {})]
    );
  }

  async transaction(work) {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const tx = {
        revokeGrant: async (tenantId, grantId) => {
          const r = await client.query(
            `UPDATE permission_grants SET revoked_at=NOW()
             WHERE tenant_id=$1 AND grant_id=$2 AND revoked_at IS NULL RETURNING grant_id`,
            [tenantId,grantId]
          );
          return r.rowCount === 1;
        },
        appendAudit: async event => client.query(
          `INSERT INTO authorization_audit_events
           (tenant_id,actor_id,operation_id,outcome,decision_code,metadata)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
          [event.tenantId,event.actorId ?? null,event.operationId ?? null,
           event.outcome,event.decisionCode,JSON.stringify(event.metadata ?? {})]
        )
      };
      const result = await work(tx);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async close() { await this.#pool.end(); }
}
