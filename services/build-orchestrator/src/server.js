import { createServer } from "node:http";
import { OrchestratorError } from "./core.js";

const MAX_BODY = 1024 * 1024;

async function readJson(req) {
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>MAX_BODY) throw new OrchestratorError("BODY_TOO_LARGE","Request body exceeds 1 MiB.",413);
    chunks.push(chunk);
  }
  try { return {raw:Buffer.concat(chunks),value:JSON.parse(Buffer.concat(chunks).toString("utf8"))}; }
  catch { throw new OrchestratorError("INVALID_JSON","Request body must be valid JSON."); }
}

function bearer(req) {
  const value=req.headers.authorization ?? "";
  const match=/^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(value);
  return match?.[1] ?? null;
}

export function createOrchestratorHttpServer(orchestrator) {
  return createServer(async(req,res)=>{
    const send=(status,body)=>{
      res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});
      res.end(JSON.stringify(body));
    };
    try {
      const url=new URL(req.url ?? "/", "http://orchestrator.local");
      if (req.method==="GET" && url.pathname==="/health") {
        return send(200,{status:"ok",service:"nexora-build-orchestrator"});
      }
      const page = Number(url.searchParams.get("page") ?? 1);
      const perPage = Number(url.searchParams.get("perPage") ?? 50);
      if (req.method==="GET" && url.pathname==="/v1/workflows") {
        return send(200,await orchestrator.listWorkflows({credential:bearer(req),page,perPage}));
      }
      if (req.method==="GET" && url.pathname==="/v1/workflow-runs") {
        const workflowIdRaw=url.searchParams.get("workflowId");
        const workflowId=workflowIdRaw===null?undefined:Number(workflowIdRaw);
        const branch=url.searchParams.get("branch") ?? undefined;
        const status=url.searchParams.get("status") ?? undefined;
        return send(200,await orchestrator.listWorkflowRuns({credential:bearer(req),workflowId,branch,status,page,perPage}));
      }
      const runJobsMatch=/^\\/v1\\/workflow-runs\\/([0-9]+)\\/jobs$/.exec(url.pathname);
      if (req.method==="GET" && runJobsMatch) {
        return send(200,await orchestrator.listWorkflowJobs({credential:bearer(req),runId:Number(runJobsMatch[1]),page,perPage}));
      }
      const runMatch=/^\\/v1\\/workflow-runs\\/([0-9]+)$/.exec(url.pathname);
      if (req.method==="GET" && runMatch) {
        return send(200,await orchestrator.getWorkflowRun({credential:bearer(req),runId:Number(runMatch[1])}));
      }
      const logsMatch=/^\\/v1\\/workflow-jobs\\/([0-9]+)\\/logs$/.exec(url.pathname);
      if (req.method==="GET" && logsMatch) {
        return send(200,await orchestrator.getWorkflowJobLogs({credential:bearer(req),jobId:Number(logsMatch[1])}));
      }
      if (req.method==="POST" && url.pathname==="/v1/build-requests") {
        const {value}=await readJson(req);
        const result=await orchestrator.createBuildRequest({
          credential:bearer(req),idempotencyKey:req.headers["idempotency-key"],input:value
        });
        return send(202,result);
      }
      if (req.method==="GET" && url.pathname==="/v1/approvals/pending") {
        const limit=Number(url.searchParams.get("limit") ?? 50);
        if (!Number.isInteger(limit)) throw new OrchestratorError("INVALID_PAGINATION","Pagination value is invalid.");
        return send(200,{items:await orchestrator.listPendingApprovals({credential:bearer(req),limit})});
      }
      if (req.method==="GET" && url.pathname==="/v1/build-requests") {
        const limit=Number(url.searchParams.get("limit") ?? 50);
        const offset=Number(url.searchParams.get("offset") ?? 0);
        if (!Number.isInteger(limit) || !Number.isInteger(offset) || offset<0) {
          throw new OrchestratorError("INVALID_PAGINATION","Pagination values are invalid.");
        }
        return send(200,{items:await orchestrator.listHistory({credential:bearer(req),limit,offset})});
      }
      const approveMatch=/^\/v1\/build-requests\/([0-9a-f-]{36})\/approve$/.exec(url.pathname);
      if (req.method==="POST" && approveMatch) {
        const {value}=await readJson(req);
        const body=value && typeof value==="object" && !Array.isArray(value) ? value : {};
        const result=await orchestrator.approveBuildRequest({
          credential:bearer(req),requestId:approveMatch[1],allow:body.allow,reason:body.reason
        });
        return send(200,result);
      }
      const artifactMatch=/^\/v1\/build-requests\/([0-9a-f-]{36})\/artifact$/.exec(url.pathname);
      if (req.method==="GET" && artifactMatch) {
        return send(200,await orchestrator.getArtifactDownload({credential:bearer(req),requestId:artifactMatch[1]}));
      }
      const match=/^\/v1\/build-requests\/([0-9a-f-]{36})$/.exec(url.pathname);
      if (req.method==="GET" && match) {
        return send(200,await orchestrator.getBuildRequest({credential:bearer(req),requestId:match[1]}));
      }
      if (req.method==="POST" && url.pathname==="/v1/github/webhooks") {
        const {raw}=await readJson(req);
        const result=await orchestrator.handleWebhook({
          rawBody:raw,signature:req.headers["x-hub-signature-256"],
          deliveryId:req.headers["x-github-delivery"],event:req.headers["x-github-event"]
        });
        return send(202,result);
      }
      return send(404,{error:"NOT_FOUND"});
    } catch(error) {
      const status=Number.isInteger(error?.status)?error.status:error instanceof OrchestratorError?error.status:500;
      return send(status,{
        error:status===500?"INTERNAL_ERROR":error.code ?? "REQUEST_FAILED",
        message:status===500?"Internal server error.":error.message
      });
    }
  });
}
