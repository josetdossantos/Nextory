import test from "node:test";
import assert from "node:assert/strict";
import {
  AuditLog,
  IdentityManager,
  OperationGateway,
  PermissionManager
} from "../src/index.js";

const request = {
  id: "inspect-1",
  actorId: "caller-controlled-id",
  capability: "project.inspect",
  resource: "repo:sample",
  access: "read",
  purpose: "Inspect sample project",
  risk: "R1"
};

async function authenticatedPrincipal() {
  const identityManager = new IdentityManager({
    verifyProof: async proof => proof,
    trustedIssuers: ["test-issuer"],
    clock: () => 1_000
  });
  const principal = await identityManager.authenticate({
    principalId: "principal:tester",
    principalType: "human",
    issuer: "test-issuer",
    authMethod: "test",
    assurance: "AAL2",
    authenticatedAt: 1_000
  });
  return { identityManager, principal };
}

test("blocked requests never reach the adapter", async () => {
  const { identityManager, principal } = await authenticatedPrincipal();
  const permissions = new PermissionManager();
  const audit = new AuditLog();
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    identityManager,
    auditLog: audit,
    adapters: { "project.inspect": async () => { executions++; } }
  });

  const result = await gateway.execute(request, {}, { principal });
  assert.equal(result.ok, false);
  assert.equal(executions, 0);
  assert.equal(audit.list()[0].outcome, "blocked");
  assert.equal(audit.list()[0].actorId, "principal:tester");
});

test("missing or forged identity is denied before permission evaluation", async () => {
  const { identityManager } = await authenticatedPrincipal();
  const permissions = new PermissionManager();
  const audit = new AuditLog();
  let authorizationCalls = 0;
  const gateway = new OperationGateway({
    permissionManager: {
      authorize() {
        authorizationCalls++;
        return { allowed: true, code: "AUTHORIZED" };
      }
    },
    identityManager,
    auditLog: audit,
    adapters: { "project.inspect": async () => "executed" }
  });

  const result = await gateway.execute(request, {}, {
    principal: { principalId: "principal:forged" }
  });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "IDENTITY_REQUIRED");
  assert.equal(authorizationCalls, 0);
  assert.equal(audit.list()[0].actorId, null);
});

test("caller-supplied actorId cannot borrow another principal's grant", async () => {
  const { identityManager, principal } = await authenticatedPrincipal();
  const permissions = new PermissionManager();
  permissions.addGrant({
    id: "grant-attacker",
    actorId: "caller-controlled-id",
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  const audit = new AuditLog();
  let executions = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    identityManager,
    auditLog: audit,
    adapters: { "project.inspect": async () => { executions++; } }
  });

  const result = await gateway.execute(request, {}, { principal });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "PERMISSION_DENIED");
  assert.equal(executions, 0);
});

test("authorized requests use authenticated principal and mandatory Permission Manager", async () => {
  const { identityManager, principal } = await authenticatedPrincipal();
  const permissions = new PermissionManager();
  permissions.addGrant({
    id: "g-1",
    actorId: "principal:tester",
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    expiresAt: Date.now() + 60_000
  });
  const audit = new AuditLog();
  const gateway = new OperationGateway({
    permissionManager: permissions,
    identityManager,
    auditLog: audit,
    adapters: {
      "project.inspect": async ({ payload, request: authorizedRequest, principal: context }) => ({
        files: payload.files,
        actorId: authorizedRequest.actorId,
        principalType: context.principalType
      })
    }
  });

  const result = await gateway.execute(request, { files: 3 }, { principal });
  assert.equal(result.ok, true);
  assert.deepEqual(result.result, {
    files: 3,
    actorId: "principal:tester",
    principalType: "human"
  });
  assert.equal(audit.list()[0].actorId, "principal:tester");
  assert.equal(audit.list()[0].outcome, "success");
});

test("gateway construction requires both Identity Manager and Permission Manager", () => {
  const audit = new AuditLog();
  assert.throws(() => new OperationGateway({
    permissionManager: new PermissionManager(),
    auditLog: audit
  }), /identity manager is required/);
  assert.throws(() => new OperationGateway({
    identityManager: {},
    auditLog: audit
  }), /permission manager is required/);
});

test("audit log redacts secret-like fields", () => {
  const audit = new AuditLog({ clock: () => 123 });
  audit.record({ event: "test", apiKey: "do-not-store", nested: { password: "hidden" } });
  const [event] = audit.list();
  assert.equal(event.apiKey, "[REDACTED]");
  assert.equal(event.nested.password, "[REDACTED]");
});
