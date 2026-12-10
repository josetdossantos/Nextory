import test from "node:test";
import assert from "node:assert/strict";
import { createNativeExecutionScheduler,validateNativeJob,NativeExecutionError,NATIVE_TEMPLATES } from "../src/native-execution.js";

const valid={tenantId:"tenant-a",projectId:"project-a",actorId:"user-a",repository:"acme/demo",ref:"main",commitSha:"a".repeat(40),template:"node-test-v1",idempotencyKey:"job-key-0001",input:{packageManager:"npm",script:"test"}};
function scheduler(store={},authorize=async()=>({allow:true})){return createNativeExecutionScheduler({store:{enqueue:async x=>x,registerWorker:async x=>x,leaseNext:async()=>null,heartbeatWorker:async()=>({status:"online"}),setWorkerStatus:async x=>x,reapExpiredLeases:async()=>[],heartbeat:async()=>({status:"running"}),finish:async x=>x,cancel:async x=>x,...store},authorize});}

test("validates immutable commit, tenant scope and allowlisted template",()=>{assert.equal(validateNativeJob(valid).commitSha,"a".repeat(40));assert.equal(Object.keys(NATIVE_TEMPLATES).length,3);});
test("rejects missing immutable SHA",()=>assert.throws(()=>validateNativeJob({...valid,commitSha:"main"}),e=>e.code==="IMMUTABLE_COMMIT_REQUIRED"));
test("rejects arbitrary shell template",()=>assert.throws(()=>validateNativeJob({...valid,template:"shell"}),e=>e.code==="TEMPLATE_NOT_ALLOWED"));
test("rejects unsafe refs",()=>assert.throws(()=>validateNativeJob({...valid,ref:"main;curl evil"}),e=>e.code==="INVALID_REF"));
test("rejects unapproved template input keys",()=>assert.throws(()=>validateNativeJob({...valid,input:{command:"npm test"}}),e=>e.code==="INVALID_JOB_INPUT"));
test("enqueue requires trusted active actor and policy grant",async()=>{let called=false;const s=scheduler({enqueue:async j=>(called=true,j)});await assert.rejects(s.enqueue({actor:{id:"user-a",tenantId:"tenant-a",active:true},input:valid}),e=>e.code==="PERMISSION_DENIED");assert.equal(called,false);});
test("enqueue authorizes before persistent queue write",async()=>{let called=false;const s=scheduler({enqueue:async j=>(called=true,j)});const job=await s.enqueue({actor:{id:"user-a",tenantId:"tenant-a",active:true},input:valid});assert.equal(called,true);assert.equal(job.template,"node-test-v1");});
test("actor identity cannot be substituted by job payload",async()=>{const s=scheduler();await assert.rejects(s.enqueue({actor:{id:"other-user",tenantId:"tenant-a",active:true},input:valid}),e=>e.code==="UNAUTHENTICATED");});
test("enqueue rejects tenant mismatch even when actor ID matches",async()=>{const s=scheduler();await assert.rejects(s.enqueue({actor:{id:"user-a",tenantId:"tenant-other",active:true},input:valid}),e=>e.code==="UNAUTHENTICATED");});
test("worker registration rejects non-allowlisted capabilities",async()=>{const s=scheduler();await assert.rejects(s.registerWorker({worker:{id:"worker-1"},tenantId:"tenant-a",capabilities:["arbitrary-shell"],maxConcurrency:1}),e=>e.code==="INVALID_WORKER_CAPABILITY");});
test("worker concurrency is bounded",async()=>{const s=scheduler();await assert.rejects(s.registerWorker({worker:{id:"worker-1"},tenantId:"tenant-a",capabilities:["node-test-v1"],maxConcurrency:9}),e=>e.code==="INVALID_WORKER_CAPACITY");});
test("lease is opaque and passed to store only as a hash",async()=>{let stored;const s=scheduler({leaseNext:async x=>(stored=x,{id:"job-1"})});const result=await s.leaseNext({worker:{id:"worker-1"},tenantId:"tenant-a"});assert.ok(result.leaseToken.length>=40);assert.match(stored.leaseTokenHash,/^[a-f0-9]{64}$/);assert.equal(stored.leaseToken,undefined);});
test("worker completion validates outcome",async()=>{const s=scheduler();await assert.rejects(s.finish({workerId:"worker-1",jobId:"job-1",leaseToken:"x".repeat(40),outcome:{status:"running",exitCode:0}}),e=>e.code==="INVALID_OUTCOME");});
test("cancellation requires policy authorization",async()=>{const s=scheduler({},async()=>({allow:false}));await assert.rejects(s.cancel({actor:{id:"user-a",active:true},tenantId:"tenant-a",jobId:"job-1"}),e=>e.code==="PERMISSION_DENIED");});
