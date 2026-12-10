import test from "node:test";
import assert from "node:assert/strict";
import { AuditLog, OperationGateway, PermissionManager } from "../src/index.js";

const request = {
  id: "inspect-1",
  actorId: "tester",
  capability: "project.inspect",
  resource: "repo:sample",
  access: "read",
  purpose: "Inspect sample project",
  risk: "R1"
};

test("blocked requests never reach the adapter", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  const audit = new AuditLog();
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: audit,
    adapters: { "project.inspect": async () => { executions++; } }
  });

  const result = await gateway.execute(request);
  assert.equal(result.ok, false);
  assert.equal(executions, 0);
  assert.equal(audit.list()[0].outcome, "blocked");
});

test("authorized requests are audited before and after adapter execution", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  permissions.addGrant({
    id: "g-1",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  const audit = new AuditLog();
  const sequence = [];
  const adapter = async ({ payload }) => {
    sequence.push("adapter");
    return { files: payload.files };
  };
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: {
      record(event) {
        sequence.push(event.event);
        return audit.record(event);
      }
    },
    adapters: { "project.inspect": adapter }
  });

  const result = await gateway.execute(request, { files: 3 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.result, { files: 3 });
  assert.deepEqual(sequence, ["operation.started", "adapter", "operation.completed"]);
  assert.equal(audit.list().length, 2);
});

test("audit failure before execution blocks the adapter", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  permissions.addGrant({
    id: "g-2",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: { record() { throw new Error("storage unavailable"); } },
    adapters: { "project.inspect": async () => { executions++; } }
  });

  const result = await gateway.execute(request);
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "AUDIT_UNAVAILABLE");
  assert.equal(executions, 0);
});

test("missing adapters are rejected without consuming a permission grant", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  permissions.addGrant({
    id: "g-3",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: new AuditLog(),
    adapters: {}
  });
  const result = await gateway.execute(request);
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "ADAPTER_NOT_FOUND");
});

test("audit log redacts secret-like fields and values recursively", () => {
  const audit = new AuditLog({ clock: () => 123 });
  audit.record({
    event: "test",
    apiKey: "do-not-store",
    nested: { password: "hidden" },
    output: ["Bearer abc.def.ghi", "ordinary output"],
    url: "https://example.test/?token=supersecret"
  });
  const [event] = audit.list();
  assert.equal(event.apiKey, "[REDACTED]");
  assert.equal(event.nested.password, "[REDACTED]");
  assert.equal(event.output[0], "[REDACTED]");
  assert.equal(event.url, "https://example.test/?token=[REDACTED]");
});

test("adapter failures produce an explicit failed audit event", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  permissions.addGrant({
    id: "g-4",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  const audit = new AuditLog();
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: audit,
    adapters: { "project.inspect": async () => { throw new Error("secret token"); } }
  });
  const result = await gateway.execute(request);
  assert.equal(result.ok, false);
  assert.equal(result.error, "ADAPTER_EXECUTION_FAILED");
  assert.deepEqual(audit.list().map(event => event.event), [
    "operation.started",
    "operation.failed"
  ]);
});
