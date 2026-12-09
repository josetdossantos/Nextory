import test from "node:test";
import assert from "node:assert/strict";
import {createPersistentOrchestrator} from "../src/persistent-service.js";

const input={projectId:"nexora",target:"android-debug",ref:"main",expectedSha:"a".repeat(40)};
function fixture(){
 const records=new Map(),audit=[],calls={dispatch:0};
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
  async listHistory(){return [];}
 };
 const identities={requester:{id:"user-requester",active:true,roles:["build:request"]},approver:{id:"user-approver",active:true,roles:["build:approve"]}};
 const identityProvider={async authenticate(token){return identities[token]??null;}};
 const permissionManager={async authorize({requestId}){return {allow:requestId==="123e4567-e89b-42d3-a456-426614174000"};}};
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
