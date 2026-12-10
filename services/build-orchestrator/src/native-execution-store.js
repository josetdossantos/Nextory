import { randomUUID } from "node:crypto";
import { NativeExecutionError } from "./native-execution.js";

export class PostgresNativeExecutionStore {
  constructor(pool){if(!pool)throw new Error("PostgreSQL pool is required.");this.pool=pool;}
  async migrate(){const {readFile}=await import("node:fs/promises");const {fileURLToPath}=await import("node:url");const url=new URL("../migrations/002_native_execution.sql",import.meta.url);await this.pool.query(await readFile(fileURLToPath(url),"utf8"));const policyUrl=new URL("../migrations/003_native_execution_policy.sql",import.meta.url);await this.pool.query(await readFile(fileURLToPath(policyUrl),"utf8"));}
  async event(client,{jobId,tenantId,actorId=null,workerId=null,type,metadata={}}){
    await client.query("INSERT INTO native_job_events(event_id,job_id,tenant_id,actor_id,worker_id,event_type,metadata) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)",[randomUUID(),jobId,tenantId,actorId,workerId,type,JSON.stringify(metadata)]);
  }
  async enqueue(job){
    const client=await this.pool.connect();
    const id=randomUUID();
    try{
      await client.query("BEGIN");
      const inserted=await client.query(
        `INSERT INTO native_jobs(id,tenant_id,project_id,actor_id,repository,git_ref,commit_sha,template,template_version,input,status,priority,idempotency_key,max_attempts,timeout_seconds)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,'queued',$11,$12,$13,$14)
         ON CONFLICT(tenant_id,idempotency_key) DO NOTHING RETURNING *`,
        [id,job.tenantId,job.projectId,job.actorId,job.repository,job.ref,job.commitSha,job.template,job.templateVersion,JSON.stringify(job.input),job.priority,job.idempotencyKey,job.maxAttempts,job.timeoutSeconds]);
      if(inserted.rowCount){
        const row=inserted.rows[0];
        await this.event(client,{jobId:row.id,tenantId:row.tenant_id,actorId:row.actor_id,type:"job.queued",metadata:{template:row.template,commitSha:row.commit_sha}});
        await client.query("COMMIT");
        return mapJob(row);
      }
      await client.query("ROLLBACK");
      const prior=await this.pool.query("SELECT * FROM native_jobs WHERE tenant_id=$1 AND idempotency_key=$2",[job.tenantId,job.idempotencyKey]);
      if(!prior.rowCount)throw new NativeExecutionError("IDEMPOTENCY_RACE","Could not reconcile idempotent job creation.",409);
      const row=prior.rows[0];
      if(row.project_id!==job.projectId||row.repository!==job.repository||row.git_ref!==job.ref||row.commit_sha!==job.commitSha||row.template!==job.template||canonical(row.input)!==canonical(job.input))throw new NativeExecutionError("IDEMPOTENCY_CONFLICT","Idempotency key was reused with different execution input.",409);
      return mapJob(row);
    }catch(error){try{await client.query("ROLLBACK");}catch{}throw error;}finally{client.release();}
  }
  async registerWorker({id,tenantId,capabilities,maxConcurrency}){
    const result=await this.pool.query(
      `INSERT INTO native_workers(id,tenant_id,capabilities,status,max_concurrency,last_seen_at)
       VALUES($1,$2,$3::jsonb,'online',$4,now())
       ON CONFLICT(id) DO UPDATE SET capabilities=EXCLUDED.capabilities,max_concurrency=EXCLUDED.max_concurrency,status='online',last_seen_at=now(),updated_at=now()
       WHERE native_workers.tenant_id=EXCLUDED.tenant_id AND native_workers.status<>'disabled' RETURNING *`,
      [id,tenantId,JSON.stringify(capabilities),maxConcurrency]);
    if(!result.rowCount)throw new NativeExecutionError("WORKER_REGISTRATION_DENIED","Worker ID belongs to another tenant or is disabled.",403);
    return {id:result.rows[0].id,tenantId:result.rows[0].tenant_id,status:result.rows[0].status};
  }
  async leaseNext({workerId,tenantId,leaseTokenHash,leaseSeconds,workerStaleSeconds}){
    const client=await this.pool.connect();
    try{
      await client.query("BEGIN");
      const worker=await client.query(
        `SELECT * FROM native_workers WHERE id=$1 AND tenant_id=$2 AND status='online'
         AND last_seen_at>now()-($3::int * interval '1 second') FOR UPDATE`,
        [workerId,tenantId,workerStaleSeconds]);
      if(!worker.rowCount){await client.query("ROLLBACK");return null;}
      const cap=worker.rows[0].capabilities;
      const active=await client.query("SELECT count(*)::int AS n FROM native_jobs WHERE worker_id=$1 AND status IN ('leased','running') AND lease_expires_at>now()",[workerId]);
      if(active.rows[0].n>=worker.rows[0].max_concurrency){await client.query("ROLLBACK");return null;}
      const jobs=await client.query(
        `SELECT * FROM native_jobs WHERE tenant_id=$1 AND status='queued' AND template=ANY($2::text[])
         AND attempt<max_attempts ORDER BY priority DESC,queued_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED`,
        [tenantId,cap]);
      if(!jobs.rowCount){await client.query("COMMIT");return null;}
      const job=jobs.rows[0];
      const leased=await client.query(
        `UPDATE native_jobs SET status='leased',worker_id=$2,lease_token_hash=$3,
         lease_expires_at=now()+($4::int * interval '1 second'),attempt=attempt+1,updated_at=now()
         WHERE id=$1 AND status='queued' RETURNING *`,
        [job.id,workerId,leaseTokenHash,leaseSeconds]);
      if(!leased.rowCount){await client.query("ROLLBACK");return null;}
      await client.query("UPDATE native_workers SET last_seen_at=now(),updated_at=now() WHERE id=$1",[workerId]);
      await this.event(client,{jobId:job.id,tenantId,workerId,type:"job.leased",metadata:{attempt:leased.rows[0].attempt}});
      await client.query("COMMIT");
      return mapJob(leased.rows[0]);
    }catch(error){try{await client.query("ROLLBACK");}catch{}throw error;}finally{client.release();}
  }
  async heartbeatWorker({workerId,tenantId}){
    const result=await this.pool.query("UPDATE native_workers SET last_seen_at=now(),updated_at=now() WHERE id=$1 AND tenant_id=$2 AND status IN ('online','draining') RETURNING id",[workerId,tenantId]);
    if(!result.rowCount)throw new NativeExecutionError("WORKER_NOT_REGISTERED","Worker is not registered or is disabled.",403);
    return {workerId,status:"online"};
  }
  async setWorkerStatus({workerId,tenantId,status}){
    const result=await this.pool.query("UPDATE native_workers SET status=$3,updated_at=now() WHERE id=$1 AND tenant_id=$2 AND status<>'disabled' RETURNING id",[workerId,tenantId,status]);
    if(!result.rowCount)throw new NativeExecutionError("WORKER_NOT_REGISTERED","Worker is not registered or is disabled.",404);
    return {workerId,status};
  }
  async reapExpiredLeases({limit=50}){
    const client=await this.pool.connect();
    try{
      await client.query("BEGIN");
      const expired=await client.query(
        "SELECT * FROM native_jobs WHERE status IN ('leased','running') AND lease_expires_at<=now() ORDER BY lease_expires_at ASC LIMIT $1 FOR UPDATE SKIP LOCKED",
        [limit]);
      const results=[];
      for(const job of expired.rows){
        const retry=job.attempt<job.max_attempts;
        const status=retry?"queued":"timed_out";
        await client.query(
          `UPDATE native_jobs SET status=$2,worker_id=NULL,lease_token_hash=NULL,lease_expires_at=NULL,
           finished_at=CASE WHEN $2='timed_out' THEN now() ELSE NULL END,updated_at=now() WHERE id=$1`,
          [job.id,status]);
        await this.event(client,{jobId:job.id,tenantId:job.tenant_id,type:retry?"job.lease_expired_requeued":"job.timed_out",metadata:{workerId:job.worker_id,attempt:job.attempt}});
        results.push({jobId:job.id,status});
      }
      await client.query("COMMIT");
      return results;
    }catch(error){try{await client.query("ROLLBACK");}catch{}throw error;}finally{client.release();}
  }
  async heartbeat({workerId,jobId,leaseTokenHash,leaseSeconds}){
    const result=await this.pool.query(
      `UPDATE native_jobs SET status='running',started_at=COALESCE(started_at,now()),
       lease_expires_at=now()+($4::int * interval '1 second'),updated_at=now()
       WHERE id=$1 AND worker_id=$2 AND lease_token_hash=$3 AND status IN ('leased','running')
       AND lease_expires_at>now() RETURNING tenant_id,attempt`,
      [jobId,workerId,leaseTokenHash,leaseSeconds]);
    if(!result.rowCount)throw new NativeExecutionError("LEASE_EXPIRED_OR_INVALID","Job lease is invalid, expired or no longer owned.",409);
    await this.pool.query("UPDATE native_workers SET last_seen_at=now(),updated_at=now() WHERE id=$1",[workerId]);
    return {jobId,status:"running",leaseExpiresInSeconds:leaseSeconds};
  }
  async finish({workerId,jobId,leaseTokenHash,outcome}){
    const client=await this.pool.connect();
    try{
      await client.query("BEGIN");
      const result=await client.query(
        `UPDATE native_jobs SET status=$4,result=$5::jsonb,finished_at=now(),updated_at=now(),lease_token_hash=NULL,lease_expires_at=NULL
         WHERE id=$1 AND worker_id=$2 AND lease_token_hash=$3 AND status IN ('leased','running') AND lease_expires_at>now()
         RETURNING tenant_id,actor_id,attempt`,
        [jobId,workerId,leaseTokenHash,outcome.status,JSON.stringify({exitCode:outcome.exitCode,summary:outcome.summary})]);
      if(!result.rowCount)throw new NativeExecutionError("LEASE_EXPIRED_OR_INVALID","Job lease is invalid, expired or no longer owned.",409);
      const row=result.rows[0];
      await this.event(client,{jobId,tenantId:row.tenant_id,workerId,type:"job."+outcome.status,metadata:{exitCode:outcome.exitCode,summary:outcome.summary,attempt:row.attempt}});
      await client.query("COMMIT");
      return {jobId,status:outcome.status,exitCode:outcome.exitCode};
    }catch(error){try{await client.query("ROLLBACK");}catch{}throw error;}finally{client.release();}
  }
  async cancel({jobId,tenantId,actorId}){
    const client=await this.pool.connect();
    try{
      await client.query("BEGIN");
      const result=await client.query(
        `UPDATE native_jobs SET status='cancelled',finished_at=now(),updated_at=now(),lease_token_hash=NULL,lease_expires_at=NULL
         WHERE id=$1 AND tenant_id=$2 AND status IN ('queued','leased','running') RETURNING id`,
        [jobId,tenantId]);
      if(!result.rowCount)throw new NativeExecutionError("JOB_NOT_CANCELLABLE","Job not found or already terminal.",409);
      await this.event(client,{jobId,tenantId,actorId,type:"job.cancelled"});
      await client.query("COMMIT");
      return {jobId,status:"cancelled"};
    }catch(error){try{await client.query("ROLLBACK");}catch{}throw error;}finally{client.release();}
  }
}
function mapJob(row){return {id:row.id,tenantId:row.tenant_id,projectId:row.project_id,actorId:row.actor_id,repository:row.repository,ref:row.git_ref,commitSha:row.commit_sha,template:row.template,templateVersion:row.template_version,input:row.input,result:row.result,status:row.status,priority:row.priority,attempt:row.attempt,maxAttempts:row.max_attempts,timeoutSeconds:row.timeout_seconds,workerId:row.worker_id,createdAt:row.created_at,updatedAt:row.updated_at};}

function canonical(value){if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";return JSON.stringify(value);}
