import test from "node:test";
import assert from "node:assert/strict";
import {
  IdentityAuthenticationError,
  IdentityManager
} from "../src/identity-manager.js";

const claims = overrides => ({
  principalId: "principal:opaque-001",
  principalType: "human",
  issuer: "nexora.test",
  authMethod: "test-authenticator",
  assurance: "AAL2",
  authenticatedAt: 900,
  ...overrides
});

function manager(overrides = {}) {
  return new IdentityManager({
    verifyProof: async proof => proof,
    trustedIssuers: ["nexora.test"],
    clock: () => 1_000,
    ...overrides
  });
}

test("issues an immutable principal only from verified claims", async () => {
  const identity = manager();
  const principal = await identity.authenticate(claims());

  assert.equal(identity.isTrustedPrincipal(principal), true);
  assert.equal(identity.getPrincipalContext(principal).actorId, "principal:opaque-001");
  assert.equal(Object.isFrozen(principal), true);
  assert.throws(() => { principal.principalId = "attacker"; }, TypeError);
});

test("rejects a forged or cloned principal object", () => {
  const identity = manager();
  assert.throws(
    () => identity.getPrincipalContext(claims()),
    error => error instanceof IdentityAuthenticationError &&
      error.code === "UNTRUSTED_PRINCIPAL"
  );
});

test("rejects claims from an untrusted issuer", async () => {
  const identity = manager();
  await assert.rejects(
    identity.authenticate(claims({ issuer: "untrusted.example" })),
    error => error.code === "UNTRUSTED_ISSUER"
  );
});

test("rejects stale authentication claims", async () => {
  const identity = manager();
  await assert.rejects(
    identity.authenticate(claims({ authenticatedAt: -300_001 })),
    error => error.code === "STALE_AUTHENTICATION"
  );
});

test("rejects future-dated authentication claims", async () => {
  const identity = manager();
  await assert.rejects(
    identity.authenticate(claims({ authenticatedAt: 1_001 })),
    error => error.code === "STALE_AUTHENTICATION"
  );
});

test("does not expose verifier failure details or proof material", async () => {
  const identity = manager({
    verifyProof: async () => { throw new Error("sensitive verifier detail"); }
  });
  await assert.rejects(
    identity.authenticate({ password: "must-not-leak" }),
    error => error.code === "AUTHENTICATION_FAILED" &&
      !error.message.includes("sensitive verifier detail") &&
      !error.message.includes("must-not-leak")
  );
});

test("rejects malformed claims", async () => {
  const identity = manager();
  await assert.rejects(
    identity.authenticate({ principalId: "only-an-id" }),
    error => error.code === "INVALID_IDENTITY_CLAIMS"
  );
});

test("requires an explicit trusted verifier and issuer allowlist", () => {
  assert.throws(() => new IdentityManager(), TypeError);
  assert.throws(() => new IdentityManager({
    verifyProof: async value => value,
    trustedIssuers: []
  }), TypeError);
});
