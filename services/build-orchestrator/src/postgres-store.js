import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";

const migrationUrl = new URL("../migrations/001_initial.sql", import.meta.url);
const fingerprint = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export class PostgresBuildStore {
  constructor(pool) { this.pool = pool; }

  async migrate() {
    const sql = await readFile(fileURLToPath(migrationUrl), "utf8");
    await this.pool.query(sql);
  }

  async createIdempotentRequest({ actorId, actorRoles = [], idempotencyKey, build }) {
    const client = await this.pool.connect();
    const requestId = randomUUID();
    const requestFingerprint = fingerprint(build);
    try {
      await client.query("BEGIN");
      const inserted = await client.query(
        `INSERT INTO build_requests
          (id, actor_id, actor_roles, project_id, target, git_ref, expected_sha, status)
         VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,'awaiting_approval')
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [requestId, actorId, JSON.stringify(actorRoles), build.projectId, build.target, build.ref, build.expectedSha]
      );
      if (inserted.rowCount !== 1) throw new Error("Could not reserve build request ID.");
      const keyInsert = await client.query(
        `INSERT INTO build_idempotency(actor_id,idempotency_key,request_id,fingerprint)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (actor_id,idempotency_key) DO NOTHING RETURNING request_id`,
        [actorId, idempotencyKey, requestId, requestFingerprint]
      );
      if (keyInsert.rowCount === 1) {
        await client.query(
          "INSERT INTO build_approvals(id,request_id,requested_by,decision) VALUES ($1,$2,$3,'pending')",
          [randomUUID(), requestId, actorId]
        );
        await client.query("COMMIT");
        return { created: true, request: await this.getRequest(requestId) };
      }
      await client.query("ROLLBACK");
      const existing = await this.pool.query(
        `SELECT r.*, i.fingerprint FROM build_idempotency i
         JOIN build_requests r ON r.id=i.request_id
         WHERE i.actor_id=$1 AND i.idempotency_key=$2`,
        [actorId, idempotencyKey]
      );
      if (!existing.rowCount) throw new Error("Idempotency reservation race; retry safely.");
      if (existing.rows[0].fingerprint !== requestFingerprint) {
        const error = new Error("Idempotency key already used with different input.");
        error.code = "IDEMPOTENCY_CONFLICT";
        error.status = 409;
        throw error;
      }
      return { created: false, request: mapRequest(existing.rows[0]) };
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      throw error;
    } finally { client.release(); }
  }

  async getRequest(id) {
    const result = await this.pool.query("SELECT r.*,a.expires_at AS artifact_expires_at FROM build_requests r LEFT JOIN build_artifacts a ON a.request_id=r.id WHERE r.id=$1", [id]);
    return result.rowCount ? mapRequest(result.rows[0]) : null;
  }

  async getOwnedRequest(id, actorId) {
    const result = await this.pool.query("SELECT r.*,a.expires_at AS artifact_expires_at FROM build_requests r LEFT JOIN build_artifacts a ON a.request_id=r.id WHERE r.id=$1 AND r.actor_id=$2", [id, actorId]);
    return result.rowCount ? mapRequest(result.rows[0]) : null;
  }

  async listPendingApprovals(limit=50) {
    const result=await this.pool.query(
      `SELECT r.id,r.actor_id,r.project_id,r.target,r.git_ref,r.expected_sha,r.created_at,a.id AS approval_id
       FROM build_approvals a JOIN build_requests r ON r.id=a.request_id
       WHERE a.decision='pending' AND r.status='awaiting_approval'
       ORDER BY r.created_at ASC LIMIT $1`,
      [Math.min(Math.max(limit,1),100)]
    );
    return result.rows.map(row=>({
      requestId:row.id,requesterId:row.actor_id,projectId:row.project_id,target:row.target,
      ref:row.git_ref,expectedSha:row.expected_sha,createdAt:row.created_at,approvalId:row.approval_id
    }));
  }

  async listHistory(actorId, limit = 50, offset = 0) {
    const result = await this.pool.query(
      "SELECT r.*,a.expires_at AS artifact_expires_at FROM build_requests r LEFT JOIN build_artifacts a ON a.request_id=r.id WHERE r.actor_id=$1 ORDER BY r.created_at DESC LIMIT $2 OFFSET $3",
      [actorId, Math.min(Math.max(limit,1),100), Math.max(offset,0)]
    );
    return result.rows.map(mapRequest);
  }

  async setStatus(id, status, fields = {}) {
    const allowed = new Set(["sourceSha","workflowRunId","workflowRunAttempt","failureCode"]);
    for (const key of Object.keys(fields)) if (!allowed.has(key)) throw new Error("Unsupported status field.");
    const columns = { sourceSha:"source_sha", workflowRunId:"workflow_run_id", workflowRunAttempt:"workflow_run_attempt", failureCode:"failure_code" };
    const sets = ["status=$2","updated_at=now()"];
    const values = [id,status];
    for (const [key,value] of Object.entries(fields)) {
      values.push(value);
      sets.push(`${columns[key]}=$${values.length}`);
    }
    await this.pool.query(`UPDATE build_requests SET ${sets.join(",")} WHERE id=$1`, values);
    return this.getRequest(id);
  }

  async findByRunId(runId) {
    const result=await this.pool.query("SELECT r.*,a.expires_at AS artifact_expires_at FROM build_requests r LEFT JOIN build_artifacts a ON a.request_id=r.id WHERE r.workflow_run_id=$1",[runId]);
    return result.rowCount?mapRequest(result.rows[0]):null;
  }

  async claimDispatch(requestId) {
    const result=await this.pool.query(
      "UPDATE build_requests SET status='dispatching',updated_at=now() WHERE id=$1 AND status='authorized' RETURNING id",
      [requestId]
    );
    return result.rowCount===1;
  }

  async attachArtifact({requestId,objectKey,sha256,size,packageId,certificateSha256,expiresAt}) {
    const client=await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO build_artifacts(request_id,object_key,sha256,size_bytes,package_id,signing_cert_sha256,verified_at,expires_at)
         VALUES($1,$2,$3,$4,$5,$6,now(),$7)
         ON CONFLICT(request_id) DO UPDATE SET object_key=EXCLUDED.object_key,sha256=EXCLUDED.sha256,
         size_bytes=EXCLUDED.size_bytes,package_id=EXCLUDED.package_id,signing_cert_sha256=EXCLUDED.signing_cert_sha256,
         verified_at=now(),expires_at=EXCLUDED.expires_at`,
        [requestId,objectKey,sha256,size,packageId,certificateSha256,expiresAt]
      );
      await client.query(
        "UPDATE build_requests SET status='ready',artifact_sha256=$2,artifact_size=$3,artifact_object_key=$4,updated_at=now() WHERE id=$1",
        [requestId,sha256,size,objectKey]
      );
      await client.query("COMMIT");
    } catch(error) { try { await client.query("ROLLBACK"); } catch {} throw error; }
    finally { client.release(); }
  }

  async grantBuildPermission({actorId,projectId,target,ref,grantedBy,expiresAt=null}) {
    const result=await this.pool.query(
      `INSERT INTO build_permission_grants(id,actor_id,capability,resource,project_id,target,git_ref,granted_by,expires_at)
       VALUES($1,$2,'build:request','josetdossantos/Nextory',$3,$4,$5,$6,$7) RETURNING id`,
      [randomUUID(),actorId,projectId,target,ref,grantedBy,expiresAt]
    );
    return result.rows[0].id;
  }

  async revokeBuildPermission({grantId,revokedBy}) {
    const result=await this.pool.query(
      `UPDATE build_permission_grants SET active=false,revoked_by=$2,revoked_at=now()
       WHERE id=$1 AND active=true RETURNING id`,
      [grantId,revokedBy]
    );
    return result.rowCount===1;
  }

  async createApproval(requestId, requestedBy) {
    await this.pool.query(
      "INSERT INTO build_approvals(id,request_id,requested_by,decision) VALUES ($1,$2,$3,'pending')",
      [randomUUID(),requestId,requestedBy]
    );
  }

  async decideApproval({ requestId, approverId, allow, reason }) {
    const client=await this.pool.connect();
    try {
      await client.query("BEGIN");
      const requestState=await client.query("SELECT status FROM build_requests WHERE id=$1 FOR UPDATE",[requestId]);
      if (!requestState.rowCount || requestState.rows[0].status!=="awaiting_approval") {
        await client.query("ROLLBACK"); return null;
      }
      const pending=await client.query(
        "SELECT id,requested_by FROM build_approvals WHERE request_id=$1 AND decision='pending' ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
        [requestId]
      );
      if (!pending.rowCount) { await client.query("ROLLBACK"); return null; }
      if (pending.rows[0].requested_by===approverId) {
        const error=new Error("Requester cannot approve their own build.");
        error.code="SELF_APPROVAL_FORBIDDEN"; error.status=403; throw error;
      }
      await client.query(
        "UPDATE build_approvals SET decision=$2,decided_by=$3,reason=$4,decided_at=now() WHERE id=$1",
        [pending.rows[0].id,allow?"approved":"denied",approverId,reason ?? null]
      );
      await client.query(
        "UPDATE build_requests SET status=$2,updated_at=now() WHERE id=$1 AND status='awaiting_approval'",
        [requestId,allow?"authorized":"denied"]
      );
      await client.query("COMMIT");
      return this.getRequest(requestId);
    } catch(error) { try { await client.query("ROLLBACK"); } catch {} throw error; }
    finally { client.release(); }
  }

  async recordAudit({ requestId=null, actorId=null, type, decision=null, metadata={} }) {
    await this.pool.query(
      "INSERT INTO build_audit(event_id,request_id,actor_id,event_type,decision,metadata) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",
      [randomUUID(),requestId,actorId,type,decision,JSON.stringify(metadata)]
    );
  }

  async recordWebhookDelivery({ deliveryId, eventName, payloadSha256 }) {
    const result=await this.pool.query(
      "INSERT INTO github_webhook_deliveries(delivery_id,event_name,payload_sha256) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING delivery_id",
      [deliveryId,eventName,payloadSha256]
    );
    return result.rowCount===1;
  }
}

function mapRequest(row) {
  return {
    id:row.id, actorId:row.actor_id, actorRoles:row.actor_roles ?? [], projectId:row.project_id, target:row.target,
    ref:row.git_ref, expectedSha:row.expected_sha, sourceSha:row.source_sha,
    status:row.status, workflowRunId:row.workflow_run_id ? Number(row.workflow_run_id) : null,
    workflowRunAttempt:row.workflow_run_attempt, failureCode:row.failure_code,
    artifact:row.artifact_sha256 ? {sha256:row.artifact_sha256,size:Number(row.artifact_size),objectKey:row.artifact_object_key,expiresAt:row.artifact_expires_at} : null,
    createdAt:row.created_at, updatedAt:row.updated_at
  };
}
