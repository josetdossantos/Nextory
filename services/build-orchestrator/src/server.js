import { createServer } from "node:http";
import { OrchestratorError } from "./core.js";

const MAX_BODY = 1024 * 1024;

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new OrchestratorError("BODY_TOO_LARGE", "Request body exceeds 1 MiB.", 413);
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks);
  return { raw, value: JSON.parse(raw.toString("utf8")) };
}

function bearer(req) {
  const value = req.headers.authorization ?? "";
  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(value);
  return match?.[1] ?? null;
}

export function createOrchestratorHttpServer(orchestrator) {
  return createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === "GET" && req.url === "/health") return send(200, { status: "ok", service: "nexora-build-orchestrator" });
      if (req.method === "POST" && req.url === "/v1/build-requests") {
        const { value } = await readJson(req);
        const result = await orchestrator.createBuildRequest({
          credential: bearer(req), idempotencyKey: req.headers["idempotency-key"], input: value
        });
        return send(202, result);
      }
      const match = /^\/v1\/build-requests\/([0-9a-f-]{36})$/.exec(req.url ?? "");
      if (req.method === "GET" && match) {
        const result = await orchestrator.getBuildRequest({ credential: bearer(req), requestId: match[1] });
        return send(200, result);
      }
      if (req.method === "POST" && req.url === "/v1/github/webhooks") {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > MAX_BODY) throw new OrchestratorError("BODY_TOO_LARGE", "Webhook exceeds 1 MiB.", 413);
          chunks.push(chunk);
        }
        const result = await orchestrator.handleWebhook({
          rawBody: Buffer.concat(chunks),
          signature: req.headers["x-hub-signature-256"],
          deliveryId: req.headers["x-github-delivery"],
          event: req.headers["x-github-event"]
        });
        return send(202, result);
      }
      return send(404, { error: "NOT_FOUND" });
    } catch (error) {
      const status = error instanceof OrchestratorError ? error.status : 500;
      return send(status, {
        error: error instanceof OrchestratorError ? error.code : "INTERNAL_ERROR",
        message: status === 500 ? "Internal server error." : error.message
      });
    }
  });
}
