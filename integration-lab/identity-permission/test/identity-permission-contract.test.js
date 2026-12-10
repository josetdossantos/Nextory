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

import { RevocableIdentityBoundary } from "../src/revocable-identity-boundary.js";

test("revoked identity is denied before permission evaluation", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const revocable = new RevocableIdentityBoundary(f.identity);
  const protectedGateway = new IdentityBoundGateway({
    identityManager: revocable,
    operationGateway: { execute: (...args) => f.bound.execute(...args) }
  });
  assert.equal(revocable.revoke(principal), true);
  const result = await protectedGateway.execute(principal, readRequest(), { target: "fixture" });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "IDENTITY_REVOKED");
  assert.equal(f.adapterCalls, 0);
});

test("permission grant revocation blocks the next operation", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const grantId = f.permissions.addGrant({
    id: "revocable-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "read", expiresAt: NOW + 1000
  });
  assert.equal(f.permissions.revokeGrant(grantId), true);
  const result = await f.bound.execute(principal, readRequest(), { target: "fixture" });
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "PERMISSION_DENIED");
  assert.equal(f.adapterCalls, 0);
});

test("expired permission grant is denied at authorization time", async () => {
  let now = NOW;
  const identity = new IdentityManager({
    verifyProof: async proof => proof, trustedIssuers: ["nexora.test"], clock: () => now
  });
  const permissions = new PermissionManager({ clock: () => now });
  const audit = new AuditLog({ clock: () => now });
  let calls = 0;
  const operation = new OperationGateway({
    permissionManager: permissions, auditLog: audit,
    adapters: { "sandbox.inspect": async () => { calls += 1; } }
  });
  const principal = await identity.authenticate(claims());
  const bound = new IdentityBoundGateway({ identityManager: identity, operationGateway: operation });
  permissions.addGrant({
    id: "short-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "read", expiresAt: NOW + 1
  });
  now = NOW + 2;
  const result = await bound.execute(principal, readRequest(), {});
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "PERMISSION_DENIED");
  assert.equal(calls, 0);
});

test("approval is bound to exact payload and cannot be replayed", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const { fingerprintPayload } = await import("../src/permission-manager.js");
  f.permissions.addGrant({
    id: "write-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "write", expiresAt: NOW + 1000
  });
  const payload = { target: "fixture", value: "approved" };
  f.permissions.registerApproval({
    id: "approval-once", requestId: "write-1", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "write", purpose: "Approved sandbox write", risk: "R2",
    payloadDigest: fingerprintPayload(payload), approved: true, expiresAt: NOW + 1000
  });
  const request = readRequest({
    id: "write-1", access: "write", risk: "R2",
    purpose: "Approved sandbox write", approvalId: "approval-once"
  });
  const first = await f.bound.execute(principal, request, payload);
  assert.equal(first.ok, true);
  const replay = await f.bound.execute(principal, request, payload);
  assert.equal(replay.ok, false);
  assert.equal(replay.decision.code, "APPROVAL_REPLAYED");
  assert.equal(f.adapterCalls, 1);
});

test("same approval submitted concurrently authorizes at most one adapter call", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const { fingerprintPayload } = await import("../src/permission-manager.js");
  f.permissions.addGrant({
    id: "concurrent-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "write", expiresAt: NOW + 1000
  });
  const payload = { target: "fixture" };
  f.permissions.registerApproval({
    id: "approval-concurrent", requestId: "write-concurrent",
    actorId: "principal:test-user", capability: "sandbox.inspect",
    resource: "sandbox:fixture", access: "write",
    purpose: "Concurrent approval test", risk: "R2",
    payloadDigest: fingerprintPayload(payload), approved: true, expiresAt: NOW + 1000
  });
  const request = readRequest({
    id: "write-concurrent", access: "write", risk: "R2",
    purpose: "Concurrent approval test", approvalId: "approval-concurrent"
  });
  const results = await Promise.all([
    f.bound.execute(principal, request, payload),
    f.bound.execute(principal, request, payload)
  ]);
  assert.equal(results.filter(x => x.ok).length, 1);
  assert.equal(results.filter(x => x.decision.code === "APPROVAL_REPLAYED").length, 1);
  assert.equal(f.adapterCalls, 1);
});

