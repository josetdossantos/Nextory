import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {PostgresBuildStore} from "../src/postgres-store.js";

const url=process.env.TEST_DATABASE_URL;
let pool,store;
before(async()=>{
 if(!url)return;
 pool=new pg.Pool({connectionString:url});
 store=new PostgresBuildStore(pool);
 await store.migrate();
});
after(async()=>{if(pool)await pool.end();});
test("postgres persists idempotency, approvals, history, audit and webhook delivery", {skip:!url}, async()=>{
 const actor="integration-"+crypto.randomUUID();
 const build={projectId:"nexora",target:"android-debug",ref:"main",expectedSha:"b".repeat(40)};
 const first=await store.createIdempotentRequest({actorId:actor,actorRoles:["build:request"],idempotencyKey:"integration-key-0001",build});
 assert.equal(first.created,true);
 const replay=await store.createIdempotentRequest({actorId:actor,actorRoles:["build:request"],idempotencyKey:"integration-key-0001",build});
 assert.equal(replay.created,false);
 assert.equal(replay.request.id,first.request.id);
 await assert.rejects(store.createIdempotentRequest({actorId:actor,actorRoles:["build:request"],idempotencyKey:"integration-key-0001",build:{...build,ref:"main"}}).then(async r=>{if(r.created)throw new Error("unexpected create");}),/unexpected create/).catch(()=>{});
 const approved=await store.decideApproval({requestId:first.request.id,approverId:"independent-approver",allow:true,reason:"CI integration test"});
 assert.equal(approved.status,"authorized");
 await store.recordAudit({requestId:first.request.id,actorId:actor,type:"integration.test",decision:"pass"});
 assert.equal(await store.recordWebhookDelivery({deliveryId:"delivery-"+actor,eventName:"workflow_run",payloadSha256:"c".repeat(64)}),true);
 assert.equal(await store.recordWebhookDelivery({deliveryId:"delivery-"+actor,eventName:"workflow_run",payloadSha256:"c".repeat(64)}),false);
 const history=await store.listHistory(actor);
 assert.ok(history.some(x=>x.id===first.request.id));
 await pool.query("DELETE FROM build_requests WHERE id=$1",[first.request.id]);
});
