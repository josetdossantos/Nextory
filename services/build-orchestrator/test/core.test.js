import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  createBuildOrchestrator, validateBuildInput, verifyWebhookSignature, sha256
} from "../src/core.js";

const secret = "test-webhook-secret-that-is-at-least-32-bytes";
function fixture({ allow = true } = {}) {
  const calls = { dispatch: 0, audit: [], status: 0, verify: 0 };
  const service = createBuildOrchestrator({
    identityProvider: { async authenticate(token) { return token === "valid" ? { id: "user-1", active: true } : null; } },
    permissionManager: { async authorize() { return { allow }; } },
    operationGateway: { async execute({ operation }) { return operation(); } },
    github: {
      async dispatch(args) { calls.dispatch++; calls.dispatchArgs = args; return { workflowRunId: 321 }; },
      async getRunStatus() { calls.status++; return { repository: "josetdossantos/Nextory", status: "completed", conclusion: "success", headSha: "a".repeat(40) }; }
    },
    audit: { async record(event) { calls.audit.push(event); } },
    artifactVerifier: { async verify() { calls.verify++; return { valid: true }; } },
    webhookSecret: secret
  });
  return { service, calls };
}
const input = { projectId: "nexora", target: "android-debug", ref: "main", expectedSha: "a".repeat(40) };

test("validates allowlisted project, target, ref and full SHA", () => {
  assert.equal(validateBuildInput(input).projectId, "nexora");
  assert.throws(() => validateBuildInput({ ...input, ref: "attacker-branch" }), /allowlisted/);
  assert.throws(() => validateBuildInput({ ...input, expectedSha: "deadbeef" }), /40-character/);
});

test("rejects missing or inactive identity before dispatch", async () => {
  const { service, calls } = fixture();
  await assert.rejects(service.createBuildRequest({ credential: "invalid", idempotencyKey: "key-000001", input }), /identity/);
  assert.equal(calls.dispatch, 0);
});

test("Permission Manager denial never reaches GitHub adapter", async () => {
  const { service, calls } = fixture({ allow: false });
  await assert.rejects(service.createBuildRequest({ credential: "valid", idempotencyKey: "key-000002", input }), /denied/);
  assert.equal(calls.dispatch, 0);
});

test("dispatch is scoped and idempotent; conflicting replay is rejected", async () => {
  const { service, calls } = fixture();
  const args = { credential: "valid", idempotencyKey: "key-000003", input };
  const first = await service.createBuildRequest(args);
  const replay = await service.createBuildRequest(args);
  assert.equal(first.id, replay.id);
  assert.equal(calls.dispatch, 1);
  assert.equal(calls.dispatchArgs.repository, "josetdossantos/Nextory");
  assert.equal(calls.dispatchArgs.workflow, "android-apk.yml");
  await assert.rejects(service.createBuildRequest({ ...args, input: { ...input, projectId: "ninja-shobu-godot" } }), /different request/);
});

test("webhook HMAC rejects tampering and accepts a valid signature", async () => {
  const rawBody = Buffer.from(JSON.stringify({ action: "completed" }));
  const signature = "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  assert.equal(verifyWebhookSignature(rawBody, signature, secret), true);
  assert.equal(verifyWebhookSignature(Buffer.from("tampered"), signature, secret), false);
  assert.equal(verifyWebhookSignature(rawBody, signature, "short"), false);
});

test("webhook delivery IDs are deduplicated", async () => {
  const { service } = fixture();
  const rawBody = Buffer.from(JSON.stringify({ repository: { full_name: "other/repo" } }));
  const signature = "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  assert.deepEqual(await service.handleWebhook({ rawBody, signature, deliveryId: "delivery-1", event: "workflow_run" }), { accepted: true, duplicate: false });
  assert.deepEqual(await service.handleWebhook({ rawBody, signature, deliveryId: "delivery-1", event: "workflow_run" }), { accepted: true, duplicate: true });
});

test("status recovery reads real adapter status only for the owning actor", async () => {
  const { service, calls } = fixture();
  const request = await service.createBuildRequest({ credential: "valid", idempotencyKey: "key-000004", input });
  const recovered = await service.getBuildRequest({ credential: "valid", requestId: request.id });
  assert.equal(recovered.status, "succeeded");
  assert.equal(calls.status, 1);
  await assert.rejects(service.getBuildRequest({ credential: "other-user", requestId: request.id }), /identity/);
});

test("artifact delivery requires successful owned build and matching manifest/hash", async () => {
  const { service, calls } = fixture();
  const request = await service.createBuildRequest({ credential: "valid", idempotencyKey: "key-000005", input });
  await assert.rejects(service.verifyArtifact({ credential: "valid", requestId: request.id, manifest: {}, apk: Buffer.from("apk") }), /successful owned build/);
  await service.getBuildRequest({ credential: "valid", requestId: request.id });
  const apk = Buffer.from("test-apk-binary");
  const manifest = {
    schema: "nexora.build-manifest.v1", requestId: request.id,
    projectId: "nexora", target: "android-debug", workflowRunId: "321",
    sourceSha: "a".repeat(40), sha256: sha256(apk)
  };
  const result = await service.verifyArtifact({ credential: "valid", requestId: request.id, manifest, apk });
  assert.equal(result.sha256, sha256(apk));
  assert.equal(calls.verify, 1);
});
