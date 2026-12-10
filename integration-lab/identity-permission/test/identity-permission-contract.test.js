import test from "node:test";
import assert from "node:assert/strict";
import { IdentityManager } from "../src/identity-manager.js";
import { PermissionManager } from "../src/permission-manager.js";
import { OperationGateway } from "../src/operation-gateway.js";
import { AuditLog } from "../src/audit-log.js";
import { IdentityBoundGateway } from "../src/identity-bound-gateway.js";

const NOW = 10_000;
const claims = (overrides = {}) => ({
  principalId: "principal:test-user",
  principalType: "human",
  issuer: "nexora.test",
  authMethod: "test-verifier",
  assurance: "AAL2",
  authenticatedAt: NOW,
  ...overrides
});

function fixture() {
  const identity = new IdentityManager({
    verifyProof: async proof => proof,
    trustedIssuers: ["nexora.test"],
    clock: () => NOW
  });
  const permissions = new PermissionManager({ clock: () => NOW });
  const audit = new AuditLog({ clock: () => NOW });
  let adapterCalls = 0;
  const gateway = new OperationGateway({
    permissionManager: permissions,
    auditLog: audit,
    adapters: {
      "sandbox.inspect": async ({ request, payload }) => {
        adapterCalls += 1;
        return { actorId: request.actorId, inspected: payload.target };
      }
    }
  });
  return {
    identity,
    permissions,
    audit,
    bound: new IdentityBoundGateway({ identityManager: identity, operationGateway: gateway }),
    get adapterCalls() { return adapterCalls; }
  };
}

function readRequest(overrides = {}) {
  return {
    id: "contract-read-1",
    capability: "sandbox.inspect",
    resource: "sandbox:fixture",
    access: "read",
    purpose: "Validate identity-permission integration",
    risk: "R1",
    ...overrides
  };
}

test("trusted principal is bound to actorId and operation is audited", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  f.permissions.addGrant({
    id: "grant-test",
    actorId: "principal:test-user",
    capability: "sandbox.inspect",
    resource: "sandbox:fixture",
    access: "read",
    expiresAt: NOW + 1000
  });

  const result = await f.bound.execute(principal, readRequest(), { target: "fixture" });
  assert.equal(result.ok, true);
  assert.deepEqual(result.result, { actorId: "principal:test-user", inspected: "fixture" });
  assert.equal(f.adapterCalls, 1);
  assert.equal(f.audit.list()[0].outcome, "success");
  assert.equal(f.audit.list()[0].actorId, "principal:test-user");
});

test("forged or cloned principal is rejected before permission lookup or adapter", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const clone = { ...principal };
  const result = await f.bound.execute(clone, readRequest(), { target: "fixture" });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "UNTRUSTED_PRINCIPAL");
  assert.equal(f.adapterCalls, 0);
  assert.equal(f.audit.list().length, 0);
});

test("caller cannot substitute another actorId", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const result = await f.bound.execute(
    principal,
    readRequest({ actorId: "principal:admin" }),
    { target: "fixture" }
  );
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "PRINCIPAL_SCOPE_MISMATCH");
  assert.equal(f.adapterCalls, 0);
});

test("valid identity without a matching grant is denied by default", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const result = await f.bound.execute(principal, readRequest(), { target: "fixture" });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "PERMISSION_DENIED");
  assert.equal(f.adapterCalls, 0);
  assert.equal(f.audit.list()[0].outcome, "blocked");
});

test("untrusted issuer cannot mint a principal", async () => {
  const f = fixture();
  await assert.rejects(
    f.identity.authenticate(claims({ issuer: "attacker.invalid" })),
    error => error.code === "UNTRUSTED_ISSUER"
  );
  assert.equal(f.adapterCalls, 0);
});

test("stale and future-dated authentication cannot enter the gateway", async () => {
  const f = fixture();
  await assert.rejects(
    f.identity.authenticate(claims({ authenticatedAt: NOW - 400_000 })),
    error => error.code === "STALE_AUTHENTICATION"
  );
  await assert.rejects(
    f.identity.authenticate(claims({ authenticatedAt: NOW + 1 })),
    error => error.code === "STALE_AUTHENTICATION"
  );
  assert.equal(f.adapterCalls, 0);
});

test("secret material is not copied into audit events", () => {
  const f = fixture();
  f.audit.record({
    event: "contract-test",
    apiKey: "never-persist-this",
    nested: { accessToken: "never-persist-this-either" }
  });
  const event = f.audit.list()[0];
  assert.equal(event.apiKey, "[REDACTED]");
  assert.equal(event.nested.accessToken, "[REDACTED]");
});

test("missing principal is denied without invoking adapter", async () => {
  const f = fixture();
  const result = await f.bound.execute(null, readRequest(), { target: "fixture" });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "UNTRUSTED_PRINCIPAL");
  assert.equal(f.adapterCalls, 0);
});
