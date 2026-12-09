import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {createPersistentOrchestrator} from "../src/persistent-service.js";

const input={projectId:"nexora",target:"android-debug",ref:"main",expectedSha:"a".repeat(40)};
function fixture(){
 const records=new Map(),audit=[],deliveries=new Set(),calls={dispatch:0};
 const store={
  async createIdempotentRequest({actorId,actorRoles,idempotencyKey,build}){
   const id=actorId+":"+idempotencyKey;
   if(records.has(id)){
    const old=records.get(id);
    if(JSON.stringify(old.build)!==JSON.stringify(build)){const e=new Error("different input");e.code="IDEMPOTENCY_CONFLICT";e.status=409;throw e;}
    return {created:false,request:old.request};
   }
   const request={id:"123e4567-e89b-42d3-a456-426614174000",actorId,actorRoles, ...build,status:"awaiting_approval"};
   records.set(id,{build,request});return {created:true,request};
  },
  async recordAudit(e){audit.push(e);},
  async getRequest(id){return [...records.values()].map(x=>x.request).find(x=>x.id===id)??null;},
  async getOwnedRequest(id,actor){const r=await this.getRequest(id);return r?.actorId===actor?r:null;},
  async decideApproval({requestId,approverId,allow}){const r=await this.getRequest(requestId);if(r.actorId===approverId){const e=new Error("self approval");e.status=403;throw e;}r.status=allow?"authorized":"denied";return r;},
  async claimDispatch(id){const r=await this.getRequest(id);if(r.status!=="authorized")return false;r.status="dispatching";return true;},
  async setStatus(id,status,fields={}){const r=await this.getRequest(id);Object.assign(r,fields,{status});return r;},
  async findByRunId(runId){return [...records.values()].map(x=>x.request).find(x=>x.workflowRunId===runId)??null;},
  async recordWebhookDelivery({deliveryId}){if(deliveries.has(deliveryId))return false;deliveries.add(deliveryId);return true;},
  async listHistory(){return [];}
 };
 const identities={requester:{id:"user-requester",active:true,roles:["build:request"]},approver:{id:"user-approver",active:true,roles:["build:approve"]}};
 const identityProvider={async authenticate(token){return identities[token]??null;}};
 const permissionManager={async checkGrant(){return {allow:true};},async authorize({requestId}){return {allow:requestId==="123e4567-e89b-42d3-a456-426614174000"};}};
 const operationGateway={async execute({operation}){return operation();}};
 const github={async dispatch(){calls.dispatch++;return {workflowRunId:987};},async getRunStatus(){return {};}};
 const service=createPersistentOrchestrator({store,identityProvider,permissionManager,operationGateway,github,artifactManager:{async processSuccessfulBuild(){}},artifactStorage:{async createDownloadUrl(){return "https://example.invalid/download";}},webhookSecret:"test-webhook-secret-that-is-32-bytes-minimum",workflowId:123});
 return {service,store,audit,calls};
}
test("persistent flow requires a separate human approver before dispatch",async()=>{
 const {service,calls}=fixture();
 const req=await service.createBuildRequest({credential:"requester",idempotencyKey:"request-0001",input});
 assert.equal(req.status,"awaiting_approval");
 await assert.rejects(service.approveBuildRequest({credential:"requester",requestId:req.id,allow:true}),/authorized approver/);
 const approved=await service.approveBuildRequest({credential:"approver",requestId:req.id,allow:true});
 assert.equal(approved.status,"queued");
 assert.equal(approved.workflowRunId,987);
 assert.equal(calls.dispatch,1);
});
test("persistent flow rejects replay with changed payload",async()=>{
 const {service}=fixture();
 await service.createBuildRequest({credential:"requester",idempotencyKey:"request-0002",input});
 await assert.rejects(service.createBuildRequest({credential:"requester",idempotencyKey:"request-0002",input:{...input,projectId:"ninja-shobu-godot"}}),/different input/);
});
test("denied human approval never dispatches",async()=>{
 const {service,calls}=fixture();
 const req=await service.createBuildRequest({credential:"requester",idempotencyKey:"request-0003",input});
 const denied=await service.approveBuildRequest({credential:"approver",requestId:req.id,allow:false,reason:"Not approved"});
 assert.equal(denied.status,"denied");
 assert.equal(calls.dispatch,0);
});

test("persistent webhook validates signature, correlates run and ignores out-of-order status",async()=>{
 const {service}=fixture();
 const req=await service.createBuildRequest({credential:"requester",idempotencyKey:"request-0004",input});
 await service.approveBuildRequest({credential:"approver",requestId:req.id,allow:true});
 const secret="test-webhook-secret-that-is-32-bytes-minimum";
 const payload={repository:{full_name:"josetdossantos/Nextory"},workflow_run:{id:987,workflow_id:123,event:"workflow_dispatch",head_branch:"main",head_sha:"a".repeat(40),status:"completed",conclusion:"success",run_attempt:1}};
 const rawBody=Buffer.from(JSON.stringify(payload));
 const signature="sha256="+createHmac("sha256",secret).update(rawBody).digest("hex");
 const first=await service.handleWebhook({rawBody,signature,deliveryId:"delivery-complete",event:"workflow_run"});
 assert.equal(first.updated,true);
 const replay=await service.handleWebhook({rawBody,signature,deliveryId:"delivery-complete",event:"workflow_run"});
 assert.equal(replay.duplicate,true);
 const older={...payload,workflow_run:{...payload.workflow_run,status:"in_progress",conclusion:null}};
 const olderBody=Buffer.from(JSON.stringify(older));
 const olderSignature="sha256="+createHmac("sha256",secret).update(olderBody).digest("hex");
 const stale=await service.handleWebhook({rawBody:olderBody,signature:olderSignature,deliveryId:"delivery-stale",event:"workflow_run"});
 assert.equal(stale.ignored,true);
 const current=await service.getBuildRequest({credential:"requester",requestId:req.id});
 assert.equal(current.status,"succeeded");
});
