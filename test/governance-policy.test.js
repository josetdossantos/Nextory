import test from "node:test";
import assert from "node:assert/strict";
import { createGovernancePolicyRegistry, GovernancePolicyError } from "../services/nexora-approval-center/src/governance-policy.js";

const base = {
  operation: "github.pull_request.create_draft",
  resource: "repo:josetdossantos/Nextory",
  mode: "per_operation",
  expiresAt: 2_000
};

test("policy changes are denied by default", () => {
  const registry = createGovernancePolicyRegistry({ now: () => 1_000 });
  assert.throws(() => registry.setPolicy({ actorId: "owner.user", rule: base, reason: "Enable reviewed flow" }),
    error => error.code === "PERMISSION_DENIED");
});

test("authorized owner can change a policy and every revision is recorded", () => {
  const events = [];
  const registry = createGovernancePolicyRegistry({
    now: () => 1_000,
    authorizeChange: ({ actorId, capability }) => actorId === "owner.user" && capability === "governance.policy.update",
    audit: event => events.push(event)
  });
  const first = registry.setPolicy({ actorId: "owner.user", rule: base, reason: "Require approval for every PR" });
  const second = registry.setPolicy({
    actorId: "owner.user",
    rule: { ...base, mode: "standing_grant", grantedBy: "owner.user", maxExecutions: 2 },
    reason: "Allow two scoped automated draft PRs"
  });
  assert.equal(first.revision, 1);
  assert.equal(second.revision, 2);
  assert.equal(registry.listHistory().length, 2);
  assert.equal(events.length, 2);
});

test("standing grant is scoped, expiring, revision-bound and has a hard execution limit", () => {
  let now = 1_000;
  const registry = createGovernancePolicyRegistry({
    now: () => now,
    authorizeChange: () => true
  });
  registry.setPolicy({
    actorId: "owner.user",
    rule: { ...base, mode: "standing_grant", grantedBy: "owner.user", maxExecutions: 1 },
    reason: "Permit one automation run in this repository"
  });
  const decision = registry.evaluate({ operation: base.operation, resource: base.resource });
  assert.equal(decision.requiresApproval, false);
  registry.consumeStandingGrant({ operation: base.operation, resource: base.resource, expectedRevision: decision.revision });
  assert.equal(registry.evaluate({ operation: base.operation, resource: base.resource }).reason, "STANDING_GRANT_EXHAUSTED");
  assert.throws(() => registry.consumeStandingGrant({
    operation: base.operation, resource: base.resource, expectedRevision: decision.revision
  }), error => error.code === "STANDING_GRANT_NOT_VALID");
  now = 2_001;
  assert.equal(registry.evaluate({ operation: base.operation, resource: base.resource }).allowed, false);
});

test("policy edits require a reason and valid bounded rule", () => {
  const registry = createGovernancePolicyRegistry({ authorizeChange: () => true });
  assert.throws(() => registry.setPolicy({ actorId: "owner.user", rule: base, reason: "no" }),
    error => error.code === "INVALID_CHANGE");
  assert.throws(() => registry.setPolicy({
    actorId: "owner.user",
    rule: { ...base, mode: "standing_grant", grantedBy: "owner.user", maxExecutions: 0 },
    reason: "Try invalid standing grant"
  }), error => error.code === "INVALID_STANDING_GRANT");
});

test("unknown operations cannot be added to policy", () => {
  const registry = createGovernancePolicyRegistry({ authorizeChange: () => true });
  assert.throws(() => registry.setPolicy({
    actorId: "owner.user",
    rule: { ...base, operation: "shell.run" },
    reason: "Do not allow arbitrary execution"
  }), error => error.code === "INVALID_POLICY");
});
