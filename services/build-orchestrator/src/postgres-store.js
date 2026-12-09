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

  async createIdempotentRequest({ actorId, idempotencyKey, build }) {
    const client = await this.pool.connect();
    const requestId = randomUUID();
    const requestFingerprint = fingerprint(build);
    try {
      await client.query("BEGIN");
      const inserted = await client.query(
        `INSERT INTO build_requests
          (id, actor_id, project_id, target, git_ref, expected_sha, status)
         VALUES ($1,$2,$3,$4,$5,$6,'awaiting_approval')
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [requestId, actorId, build.projectId, build.target, build.ref, build.expectedSha]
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
    const result = await this.pool.query("SELECT * FROM build_requests WHERE id=$1", [id]);
    return result.rowCount ? mapRequest(result.rows[0]) : null;
  }

  async getOwnedRequest(id, actorId) {
    const result = await this.pool.query("SELECT * FROM build_requests WHERE id=$1 AND actor_id=$2", [id, actorId]);
    return result.rowCount ? mapRequest(result.rows[0]) : null;
  }

  async listHistory(actorId, limit = 50, offset = 0) {
    const result = await this.pool.query(
      "SELECT * FROM build_requests WHERE actor_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3",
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
    id:row.id, actorId:row.actor_id, projectId:row.project_id, target:row.target,
    ref:row.git_ref, expectedSha:row.expected_sha, sourceSha:row.source_sha,
    status:row.status, workflowRunId:row.workflow_run_id ? Number(row.workflow_run_id) : null,
    workflowRunAttempt:row.workflow_run_attempt, failureCode:row.failure_code,
    artifact:row.artifact_sha256 ? {sha256:row.artifact_sha256,size:Number(row.artifact_size),objectKey:row.artifact_object_key} : null,
    createdAt:row.created_at, updatedAt:row.updated_at
  };
}