test("adapter failure is contained and audited without leaking exception details", async () => {
  const identity = new IdentityManager({
    verifyProof: async proof => proof, trustedIssuers: ["nexora.test"], clock: () => NOW
  });
  const permissions = new PermissionManager({ clock: () => NOW });
  const audit = new AuditLog({ clock: () => NOW });
  permissions.addGrant({
    id: "failure-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "read", expiresAt: NOW + 1000
  });
  const operation = new OperationGateway({
    permissionManager: permissions, auditLog: audit,
    adapters: { "sandbox.inspect": async () => { throw new Error("private secret details"); } }
  });
  const principal = await identity.authenticate(claims());
  const bound = new IdentityBoundGateway({ identityManager: identity, operationGateway: operation });
  const result = await bound.execute(principal, readRequest(), {});
  assert.equal(result.ok, false);
  assert.equal(result.error, "ADAPTER_EXECUTION_FAILED");
  assert.equal(JSON.stringify(result).includes("private secret details"), false);
  assert.equal(audit.list()[0].outcome, "failed");
  assert.equal(audit.list()[0].error, "ADAPTER_EXECUTION_FAILED");
});

test("grant revocation aborts an in-flight cooperative adapter", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  const grantId = f.permissions.addGrant({
    id: "inflight-revoke-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "read", expiresAt: NOW + 5000
  });
  let started = false;
  const audit = new AuditLog({ clock: () => NOW });
  const operation = new OperationGateway({
    permissionManager: f.permissions,
    auditLog: audit,
    adapters: { "sandbox.inspect": async ({ signal }) => {
      started = true;
      await new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
      return "should-not-complete";
    } }
  });
  const bound = new IdentityBoundGateway({ identityManager: f.identity, operationGateway: operation });
  const pending = bound.execute(principal, readRequest(), {});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(started, true);
  assert.equal(f.permissions.revokeGrant(grantId), true);
  const result = await pending;
  assert.equal(result.ok, false);
  assert.equal(result.error, "OPERATION_CANCELLED");
  assert.equal(audit.list()[0].outcome, "cancelled");
});

test("caller abort signal cancels an in-flight adapter", async () => {
  const f = fixture();
  const principal = await f.identity.authenticate(claims());
  f.permissions.addGrant({
    id: "caller-abort-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "read", expiresAt: NOW + 5000
  });
  const audit = new AuditLog({ clock: () => NOW });
  const operation = new OperationGateway({
    permissionManager: f.permissions, auditLog: audit,
    adapters: { "sandbox.inspect": async ({ signal }) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }) }
  });
  const bound = new IdentityBoundGateway({ identityManager: f.identity, operationGateway: operation });
  const controller = new AbortController();
  const pending = bound.execute(principal, readRequest(), {}, { signal: controller.signal });
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  const result = await pending;
  assert.equal(result.ok, false);
  assert.equal(result.error, "OPERATION_CANCELLED");
});

test("grant expiry aborts a cooperative in-flight adapter", async () => {
  let now = NOW;
  const identity = new IdentityManager({
    verifyProof: async proof => proof, trustedIssuers: ["nexora.test"], clock: () => now
  });
  const permissions = new PermissionManager({ clock: () => now });
  const audit = new AuditLog({ clock: () => now });
  const operation = new OperationGateway({
    permissionManager: permissions, auditLog: audit,
    adapters: { "sandbox.inspect": async ({ signal }) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }) }
  });
  const principal = await identity.authenticate(claims());
  permissions.addGrant({
    id: "expiry-abort-grant", actorId: "principal:test-user",
    capability: "sandbox.inspect", resource: "sandbox:fixture",
    access: "read", expiresAt: NOW + 40
  });
  const bound = new IdentityBoundGateway({ identityManager: identity, operationGateway: operation });
  const result = await bound.execute(principal, readRequest(), {});
  assert.equal(result.ok, false);
  assert.equal(result.error, "OPERATION_CANCELLED");
  assert.equal(audit.list()[0].outcome, "cancelled");
});
