import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createHmac,randomUUID} from "node:crypto";
import pg from "pg";
import {PostgresBuildStore} from "../src/postgres-store.js";
import {createPersistentOrchestrator} from "../src/persistent-service.js";
import {createOrchestratorHttpServer} from "../src/server.js";
import {createDatabasePermissionManager,createDatabaseOperationGateway} from "../src/identity-provider.js";

const url=process.env.TEST_DATABASE_URL;
const webhookSecret="http-e2e-webhook-secret-at-least-32-bytes";
let pool,store,server,baseUrl,grantId;
before(async()=>{
 if(!url)return;
 pool=new pg.Pool({connectionString:url});
 store=new PostgresBuildStore(pool);
 await store.migrate();
 const identities={
  requester:{id:"http-requester-"+randomUUID(),active:true,roles:["build:request"]},
  approver:{id:"http-approver-"+randomUUID(),active:true,roles:["build:approve"]}
 };
 const identityProvider={async authenticate(token){return identities[token]??null;}};
 grantId=randomUUID();
 await pool.query("INSERT INTO build_permission_grants(id,actor_id,capability,resource,project_id,target,git_ref,granted_by) VALUES($1,$2,'build:request','josetdossantos/Nextory','nexora','android-debug','main','integration-admin')",[grantId,identities.requester.id]);
 const permissionManager=createDatabasePermissionManager(pool);
 const operationGateway=createDatabaseOperationGateway(pool);
 const github={
  async dispatch(){return {workflowRunId:7654321};},
  async getRunStatus(){return {repository:"josetdossantos/Nextory",workflowId:445384829,headBranch:"main",headSha:"c".repeat(40),status:"completed",conclusion:"success",runAttempt:1};}
 };
 const artifactManager={async processSuccessfulBuild(request){
  await operationGateway.execute({actor:{id:request.actorId},capability:"artifact:store",resource:"build-artifacts",authorization:{allow:true},requestId:request.id,operation:()=>store.attachArtifact({requestId:request.id,objectKey:`builds/${request.id}/e2e.apk`,sha256:"d".repeat(64),size:1234,packageId:"com.nexora.superapp",certificateSha256:"e".repeat(64),expiresAt:new Date(Date.now()+86400000)})});
 }};
 const artifactStorage={async createDownloadUrl(key){return `https://private.example.invalid/${key}?expires=60`;}};
 const orchestrator=createPersistentOrchestrator({store,identityProvider,permissionManager,operationGateway,github,artifactManager,artifactStorage,webhookSecret,workflowId:445384829});
 server=createOrchestratorHttpServer(orchestrator);
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 baseUrl=`http://127.0.0.1:${server.address().port}`;
 globalThis.testActors=identities;
});
after(async()=>{
 if(server)await new Promise(resolve=>server.close(resolve));
 if(pool)await pool.end();
});
test("HTTP to PostgreSQL build, human approval, GitHub dispatch, webhook and artifact delivery",{skip:!url},async()=>{
 const requester=globalThis.testActors.requester,approver=globalThis.testActors.approver;
 const created=await fetch(baseUrl+"/v1/build-requests",{
  method:"POST",headers:{"content-type":"application/json","authorization":"Bearer requester","idempotency-key":"http-e2e-key-0001"},
  body:JSON.stringify({projectId:"nexora",target:"android-debug",ref:"main",expectedSha:"c".repeat(40)})
 });
 assert.equal(created.status,202);
 const request=await created.json();
 assert.equal(request.status,"awaiting_approval");
 const pending=await fetch(baseUrl+"/v1/approvals/pending",{headers:{authorization:"Bearer approver"}});
 assert.equal(pending.status,200);
 assert.ok((await pending.json()).items.some(x=>x.requestId===request.id));
 const approved=await fetch(baseUrl+`/v1/build-requests/${request.id}/approve`,{
  method:"POST",headers:{"content-type":"application/json","authorization":"Bearer approver"},
  body:JSON.stringify({allow:true,reason:"Integration test approval"})
 });
 assert.equal(approved.status,200);
 assert.equal((await approved.json()).status,"queued");
 const payload={repository:{full_name:"josetdossantos/Nextory"},workflow_run:{id:7654321,workflow_id:445384829,event:"workflow_dispatch",head_branch:"main",head_sha:"c".repeat(40),status:"completed",conclusion:"success",run_attempt:1}};
 const raw=Buffer.from(JSON.stringify(payload));
 const signature="sha256="+createHmac("sha256",webhookSecret).update(raw).digest("hex");
 const webhook=await fetch(baseUrl+"/v1/github/webhooks",{
  method:"POST",headers:{"content-type":"application/json","x-hub-signature-256":signature,"x-github-delivery":"http-e2e-"+request.id,"x-github-event":"workflow_run"},body:raw
 });
 assert.equal(webhook.status,202);
 assert.equal((await webhook.json()).updated,true);
 const status=await fetch(baseUrl+`/v1/build-requests/${request.id}`,{headers:{authorization:"Bearer requester"}});
 assert.equal((await status.json()).status,"succeeded");
 const artifact=await fetch(baseUrl+`/v1/build-requests/${request.id}/artifact`,{headers:{authorization:"Bearer requester"}});
 assert.equal(artifact.status,200);
 const download=await artifact.json();
 assert.match(download.url,/private\.example\.invalid/);
 assert.equal(download.expiresIn,60);
 const secondCreated=await fetch(baseUrl+"/v1/build-requests",{
  method:"POST",headers:{"content-type":"application/json","authorization":"Bearer requester","idempotency-key":"http-e2e-key-0002"},
  body:JSON.stringify({projectId:"nexora",target:"android-debug",ref:"main",expectedSha:"c".repeat(40)})
 });
 const secondRequest=await secondCreated.json();
 await pool.query("UPDATE build_permission_grants SET active=false,revoked_by=$2,revoked_at=now() WHERE id=$1",[grantId,"integration-admin"]);
 const revokedApproval=await fetch(baseUrl+`/v1/build-requests/${secondRequest.id}/approve`,{
  method:"POST",headers:{"content-type":"application/json","authorization":"Bearer approver"},
  body:JSON.stringify({allow:true,reason:"Grant revoked during test"})
 });
 assert.equal(revokedApproval.status,403);
 const secondStatus=await fetch(baseUrl+`/v1/build-requests/${secondRequest.id}`,{headers:{authorization:"Bearer requester"}});
 assert.equal((await secondStatus.json()).status,"denied");
 const denied=await fetch(baseUrl+`/v1/build-requests/${request.id}`,{headers:{authorization:"Bearer approver"}});
 assert.equal(denied.status,404);
});
