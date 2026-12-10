import test from "node:test";
import assert from "node:assert/strict";
import { fingerprintPayload, PermissionManager } from "../src/permission-manager.js";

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
  capability: request.capability,
  resource: request.resource,
  access: request.access,
  expiresAt
});

const approvalFor = (request, payload = { file: "README.md" }, overrides = {}) => ({
  id: "approval-1",
  requestId: request.id,
  actorId: request.actorId,
  capability: request.capability,
  resource: request.resource,
  access: request.access,
  purpose: request.purpose,
  risk: request.risk,
  payloadDigest: fingerprintPayload(payload),
  approved: true,
  expiresAt: 500,
  ...overrides
});

test("denies by default when no grant exists", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  assert.equal(manager.authorize(baseRequest()).code, "PERMISSION_DENIED");
});

test("allows a matching, unexpired read-only grant", () => {
  const manager = new PermissionManager({ clock: () => 100 });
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

test("revokes a grant immediately", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest();
  const grantId = manager.addGrant(grantFor(request));
  assert.equal(manager.revokeGrant(grantId), true);
  assert.equal(manager.authorize(request).code, "PERMISSION_DENIED");
  assert.equal(manager.revokeGrant(grantId), false);
});

test("requires explicit approval for write operations", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-1", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(request).code, "APPROVAL_REQUIRED");
});

test("consumes exact payload approval exactly once", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-2", access: "write", risk: "R2" });
  const payload = { file: "README.md", content: "approved" };
  manager.addGrant(grantFor(request));
  manager.registerApproval(approvalFor(request, payload));

  request.approvalId = "approval-1";
  const digest = fingerprintPayload(payload);
  assert.equal(manager.authorize(request, { payloadDigest: digest }).allowed, true);
  assert.equal(manager.authorize(request, { payloadDigest: digest }).code, "APPROVAL_REPLAYED");
});

test("rejects approval when payload changes after consent", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-payload", access: "write", risk: "R2" });
  const approvedPayload = { path: "docs/SECURITY.md", content: "safe" };
  manager.addGrant(grantFor(request));
  manager.registerApproval(approvalFor(request, approvedPayload));
  request.approvalId = "approval-1";

  assert.equal(
    manager.authorize(request, { payloadDigest: fingerprintPayload({ ...approvedPayload, content: "changed" }) }).code,
    "APPROVAL_MISMATCH"
  );
});

test("rejects approval when purpose or risk changes", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-context", access: "write", risk: "R2" });
  const payload = { operation: "edit" };
  manager.addGrant(grantFor(request));
  manager.registerApproval(approvalFor(request, payload));
  request.approvalId = "approval-1";

  assert.equal(
    manager.authorize({ ...request, purpose: "Different purpose" }, { payloadDigest: fingerprintPayload(payload) }).code,
    "APPROVAL_MISMATCH"
  );
});

test("revokes a pending approval", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-revoke", access: "write", risk: "R2" });
  const payload = { operation: "delete" };
  manager.addGrant(grantFor(request));
  manager.registerApproval(approvalFor(request, payload));
  assert.equal(manager.revokeApproval("approval-1"), true);
  request.approvalId = "approval-1";
  assert.equal(manager.authorize(request, { payloadDigest: fingerprintPayload(payload) }).code, "APPROVAL_REQUIRED");
});

test("rejects malformed requests", () => {
  const manager = new PermissionManager();
  assert.equal(manager.authorize({}).code, "INVALID_REQUEST");
});

test("fingerprints JSON objects independent of property insertion order", () => {
  assert.equal(fingerprintPayload({ b: 2, a: 1 }), fingerprintPayload({ a: 1, b: 2 }));
});
