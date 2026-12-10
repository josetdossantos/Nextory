import test from "node:test";
import assert from "node:assert/strict";
import { PermissionManager, hashPermissionRequest } from "../src/permission-manager.js";

const baseRequest = overrides => ({
  id: "req-1",
  actorId: "user-1",
  capability: "project.inspect",
  resource: "repo:demo",
  access: "read",
  purpose: "Inspect a user-selected demo repository",
  risk: "R1",
  ...overrides
});

const grantFor = (request, expiresAt = 10_000) => ({
  id: "grant-1",
  actorId: request.actorId,
  projectId: request.projectId,
  capability: request.capability,
  resource: request.resource,
  access: request.access,
  expiresAt
});

const testApprovalVerifier = (approval, request) =>
  approval.testVerified === true &&
  approval.requestHash === hashPermissionRequest(request);

function managerWithTestApprovalVerifier(clock = () => 100) {
  return new PermissionManager({ clock, approvalVerifier: testApprovalVerifier, riskClassifier: request => request.risk });
}

test("defaults to high risk when no trusted risk classifier is configured", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest();
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(request).code, "APPROVAL_REQUIRED");
});

test("denies by default when no grant exists", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  assert.equal(manager.authorize(baseRequest()).code, "PERMISSION_DENIED");
});

test("allows a matching, unexpired read-only grant", () => {
  const manager = new PermissionManager({ clock: () => 100, riskClassifier: request => request.risk });
  const request = baseRequest();
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(request).allowed, true);
});

test("denies a resource scope mismatch", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest();
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(baseRequest({ resource: "repo:other" })).allowed, false);
});

test("denies a grant after it expires", () => {
  let now = 100;
  const manager = new PermissionManager({ clock: () => now });
  const request = baseRequest();
  manager.addGrant(grantFor(request, 150));
  now = 151;
  assert.equal(manager.authorize(request).code, "PERMISSION_DENIED");
});

test("revoked grants stop authorizing immediately", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest();
  manager.addGrant(grantFor(request));
  assert.equal(manager.revokeGrant("grant-1"), true);
  assert.equal(manager.authorize(request).code, "PERMISSION_DENIED");
});

test("requires explicit approval for write operations", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-1", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(request).code, "APPROVAL_REQUIRED");
});

test("does not trust an approval unless an explicit verifier accepts it", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-unverified", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  manager.registerApproval({
    id: "approval-unverified",
    requestId: request.id,
    requestHash: hashPermissionRequest(request),
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    approved: true,
    expiresAt: 500
  });
  request.approvalId = "approval-unverified";
  assert.equal(manager.authorize(request).code, "APPROVAL_UNVERIFIED");
});

test("consumes a verified matching approval exactly once", () => {
  const manager = managerWithTestApprovalVerifier();
  const request = baseRequest({ id: "write-2", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  manager.registerApproval({
    id: "approval-1",
    requestId: request.id,
    requestHash: hashPermissionRequest(request),
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    approved: true,
    testVerified: true,
    expiresAt: 500
  });

  request.approvalId = "approval-1";
  const decision = manager.authorize(request);
  assert.equal(decision.allowed, true);
  assert.equal(manager.consumeApproval(request, decision).consumed, true);
  assert.equal(manager.authorize(request).code, "APPROVAL_REPLAYED");
});

test("rejects approval for a different request digest", () => {
  const manager = managerWithTestApprovalVerifier();
  const request = baseRequest({ id: "write-3", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  manager.registerApproval({
    id: "approval-2",
    requestId: request.id,
    requestHash: "0".repeat(64),
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    approved: true,
    testVerified: true,
    expiresAt: 500
  });
  request.approvalId = "approval-2";
  assert.equal(manager.authorize(request).code, "APPROVAL_UNVERIFIED");
});

test("rejects a client-supplied request hash that differs from canonical fields", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ requestHash: "tampered" });
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(request).code, "REQUEST_HASH_MISMATCH");
});


test("does not let an unbound grant authorize a named project", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ projectId: "project-alpha" });
  manager.addGrant(grantFor(baseRequest()));
  assert.equal(manager.authorize(request).code, "PERMISSION_DENIED");
});

test("does not allow a grant for one project to authorize another", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ projectId: "project-beta" });
  manager.addGrant(grantFor({ ...request, projectId: "project-alpha" }));
  assert.equal(manager.authorize(request).code, "PERMISSION_DENIED");
});

test("rejects malformed requests", () => {
  const manager = new PermissionManager();
  assert.equal(manager.authorize({}).code, "INVALID_REQUEST");
});
