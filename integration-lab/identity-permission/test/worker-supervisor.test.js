import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { IsolatedWorkerSupervisor } from "../src/isolated-worker-supervisor.js";
import { PermissionManager } from "../src/permission-manager.js";
import { OperationGateway } from "../src/operation-gateway.js";
import { AuditLog } from "../src/audit-log.js";

const nonCooperative = fileURLToPath(new URL("./non-cooperative-worker.js", import.meta.url));
const echo = fileURLToPath(new URL("./echo-worker.js", import.meta.url));
const supervisor = new IsolatedWorkerSupervisor({
  workers: { "non-cooperative": nonCooperative, "echo": echo }
});

test("allowlisted isolated worker returns structured output", async () => {
  const result = await supervisor.run("echo", { request: { id:"op-1" } });
  assert.deepEqual(result, { accepted:true, requestId:"op-1" });
});

test("worker ignoring cancellation is terminated at process boundary", async () => {
  const controller = new AbortController();
  const pending = supervisor.run("non-cooperative", {}, { signal:controller.signal, timeoutMs:5000 });
  await new Promise(resolve => setTimeout(resolve, 150));
  controller.abort();
  await assert.rejects(pending, error => error.code === "WORKER_ABORTED");
});

test("worker ignoring cancellation is killed on timeout", async () => {
  await assert.rejects(
    supervisor.run("non-cooperative", {}, { timeoutMs:150 }),
    error => error.code === "WORKER_TIMEOUT"
  );
});

test("unregistered worker cannot be started", async () => {
  await assert.rejects(supervisor.run("arbitrary-path", {}), error => error.code === "WORKER_NOT_ALLOWED");
});

test("Operation Gateway revocation kills a non-cooperative worker process", async () => {
  const permissions = new PermissionManager();
  const grantId = permissions.addGrant({
    id:"worker-revocation-grant", actorId:"worker-actor",
    capability:"sandbox.run", resource:"sandbox:job", access:"read",
    expiresAt:Date.now()+10_000
  });
  const audit = new AuditLog();
  const gateway = new OperationGateway({
    permissionManager:permissions, auditLog:audit,
    adapters:{ "sandbox.run":supervisor.adapter("non-cooperative",{timeoutMs:5000}) }
  });
  const pending = gateway.execute({
    id:"worker-revocation-op",actorId:"worker-actor",
    capability:"sandbox.run",resource:"sandbox:job",
    access:"read",purpose:"worker cancellation test",risk:"R1"
  },{});
  await new Promise(resolve => setTimeout(resolve,200));
  assert.equal(permissions.revokeGrant(grantId),true);
  const result = await pending;
  assert.equal(result.ok,false);
  assert.equal(result.error,"OPERATION_CANCELLED");
  assert.equal(audit.list()[0].outcome,"cancelled");
});
