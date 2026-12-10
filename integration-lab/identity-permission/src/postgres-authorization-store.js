/**
 * PostgreSQL authorization adapter. Decisions that consume approvals are
 * made inside one database transaction; tenant scope is mandatory.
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
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(jsonb_build_array($1,$2)::text, 0))",
        [tenantId, principalId]
      );
      const result = await client.query(
        `INSERT INTO identity_revocations (tenant_id, principal_id, reason_code)
         VALUES ($1,$2,$3) ON CONFLICT (tenant_id, principal_id)
         DO UPDATE SET revoked_at=NOW(), reason_code=EXCLUDED.reason_code
         RETURNING tenant_id, principal_id, revoked_at`,
        [tenantId, principalId, reasonCode]
      );
      await client.query("COMMIT");
      return result.rows[0];
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      throw error;
    } finally { client.release(); }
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
       (tenant_id,approval_id,request_id,actor_id,capability,resource,access_level,
        purpose,risk,operation_digest,expires_at,approved_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [approval.tenantId,approval.approvalId,approval.requestId,approval.actorId,
       approval.capability,approval.resource,approval.access,approval.purpose,
       approval.risk,approval.operationDigest,approval.expiresAt,approval.approvedBy]
    );
  }

  // Low-level atomic consume helper retained for cross-process store contracts.
  async consumeApproval({tenantId,approvalId,operationDigest,at=new Date()}) {
    const result = await this.#pool.query(
      `UPDATE operation_approvals SET consumed_at=$4
       WHERE tenant_id=$1 AND approval_id=$2 AND operation_digest=$3
         AND expires_at > $4 AND consumed_at IS NULL
       RETURNING approval_id, consumed_at`,
      [tenantId,approvalId,operationDigest,at]
    );
    return result.rowCount === 1 ? result.rows[0] : null;
  }

  /**
   * Grant check and one-time approval consumption are atomic. FOR SHARE keeps
   * a concurrent revocation from committing between grant validation and
   * approval consumption.
   */
  async authorizeOperation({ tenantId, request, payloadDigest, at = new Date() }) {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(jsonb_build_array($1,$2)::text, 0))",
        [tenantId, request.actorId]
      );
      const revokedPrincipal = await client.query(
        "SELECT 1 FROM identity_revocations WHERE tenant_id=$1 AND principal_id=$2",
        [tenantId, request.actorId]
      );
      if (revokedPrincipal.rowCount === 1) {
        await client.query("COMMIT");
        return { allowed:false, code:"IDENTITY_REVOKED" };
      }
      const grant = await client.query(
        `SELECT grant_id, expires_at FROM permission_grants
         WHERE tenant_id=$1 AND actor_id=$2 AND capability=$3 AND resource=$4
           AND access_level=$5 AND revoked_at IS NULL AND expires_at > $6
         ORDER BY expires_at DESC LIMIT 1 FOR SHARE`,
        [tenantId,request.actorId,request.capability,request.resource,request.access,at]
      );
      if (grant.rowCount !== 1) {
        await client.query("COMMIT");
        return { allowed:false, code:"PERMISSION_DENIED" };
      }

      const approvalRequired = ["R2","R3","R4"].includes(request.risk) ||
        request.access === "write" || request.access === "execute";
      if (!approvalRequired) {
        await client.query("COMMIT");
        return {
          allowed:true, code:"AUTHORIZED", grantId:grant.rows[0].grant_id,
          expiresAt:grant.rows[0].expires_at,
          expiresInMs:Math.max(0, new Date(grant.rows[0].expires_at).getTime()-at.getTime())
        };
      }

      if (!request.approvalId) {
        await client.query("COMMIT");
        return { allowed:false, code:"APPROVAL_REQUIRED" };
      }
      const consumed = await client.query(
        `UPDATE operation_approvals SET consumed_at=$11
         WHERE tenant_id=$1 AND approval_id=$2 AND request_id=$3 AND actor_id=$4
           AND capability=$5 AND resource=$6 AND access_level=$7 AND purpose=$8
           AND risk=$9 AND operation_digest=$10 AND expires_at > $11
           AND consumed_at IS NULL
         RETURNING approval_id`,
        [tenantId,request.approvalId,request.id,request.actorId,request.capability,
         request.resource,request.access,request.purpose,request.risk,payloadDigest,
         at]
      );
      if (consumed.rowCount !== 1) {
        const exists = await client.query(
          "SELECT consumed_at FROM operation_approvals WHERE tenant_id=$1 AND approval_id=$2",
          [tenantId,request.approvalId]
        );
        await client.query("COMMIT");
        return {
          allowed:false,
          code: exists.rowCount && exists.rows[0].consumed_at ? "APPROVAL_REPLAYED" : "APPROVAL_MISMATCH"
        };
      }
      await client.query("COMMIT");
      return {
        allowed:true, code:"AUTHORIZED_WITH_APPROVAL",
        grantId:grant.rows[0].grant_id, expiresAt:grant.rows[0].expires_at,
        expiresInMs:Math.max(0,new Date(grant.rows[0].expires_at).getTime()-at.getTime())
      };
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      throw error;
    } finally {
      client.release();
    }
  }

  async appendAudit(event) {
    await this.#pool.query(
      `INSERT INTO authorization_audit_events
       (tenant_id,actor_id,operation_id,outcome,decision_code,metadata)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      [event.tenantId,event.actorId??null,event.operationId??null,
       event.outcome,event.decisionCode,JSON.stringify(event.metadata??{})]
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
          [event.tenantId,event.actorId??null,event.operationId??null,
           event.outcome,event.decisionCode,JSON.stringify(event.metadata??{})]
        )
      };
      const result = await work(tx);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      throw error;
    } finally { client.release(); }
  }

  async close() { await this.#pool.end(); }
}
