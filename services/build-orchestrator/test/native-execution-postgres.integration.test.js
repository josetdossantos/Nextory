import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {createHash,randomUUID} from "node:crypto";
import {PostgresNativeExecutionStore} from "../src/native-execution-store.js";

const url=process.env.TEST_DATABASE_URL;
let pool,store;
const tenant="native-test-"+randomUUID();
const sha="c".repeat(40);
const hash=value=>createHash("sha256").update(value).digest("hex");
const job=(key,extra={})=>({
 tenantId:tenant,projectId:"project-test",actorId:"user-test",repository:"example/project",
 ref:"main",commitSha:sha,template:"node-test-v1",templateVersion:1,
 input:{packageManager:"npm",script:"test"},priority:0,maxAttempts:2,timeoutSeconds:300,
 idempotencyKey:key,...extra
});
before(async()=>{if(!url)return;pool=new pg.Pool({connectionString:url});store=new PostgresNativeExecutionStore(pool);await store.migrate();});
after(async()=>{if(pool)await pool.end();});

test("native queue persists jobs and reconciles idempotent retries",{skip:!url},async()=>{
 const key="idem-"+randomUUID();
 const first=await store.enqueue(job(key));
 const replay=await store.enqueue(job(key));
 assert.equal(first.id,replay.id);
 assert.equal(first.status,"queued");
 await assert.rejects(store.enqueue(job(key,{commitSha:"d".repeat(40)})),e=>e.code==="IDEMPOTENCY_CONFLICT");
 const events=await pool.query("SELECT event_type FROM native_job_events WHERE job_id=$1",[first.id]);
 assert.deepEqual(events.rows.map(x=>x.event_type),["job.queued"]);
});

test("worker leases are tenant-scoped, bounded and exclusive",{skip:!url},async()=>{
 const one=await store.enqueue(job("queue-"+randomUUID()));
 const two=await store.enqueue(job("queue-"+randomUUID()));
 const workerA="worker-a-"+randomUUID(),workerB="worker-b-"+randomUUID();
 await store.registerWorker({id:workerA,tenantId:tenant,capabilities:["node-test-v1"],maxConcurrency:1});
 await store.registerWorker({id:workerB,tenantId:tenant,capabilities:["node-test-v1"],maxConcurrency:1});
 const [leaseA,leaseB]=await Promise.all([
  store.leaseNext({workerId:workerA,tenantId:tenant,leaseTokenHash:hash("token-a-"+randomUUID()),leaseSeconds:60,workerStaleSeconds:90}),
  store.leaseNext({workerId:workerB,tenantId:tenant,leaseTokenHash:hash("token-b-"+randomUUID()),leaseSeconds:60,workerStaleSeconds:90})
 ]);
 assert.ok(leaseA&&leaseB);
 assert.notEqual(leaseA.id,leaseB.id);
 assert.deepEqual(new Set([leaseA.id,leaseB.id]),new Set([one.id,two.id]));
 const foreign=await store.leaseNext({workerId:workerA,tenantId:"another-tenant",leaseTokenHash:hash("foreign-"+randomUUID()),leaseSeconds:60,workerStaleSeconds:90});
 assert.equal(foreign,null);
});

test("lease expiry retries only within attempt budget and then times out",{skip:!url},async()=>{
 const worker="worker-reaper-"+randomUUID();
 await store.registerWorker({id:worker,tenantId:tenant,capabilities:["node-test-v1"],maxConcurrency:1});
 const queued=await store.enqueue(job("reaper-"+randomUUID(),{maxAttempts:2}));
 const first=await store.leaseNext({workerId:worker,tenantId:tenant,leaseTokenHash:hash("first-"+randomUUID()),leaseSeconds:60,workerStaleSeconds:90});
 assert.equal(first.id,queued.id);
 await pool.query("UPDATE native_jobs SET lease_expires_at=now()-interval '1 second' WHERE id=$1",[queued.id]);
 const requeued=await store.reapExpiredLeases({limit:10});
 assert.ok(requeued.some(x=>x.jobId===queued.id&&x.status==="queued"));
 const second=await store.leaseNext({workerId:worker,tenantId:tenant,leaseTokenHash:hash("second-"+randomUUID()),leaseSeconds:60,workerStaleSeconds:90});
 assert.equal(second.id,queued.id);
 await pool.query("UPDATE native_jobs SET lease_expires_at=now()-interval '1 second' WHERE id=$1",[queued.id]);
 const timedOut=await store.reapExpiredLeases({limit:10});
 assert.ok(timedOut.some(x=>x.jobId===queued.id&&x.status==="timed_out"));
 const final=await pool.query("SELECT status,attempt FROM native_jobs WHERE id=$1",[queued.id]);
 assert.equal(final.rows[0].status,"timed_out");
 assert.equal(final.rows[0].attempt,2);
});

test("job event history is append-only",{skip:!url},async()=>{
 const queued=await store.enqueue(job("audit-"+randomUUID()));
 const event=await pool.query("SELECT sequence FROM native_job_events WHERE job_id=$1 LIMIT 1",[queued.id]);
 await assert.rejects(pool.query("UPDATE native_job_events SET event_type='tampered' WHERE sequence=$1",[event.rows[0].sequence]),/append-only/);
});

test("native execution grants have immutable scope and append-only audit",{skip:!url},async()=>{
 const grant=await pool.query(
  `INSERT INTO native_execution_policy_grants
   (tenant_id,project_id,actor_id,repository,git_ref,template,granted_by)
   VALUES($1,'project-grant','user-grant','example/repo','main','node-test-v1','governance-admin')
   RETURNING id`,[tenant]);
 const id=grant.rows[0].id;
 await assert.rejects(pool.query("UPDATE native_execution_policy_grants SET git_ref='other' WHERE id=$1",[id]),/scope is immutable/);
 await pool.query("UPDATE native_execution_policy_grants SET active=false,revoked_by='governance-admin',revoked_at=now() WHERE id=$1",[id]);
 const events=await pool.query("SELECT action FROM native_execution_policy_grant_events WHERE grant_id=$1 ORDER BY sequence",[id]);
 assert.deepEqual(events.rows.map(x=>x.action),["granted","revoked"]);
 await assert.rejects(pool.query("UPDATE native_execution_policy_grant_events SET action='tampered' WHERE grant_id=$1",[id]),/append-only/);
});
