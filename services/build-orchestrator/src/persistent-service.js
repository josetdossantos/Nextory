import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { OrchestratorError, validateBuildInput } from "./core.js";

export function createPersistentOrchestrator({
  store, identityProvider, permissionManager, operationGateway, github, artifactManager, artifactStorage,
  webhookSecret, workflowId, now=()=>new Date()
}) {
  for (const [name,value] of Object.entries({store,identityProvider,permissionManager,operationGateway,github,artifactManager,artifactStorage})) {
    if (!value) throw new Error(`Missing production dependency: ${name}`);
  }
  if (typeof webhookSecret!=="string" || webhookSecret.length<32) {
    throw new Error("A webhook secret of at least 32 characters is required.");
  }

  async function authenticate(credential) {
    const actor=await identityProvider.authenticate(credential);
    if (!actor?.id || actor.active!==true) throw new OrchestratorError("UNAUTHENTICATED","A valid active identity is required.",401);
    return actor;
  }

  async function createBuildRequest({credential,idempotencyKey,input}) {
    const actor=await authenticate(credential);
    if (typeof idempotencyKey!=="string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      throw new OrchestratorError("IDEMPOTENCY_KEY_REQUIRED","A valid Idempotency-Key is required.");
    }
    if (!actor.roles?.includes("build:request")) throw new OrchestratorError("BUILD_REQUEST_ROLE_REQUIRED","Identity is not authorized to request builds.",403);
    const build=validateBuildInput(input);
    const grant=await permissionManager.checkGrant({actor,scope:{projectId:build.projectId,target:build.target,ref:build.ref}});
    if(grant?.allow!==true) throw new OrchestratorError("PERMISSION_DENIED","No active build permission grant exists for this scope.",403);
    const result=await store.createIdempotentRequest({
      actorId:actor.id,actorRoles:actor.roles ?? [],idempotencyKey,build
    });
    if (result.created) {
      await store.recordAudit({requestId:result.request.id,actorId:actor.id,type:"build.requested",decision:"awaiting_approval",metadata:{projectId:build.projectId,target:build.target,ref:build.ref}});
    }
    return result.request;
  }

  async function approveBuildRequest({credential,requestId,allow,reason}) {
    const approver=await authenticate(credential);
    if (!approver.roles?.includes("build:approve")) {
      throw new OrchestratorError("APPROVER_ROLE_REQUIRED","A separate authorized approver is required.",403);
    }
    if (typeof allow!=="boolean" || (reason!==undefined && (typeof reason!=="string" || reason.length>500))) {
      throw new OrchestratorError("INVALID_APPROVAL","Approval decision or reason is invalid.");
    }
    const existing=await store.getRequest(requestId);
    if (!existing) throw new OrchestratorError("NOT_FOUND","Build request not found.",404);
    const decided=await store.decideApproval({requestId,approverId:approver.id,allow,reason});
    if (!decided) throw new OrchestratorError("APPROVAL_ALREADY_DECIDED","No pending approval exists.",409);
    await store.recordAudit({requestId,actorId:approver.id,type:"build.approval",decision:allow?"approved":"denied",metadata:{requesterId:existing.actorId,reason:reason ?? null}});
    if (!allow) return decided;

    const requester={id:decided.actorId,active:true,roles:decided.actorRoles ?? []};
    const scope={projectId:decided.projectId,target:decided.target,ref:decided.ref};
    const decision=await permissionManager.authorize({
      actor:requester,capability:"build:dispatch",resource:"josetdossantos/Nextory",scope,requestId
    });
    await store.recordAudit({requestId,actorId:approver.id,type:"build.authorization",decision:decision?.allow===true?"allow":"deny",metadata:{capability:"build:dispatch"}});
    if (decision?.allow!==true) {
      await store.setStatus(requestId,"denied",{failureCode:"PERMISSION_DENIED"});
      throw new OrchestratorError("PERMISSION_DENIED","Permission Manager denied this build request.",403);
    }

    try {
      return await operationGateway.execute({
        actor:requester,capability:"build:dispatch",resource:"josetdossantos/Nextory",
        authorization:decision,requestId,
        operation:async()=>{
          const claimed=await store.claimDispatch(requestId);
          if (!claimed) throw new OrchestratorError("DISPATCH_ALREADY_CLAIMED","Dispatch was already claimed; reconcile before retrying.",409);
          const result=await github.dispatch({
            repository:"josetdossantos/Nextory",workflow:"android-apk.yml",ref:decided.ref,
            inputs:{project:decided.projectId,request_id:requestId,source_sha:decided.expectedSha ?? ""}
          });
          if (!Number.isSafeInteger(result?.workflowRunId) || result.workflowRunId<=0) {
            throw new OrchestratorError("DISPATCH_UNCONFIRMED","GitHub did not confirm the workflow run ID.",502);
          }
          const queued=await store.setStatus(requestId,"queued",{workflowRunId:result.workflowRunId});
          await store.recordAudit({requestId,actorId:approver.id,type:"build.dispatched",decision:"queued",metadata:{workflowRunId:result.workflowRunId}});
          return queued;
        }
      });
    } catch(error) {
      await store.setStatus(requestId,"failed",{failureCode:error?.code ?? "DISPATCH_FAILED"});
      await store.recordAudit({requestId,actorId:approver.id,type:"build.dispatch_failed",decision:"failed",metadata:{code:error?.code ?? "DISPATCH_FAILED"}});
      throw error;
    }
  }

  async function getBuildRequest({credential,requestId}) {
    const actor=await authenticate(credential);
    const request=await store.getOwnedRequest(requestId,actor.id);
    if (!request) throw new OrchestratorError("NOT_FOUND","Build request not found.",404);
    if (request.workflowRunId && ["queued","running"].includes(request.status)) {
      const run=await github.getRunStatus({repository:"josetdossantos/Nextory",runId:request.workflowRunId});
      if (run.repository==="josetdossantos/Nextory" && run.workflowId===workflowId && run.event==="workflow_dispatch" &&
          run.headBranch===request.ref && /^[a-f0-9]{40}$/i.test(run.headSha ?? "") &&
          (!request.expectedSha || run.headSha.toLowerCase()===request.expectedSha)) {
        const status=run.conclusion==="success"?"succeeded":run.conclusion?"failed":run.status==="in_progress"?"running":"queued";
        const sourceSha=run.headSha.toLowerCase();
        if(request.status!==status||request.sourceSha!==sourceSha||request.workflowRunAttempt!==run.runAttempt){
          await store.setStatus(requestId,status,{sourceSha,workflowRunAttempt:run.runAttempt});
          await store.recordAudit({requestId,actorId:actor.id,type:"build.status_reconciled",decision:status,metadata:{workflowRunId:request.workflowRunId,headSha:run.headSha}});
        }
      }
    }
    return store.getOwnedRequest(requestId,actor.id);
  }

  async function getArtifactDownload({credential,requestId}) {
    const actor=await authenticate(credential);
    await getBuildRequest({credential,requestId});
    let request=await store.getOwnedRequest(requestId,actor.id);
    if (!request) throw new OrchestratorError("NOT_FOUND","Build request not found.",404);
    if (request.status==="succeeded" && !request.artifact) {
      try {
        await artifactManager.processSuccessfulBuild(request);
      } catch(error) {
        await store.setStatus(requestId,"verification_failed",{failureCode:"ARTIFACT_VERIFICATION_FAILED"});
        await store.recordAudit({requestId,actorId:actor.id,type:"build.artifact_failed",decision:"verification_failed",metadata:{code:error?.code ?? "ARTIFACT_PROCESSING_FAILED"}});
        throw new OrchestratorError("ARTIFACT_VERIFICATION_FAILED","Artifact could not be verified and stored.",422);
      }
      request=await store.getOwnedRequest(requestId,actor.id);
    }
    if (request.status!=="ready" || !request.artifact?.objectKey) {
      throw new OrchestratorError("ARTIFACT_NOT_READY","Verified artifact is not ready for download.",409);
    }
    if (request.artifact.expiresAt && new Date(request.artifact.expiresAt).getTime()<=now().getTime()) {
      await store.setStatus(requestId,"expired",{failureCode:"ARTIFACT_EXPIRED"});
      throw new OrchestratorError("ARTIFACT_EXPIRED","Artifact retention period has ended.",410);
    }
    const url=await artifactStorage.createDownloadUrl(request.artifact.objectKey,{expiresIn:60});
    await store.recordAudit({requestId,actorId:actor.id,type:"build.artifact_download_authorized",decision:"allow",metadata:{sha256:request.artifact.sha256}});
    return {url,expiresIn:60,sha256:request.artifact.sha256,size:request.artifact.size};
  }

  async function listPendingApprovals({credential,limit=50}) {
    const actor=await authenticate(credential);
    if (!actor.roles?.includes("build:approve")) throw new OrchestratorError("APPROVER_ROLE_REQUIRED","Approver role is required.",403);
    return store.listPendingApprovals(limit);
  }

  async function listHistory({credential,limit=50,offset=0}) {
    const actor=await authenticate(credential);
    return store.listHistory(actor.id,limit,offset);
  }

  async function handleWebhook({rawBody,signature,deliveryId,event}) {
    if (!Buffer.isBuffer(rawBody) || typeof signature!=="string" || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
      throw new OrchestratorError("INVALID_WEBHOOK_SIGNATURE","Webhook signature is invalid.",401);
    }
    const expected=Buffer.from("sha256="+createHmac("sha256",webhookSecret).update(rawBody).digest("hex"));
    const supplied=Buffer.from(signature);
    if (expected.length!==supplied.length || !timingSafeEqual(expected,supplied)) {
      throw new OrchestratorError("INVALID_WEBHOOK_SIGNATURE","Webhook signature is invalid.",401);
    }
    let payload;
    try { payload=JSON.parse(rawBody.toString("utf8")); }
    catch { throw new OrchestratorError("INVALID_WEBHOOK_BODY","Webhook body is not valid JSON."); }
    if (typeof event!=="string" || event.length<1 || event.length>100) throw new OrchestratorError("INVALID_WEBHOOK_EVENT","Webhook event header is invalid.");
    if (typeof deliveryId!=="string" || deliveryId.length<1 || deliveryId.length>200) {
      throw new OrchestratorError("INVALID_DELIVERY","GitHub delivery ID is required.");
    }
    const payloadHash=createHash("sha256").update(rawBody).digest("hex");
    const first=await store.recordWebhookDelivery({deliveryId,eventName:event,payloadSha256:payloadHash});
    if (!first) return {accepted:true,duplicate:true};
    if (event!=="workflow_run" || payload?.repository?.full_name!=="josetdossantos/Nextory") {
      return {accepted:true,duplicate:false,ignored:true};
    }
    const run=payload.workflow_run;
    if (!run || run.workflow_id!==workflowId || run.event!=="workflow_dispatch" || !Number.isSafeInteger(run.id)) {
      return {accepted:true,duplicate:false,ignored:true};
    }
    const request=await store.findByRunId(run.id);
    if (!request || run.head_branch!==request.ref || !/^[a-f0-9]{40}$/i.test(run.head_sha ?? "") ||
        (request.expectedSha && run.head_sha!==request.expectedSha)) {
      return {accepted:true,duplicate:false,ignored:true};
    }
    if (!["queued","running"].includes(request.status)) return {accepted:true,duplicate:false,ignored:true};
    const status=run.conclusion==="success"?"succeeded":run.conclusion?"failed":run.status==="in_progress"?"running":"queued";
    if(request.status===status&&request.sourceSha===run.head_sha&&request.workflowRunAttempt===run.run_attempt){
      return {accepted:true,duplicate:false,ignored:true};
    }
    await store.setStatus(request.id,status,{sourceSha:run.head_sha,workflowRunAttempt:run.run_attempt});
    await store.recordAudit({requestId:request.id,type:"build.webhook_update",decision:status,metadata:{deliveryId,workflowRunId:run.id,headSha:run.head_sha}});
    return {accepted:true,duplicate:false,updated:true};
  }

  return Object.freeze({createBuildRequest,approveBuildRequest,getBuildRequest,getArtifactDownload,listHistory,listPendingApprovals,handleWebhook});
}
