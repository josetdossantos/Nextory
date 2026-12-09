import test from "node:test";
import assert from "node:assert/strict";
import { AuditLog, fingerprintPayload, OperationGateway, PermissionManager } from "../src/index.js";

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

test("gateway blocks a write when approved payload is changed", async () => {
  const permissions = new PermissionManager();
  const writeRequest = {
    ...request,
    id: "write-gateway-1",
    access: "write",
    risk: "R2",
    approvalId: "approval-gateway-1"
  };
  const approvedPayload = { path: "docs/SECURITY.md", content: "approved" };
  permissions.addGrant({
    id: "g-write",
    actorId: writeRequest.actorId,
    capability: writeRequest.capability,
    resource: writeRequest.resource,
    access: writeRequest.access,
    expiresAt: Date.now() + 60_000
  });
  permissions.registerApproval({
    id: writeRequest.approvalId,
    requestId: writeRequest.id,
    actorId: writeRequest.actorId,
    capability: writeRequest.capability,
    resource: writeRequest.resource,
    access: writeRequest.access,
    purpose: writeRequest.purpose,
    risk: writeRequest.risk,
    payloadDigest: fingerprintPayload(approvedPayload),
    approved: true,
    expiresAt: Date.now() + 60_000
  });

  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: new AuditLog(),
    adapters: { "project.inspect": async () => { executions++; } }
  });

  const result = await gateway.execute(writeRequest, { ...approvedPayload, content: "tampered" });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "APPROVAL_MISMATCH");
  assert.equal(executions, 0);
});

test("gateway rejects non-JSON payloads before adapter execution", async () => {
  const permissions = new PermissionManager();
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: new AuditLog(),
    adapters: { "project.inspect": async () => { executions++; } }
  });
  const payload = {};
  payload.self = payload;

  const result = await gateway.execute(request, payload);
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "INVALID_PAYLOAD");
  assert.equal(executions, 0);
});

test("audit log redacts secret-like fields", () => {
  const audit = new AuditLog({ clock: () => 123 });
  audit.record({ event: "test", apiKey: "do-not-store", nested: { password: "hidden" } });
  const [event] = audit.list();
  assert.equal(event.apiKey, "[REDACTED]");
  assert.equal(event.nested.password, "[REDACTED]");
});
