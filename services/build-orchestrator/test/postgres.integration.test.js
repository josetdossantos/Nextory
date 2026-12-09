import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {randomUUID} from "node:crypto";
import {PostgresBuildStore} from "../src/postgres-store.js";
import {createDatabasePermissionManager,createDatabaseOperationGateway} from "../src/identity-provider.js";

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
 const actor="integration-"+randomUUID();
 const build={projectId:"nexora",target:"android-debug",ref:"main",expectedSha:"b".repeat(40)};
 const first=await store.createIdempotentRequest({actorId:actor,actorRoles:["build:request"],idempotencyKey:"integration-key-0001",build});
 assert.equal(first.created,true);
 const replay=await store.createIdempotentRequest({actorId:actor,actorRoles:["build:request"],idempotencyKey:"integration-key-0001",build});
 assert.equal(replay.created,false);
 assert.equal(replay.request.id,first.request.id);
 await assert.rejects(store.createIdempotentRequest({actorId:actor,actorRoles:["build:request"],idempotencyKey:"integration-key-0001",build:{...build,ref:"feat/ninja-shobu-godot4-foundation"}}),/Idempotency key already used/);
 await assert.rejects(store.decideApproval({requestId:first.request.id,approverId:actor,allow:true}),/Requester cannot approve/);
 const grantId=randomUUID();
 await pool.query("INSERT INTO build_permission_grants(id,actor_id,capability,resource,project_id,target,git_ref,granted_by) VALUES($1,$2,'build:request','josetdossantos/Nextory','nexora','android-debug','main','admin-test')",[grantId,actor]);
 const approved=await store.decideApproval({requestId:first.request.id,approverId:"independent-approver",allow:true,reason:"permission gateway test"});
 assert.equal(approved.status,"authorized");
 const permissionManager=createDatabasePermissionManager(pool);
 const decision=await permissionManager.authorize({actor:{id:actor},capability:"build:dispatch",resource:"josetdossantos/Nextory",scope:{projectId:"nexora",target:"android-debug",ref:"main"},requestId:first.request.id});
 assert.equal(decision.allow,true);
 await pool.query("UPDATE build_permission_grants SET active=false,revoked_by='admin-test',revoked_at=now() WHERE id=$1",[grantId]);
 const gateway=createDatabaseOperationGateway(pool);
 let executed=false;
 await assert.rejects(gateway.execute({actor:{id:actor},capability:"build:dispatch",resource:"josetdossantos/Nextory",authorization:decision,requestId:first.request.id,operation:async()=>{executed=true;}}),/recheck failed/);
 assert.equal(executed,false);
 const revoked=await pool.query("SELECT active FROM build_permission_grants WHERE id=$1",[grantId]);
 assert.equal(revoked.rows[0].active,false);
 await store.recordAudit({requestId:first.request.id,actorId:actor,type:"integration.test",decision:"pass"});
 const audit=await pool.query("SELECT event_id FROM build_audit WHERE request_id=$1 AND event_type=$2",[first.request.id,"integration.test"]);
 await assert.rejects(pool.query("UPDATE build_audit SET decision=$2 WHERE event_id=$1",[audit.rows[0].event_id,"tampered"]),/append-only/);
 assert.equal(await store.recordWebhookDelivery({deliveryId:"delivery-"+actor,eventName:"workflow_run",payloadSha256:"c".repeat(64)}),true);
 assert.equal(await store.recordWebhookDelivery({deliveryId:"delivery-"+actor,eventName:"workflow_run",payloadSha256:"c".repeat(64)}),false);
 const history=await store.listHistory(actor);
 assert.ok(history.some(x=>x.id===first.request.id));

});
