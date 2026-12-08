import test from "node:test";
import assert from "node:assert/strict";
import { PermissionManager } from "../src/permission-manager.js";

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

test("requires explicit approval for write operations", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-1", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  assert.equal(manager.authorize(request).code, "APPROVAL_REQUIRED");
});

test("consumes matching approval exactly once", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-2", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  manager.registerApproval({
    id: "approval-1",
    requestId: request.id,
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    approved: true,
    expiresAt: 500
  });

  request.approvalId = "approval-1";
  assert.equal(manager.authorize(request).allowed, true);
  assert.equal(manager.authorize(request).code, "APPROVAL_REPLAYED");
});

test("rejects approval for a different request", () => {
  const manager = new PermissionManager({ clock: () => 100 });
  const request = baseRequest({ id: "write-3", access: "write", risk: "R2" });
  manager.addGrant(grantFor(request));
  manager.registerApproval({
    id: "approval-2",
    requestId: "some-other-request",
    actorId: request.actorId,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    approved: true,
    expiresAt: 500
  });
  request.approvalId = "approval-2";
  assert.equal(manager.authorize(request).code, "APPROVAL_MISMATCH");
});

test("rejects malformed requests", () => {
  const manager = new PermissionManager();
  assert.equal(manager.authorize({}).code, "INVALID_REQUEST");
});
