import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const NATIVE_TEMPLATES = Object.freeze({
  "node-test-v1": Object.freeze({ version: 1, platform: "linux-amd64", network: "deny-by-default" }),
  "android-debug-v1": Object.freeze({ version: 1, platform: "linux-amd64", network: "dependency-mirrors-only" }),
  "godot-check-v1": Object.freeze({ version: 1, platform: "linux-amd64", network: "dependency-mirrors-only" })
});

export class NativeExecutionError extends Error {
  constructor(code,message,status=400){super(message);this.name="NativeExecutionError";this.code=code;this.status=status;}
}
const sha256 = value => createHash("sha256").update(value).digest("hex");
const safeId = value => typeof value==="string" && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,127}$/.test(value);
const safeSha = value => typeof value==="string" && /^[a-f0-9]{40}$/i.test(value);

export function validateNativeJob(input) {
  if(!input || typeof input!=="object" || Array.isArray(input)) throw new NativeExecutionError("INVALID_JOB","Job input must be an object.");
  const {tenantId,projectId,actorId,repository,ref,commitSha,template,idempotencyKey}=input;
  if(!safeId(tenantId)||!safeId(projectId)||!safeId(actorId)) throw new NativeExecutionError("INVALID_IDENTITY_SCOPE","Tenant, project and actor identifiers are required.");
  if(typeof repository!=="string" || !/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(repository)) throw new NativeExecutionError("INVALID_REPOSITORY","Repository must use owner/name format.");
  if(typeof ref!=="string" || ref.length>255 || ref.startsWith("-") || /[\x00-\x20~^:?*\[\\]/.test(ref) || ref.includes("..")) throw new NativeExecutionError("INVALID_REF","Git ref is invalid.");
  if(!safeSha(commitSha)) throw new NativeExecutionError("IMMUTABLE_COMMIT_REQUIRED","A full immutable 40-character commit SHA is required.");
  if(!Object.hasOwn(NATIVE_TEMPLATES,template)) throw new NativeExecutionError("TEMPLATE_NOT_ALLOWED","Execution template is not allowlisted.",403);
  if(typeof idempotencyKey!=="string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) throw new NativeExecutionError("IDEMPOTENCY_KEY_REQUIRED","A valid idempotency key is required.");
  const priority=Number.isInteger(input.priority)?Math.max(-10,Math.min(10,input.priority)):0;
  const maxAttempts=Number.isInteger(input.maxAttempts)?input.maxAttempts:1;
  const timeoutSeconds=Number.isInteger(input.timeoutSeconds)?input.timeoutSeconds:1800;
  if(maxAttempts<1||maxAttempts>5||timeoutSeconds<30||timeoutSeconds>14400) throw new NativeExecutionError("INVALID_EXECUTION_LIMIT","Attempt or timeout limit is outside policy.");
  const jobInput=input.input??{};
  if(!jobInput||typeof jobInput!=="object"||Array.isArray(jobInput)||Buffer.byteLength(JSON.stringify(jobInput))>16384) throw new NativeExecutionError("INVALID_JOB_INPUT","Template input must be a JSON object no larger than 16 KiB.");
  const schemas={
    "node-test-v1":{packageManager:["npm"],script:/^[a-zA-Z0-9:_-]{1,80}$/},
    "android-debug-v1":{gradleTask:["assembleDebug",":app:assembleDebug",":nexora:assembleDebug"]},
    "godot-check-v1":{projectPath:/^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[a-zA-Z0-9_./-]{1,180}$/}
  };
  if(template==="node-test-v1" && (!jobInput.packageManager || !jobInput.script)) throw new NativeExecutionError("INVALID_JOB_INPUT","node-test-v1 requires packageManager=npm and a named script.");
  for(const [key,value] of Object.entries(jobInput)){
    const rule=schemas[template][key];
    if(!rule || (Array.isArray(rule)?!rule.includes(value):typeof value!=="string"||!rule.test(value))) throw new NativeExecutionError("INVALID_JOB_INPUT",`Input field ${key} is not allowed by template ${template}.`);
  }
  return Object.freeze({tenantId,projectId,actorId,repository,ref,commitSha:commitSha.toLowerCase(),template,templateVersion:NATIVE_TEMPLATES[template].version,input:jobInput,priority,maxAttempts,timeoutSeconds,idempotencyKey});
}

export function createNativeExecutionScheduler({store,authorize,now=()=>new Date(),leaseSeconds=60,workerStaleSeconds=90}) {
  if(!store || typeof authorize!=="function") throw new Error("Native scheduler requires a persistent store and authorization function.");
  if(!Number.isInteger(leaseSeconds)||leaseSeconds<15||leaseSeconds>300) throw new Error("Lease duration must be 15..300 seconds.");
  async function enqueue({actor,input}) {
    if(!actor?.id || actor.id!==input?.actorId || actor.active!==true || actor.tenantId!==input?.tenantId) throw new NativeExecutionError("UNAUTHENTICATED","Trusted active actor and matching tenant identity are required.",401);
    const job=validateNativeJob(input);
    const decision=await authorize({actor,capability:"build:execute",tenantId:job.tenantId,projectId:job.projectId,resource:job.repository,scope:{ref:job.ref,commitSha:job.commitSha,template:job.template}});
    if(decision?.allow!==true) throw new NativeExecutionError("PERMISSION_DENIED","Tenant/project policy denied this execution.",403);
    return store.enqueue(job);
  }
  async function registerWorker({worker,tenantId,capabilities,maxConcurrency}) {
    if(!worker || !safeId(worker.id) || !safeId(tenantId)) throw new NativeExecutionError("INVALID_WORKER","Authenticated worker and tenant are required.");
    if(!Array.isArray(capabilities)||capabilities.length===0||capabilities.some(x=>!Object.hasOwn(NATIVE_TEMPLATES,x))) throw new NativeExecutionError("INVALID_WORKER_CAPABILITY","Worker capabilities must be allowlisted templates.");
    if(!Number.isInteger(maxConcurrency)||maxConcurrency<1||maxConcurrency>8) throw new NativeExecutionError("INVALID_WORKER_CAPACITY","Worker concurrency must be between 1 and 8.");
    return store.registerWorker({id:worker.id,tenantId,capabilities,maxConcurrency});
  }
  async function leaseNext({worker,tenantId}) {
    if(!worker?.id || !safeId(tenantId)) throw new NativeExecutionError("INVALID_WORKER","Authenticated worker identity is required.");
    const leaseToken=randomBytes(32).toString("base64url");
    const result=await store.leaseNext({workerId:worker.id,tenantId,leaseTokenHash:sha256(leaseToken),leaseSeconds,workerStaleSeconds});
    return result?{...result,leaseToken}:null;
  }
  async function heartbeatWorker({worker,tenantId}) {
    if(!worker?.id||!safeId(tenantId)) throw new NativeExecutionError("INVALID_WORKER","Authenticated worker identity is required.");
    return store.heartbeatWorker({workerId:worker.id,tenantId});
  }
  async function setWorkerStatus({worker,tenantId,status}) {
    if(!worker?.id||!safeId(tenantId)||!["online","draining","offline"].includes(status)) throw new NativeExecutionError("INVALID_WORKER_STATUS","Worker status is invalid.");
    return store.setWorkerStatus({workerId:worker.id,tenantId,status});
  }
  async function reapExpiredLeases({limit=50}={}) {
    if(!Number.isInteger(limit)||limit<1||limit>500) throw new NativeExecutionError("INVALID_REAPER_LIMIT","Reaper limit must be 1..500.");
    return store.reapExpiredLeases({limit});
  }
  async function heartbeat({workerId,jobId,leaseToken}) {
    if(typeof leaseToken!=="string"||leaseToken.length<32) throw new NativeExecutionError("INVALID_LEASE","Lease token is invalid.",401);
    return store.heartbeat({workerId,jobId,leaseTokenHash:sha256(leaseToken),leaseSeconds});
  }
  async function finish({workerId,jobId,leaseToken,outcome}) {
    if(typeof leaseToken!=="string"||leaseToken.length<32) throw new NativeExecutionError("INVALID_LEASE","Lease token is invalid.",401);
    if(!outcome||!["succeeded","failed"].includes(outcome.status)) throw new NativeExecutionError("INVALID_OUTCOME","Worker outcome must be succeeded or failed.");
    if(typeof outcome.exitCode!=="number"||!Number.isInteger(outcome.exitCode)) throw new NativeExecutionError("INVALID_EXIT_CODE","A numeric process exit code is required.");
    if((outcome.status==="succeeded"&&outcome.exitCode!==0)||(outcome.status==="failed"&&outcome.exitCode===0)) throw new NativeExecutionError("OUTCOME_EXIT_CODE_MISMATCH","Outcome status must match the process exit code.");
    const summary=typeof outcome.summary==="string"?outcome.summary.slice(0,2000):"";
    return store.finish({workerId,jobId,leaseTokenHash:sha256(leaseToken),outcome:{status:outcome.status,exitCode:outcome.exitCode,summary}});
  }
  async function cancel({actor,jobId,tenantId}) {
    if(!actor?.id||actor.active!==true) throw new NativeExecutionError("UNAUTHENTICATED","Active identity is required.",401);
    const decision=await authorize({actor,capability:"build:cancel",tenantId,resource:jobId});
    if(decision?.allow!==true) throw new NativeExecutionError("PERMISSION_DENIED","Cancellation denied.",403);
    return store.cancel({jobId,tenantId,actorId:actor.id});
  }
  return Object.freeze({enqueue,registerWorker,leaseNext,heartbeatWorker,setWorkerStatus,reapExpiredLeases,heartbeat,finish,cancel});
}

export function constantTimeTokenMatch(expectedHash,providedHash) {
  if(typeof expectedHash!=="string"||typeof providedHash!=="string"||!/^[a-f0-9]{64}$/.test(expectedHash)||!/^[a-f0-9]{64}$/.test(providedHash)) return false;
  return timingSafeEqual(Buffer.from(expectedHash,"hex"),Buffer.from(providedHash,"hex"));
}
