import test from "node:test";
import assert from "node:assert/strict";
import { AuditLog, OperationGateway, PermissionManager } from "../src/index.js";

const request = {
  id: "revocation-race-1",
  actorId: "tester",
  capability: "project.inspect",
  resource: "repo:sample",
  access: "read",
  purpose: "Inspect a sample project",
  risk: "R1"
};

test("grant revoked by the audit sink is rechecked before adapter execution", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  permissions.addGrant({
    id: "revocable-grant",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });

  const audit = new AuditLog();
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: {
      record(event) {
        const saved = audit.record(event);
        if (event.event === "operation.started") {
          permissions.revokeGrant("revocable-grant");
        }
        return saved;
      }
    },
    adapters: {
      "project.inspect": async () => {
        executions += 1;
        return "should never run";
      }
    }
  });

  const result = await gateway.execute(request);
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "PERMISSION_DENIED");
  assert.equal(executions, 0);
  assert.ok(audit.list().some(event => event.event === "operation.authorization_changed"));
});

test("an audit failure still blocks the adapter before any side effect", async () => {
  const permissions = new PermissionManager({ riskClassifier: () => "R1" });
  permissions.addGrant({
    id: "audit-required-grant",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: { record() { throw new Error("audit unavailable"); } },
    adapters: { "project.inspect": async () => { executions += 1; } }
  });
  const result = await gateway.execute(request);
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "AUDIT_UNAVAILABLE");
  assert.equal(executions, 0);
});
