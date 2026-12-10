import { createServer } from "node:http";
import { NativeExecutionError } from "./native-execution.js";

const MAX_BODY = 64 * 1024;
function bearer(req) {
  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(req.headers.authorization ?? "");
  return match?.[1] ?? null;
}
async function readJson(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new NativeExecutionError("BODY_TOO_LARGE", "Request body exceeds 64 KiB.", 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new NativeExecutionError("INVALID_JSON", "Request body must be valid JSON."); }
}
function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}

/**
 * Internal native-execution API. User identity and worker identity are resolved
 * from separate OIDC providers; caller-supplied actor/tenant/worker IDs are ignored.
 */
export function createNativeExecutionHttpServer({ scheduler, userIdentityProvider, workerIdentityProvider }) {
  if (!scheduler || !userIdentityProvider || !workerIdentityProvider) {
    throw new Error("Native execution API requires scheduler and both identity providers.");
  }
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://native-execution.local");
      if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { status: "ok", service: "nexora-native-execution" });

      if (req.method === "POST" && url.pathname === "/v1/native/jobs") {
        const actor = await userIdentityProvider.authenticate(bearer(req));
        if (!actor?.id || actor.active !== true || !actor.tenantId || !actor.roles?.includes("native:execute")) {
          throw new NativeExecutionError("UNAUTHENTICATED_OR_UNAUTHORIZED", "An active tenant identity with native:execute is required.", 403);
        }
        const body = await readJson(req);
        if (!body || typeof body !== "object" || Array.isArray(body) || body.repository !== "josetdossantos/Nextory") {
          throw new NativeExecutionError("REPOSITORY_NOT_ALLOWED", "This first native worker is restricted to josetdossantos/Nextory.", 403);
        }
        const idempotencyKey = req.headers["idempotency-key"];
        const result = await scheduler.enqueue({
          actor: { id: actor.id, tenantId: actor.tenantId, active: true },
          input: { ...body, tenantId: actor.tenantId, actorId: actor.id, idempotencyKey }
        });
        return send(res, 202, result);
      }

      const worker = await workerIdentityProvider.authenticate(bearer(req));
      if (!worker?.id || !worker.tenantId || worker.active !== true) {
        throw new NativeExecutionError("WORKER_UNAUTHENTICATED", "A valid bound worker workload identity is required.", 401);
      }
      if (req.method === "POST" && url.pathname === "/v1/native/worker/register") {
        return send(res, 200, await scheduler.registerWorker({
          worker: { id: worker.id }, tenantId: worker.tenantId,
          capabilities: ["node-test-v1"], maxConcurrency: 1
        }));
      }
      if (req.method === "POST" && url.pathname === "/v1/native/worker/heartbeat") {
        return send(res, 200, await scheduler.heartbeatWorker({ worker: { id: worker.id }, tenantId: worker.tenantId }));
      }
      if (req.method === "POST" && url.pathname === "/v1/native/worker/lease") {
        const lease = await scheduler.leaseNext({ worker: { id: worker.id }, tenantId: worker.tenantId });
        return send(res, 200, { job: lease });
      }
      const heartbeat = /^\/v1\/native\/worker\/jobs\/([0-9a-f-]{36})\/heartbeat$/.exec(url.pathname);
      if (req.method === "POST" && heartbeat) {
        const body = await readJson(req);
        return send(res, 200, await scheduler.heartbeat({ workerId: worker.id, jobId: heartbeat[1], leaseToken: body.leaseToken }));
      }
      const finish = /^\/v1\/native\/worker\/jobs\/([0-9a-f-]{36})\/finish$/.exec(url.pathname);
      if (req.method === "POST" && finish) {
        const body = await readJson(req);
        return send(res, 200, await scheduler.finish({
          workerId: worker.id, jobId: finish[1], leaseToken: body.leaseToken, outcome: body.outcome
        }));
      }
      return send(res, 404, { error: "NOT_FOUND" });
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      return send(res, status, { error: status === 500 ? "INTERNAL_ERROR" : error.code ?? "REQUEST_FAILED", message: status === 500 ? "Internal server error." : error.message });
    }
  });
}
