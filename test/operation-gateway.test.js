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
  const permissions = new PermissionManager();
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

test("authorized requests execute through the gateway and are audited", async () => {
  const permissions = new PermissionManager();
  permissions.addGrant({
    id: "g-1",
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
    adapters: { "project.inspect": async ({ payload }) => ({ files: payload.files }) }
  });

  const result = await gateway.execute(request, { files: 3 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.result, { files: 3 });
  assert.equal(audit.list()[0].outcome, "success");
});

test("audit log redacts secret-like fields", () => {
  const audit = new AuditLog({ clock: () => 123 });
  audit.record({ event: "test", apiKey: "do-not-store", nested: { password: "hidden" } });
  const [event] = audit.list();
  assert.equal(event.apiKey, "[REDACTED]");
  assert.equal(event.nested.password, "[REDACTED]");
});
