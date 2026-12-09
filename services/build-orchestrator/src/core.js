import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const BUILD_POLICY = Object.freeze({
  repository: "josetdossantos/Nextory",
  workflow: "android-apk.yml",
  projects: new Set(["nexora", "ninja-shobu-godot"]),
  refs: new Set([
    "main",
    "feat/ninja-shobu-godot4-foundation",
    "feat/ninja-shobu-0.2-world-combat-story"
  ]),
  targets: new Set(["android-debug"])
});

export class OrchestratorError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "OrchestratorError";
    this.code = code;
    this.status = status;
  }
}

export function validateBuildInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new OrchestratorError("INVALID_REQUEST", "Build request must be an object.");
  }
  const { projectId, target, ref, expectedSha } = input;
  if (!BUILD_POLICY.projects.has(projectId)) {
    throw new OrchestratorError("PROJECT_NOT_ALLOWED", "Project is not allowlisted.", 403);
  }
  if (!BUILD_POLICY.targets.has(target)) {
    throw new OrchestratorError("TARGET_NOT_ALLOWED", "Target is not allowlisted.", 403);
  }
  if (!BUILD_POLICY.refs.has(ref)) {
    throw new OrchestratorError("REF_NOT_ALLOWED", "Git ref is not allowlisted.", 403);
  }
  if (expectedSha !== undefined && !/^[a-f0-9]{40}$/i.test(expectedSha)) {
    throw new OrchestratorError("INVALID_SHA", "expectedSha must be a full 40-character commit SHA.");
  }
  return Object.freeze({ projectId, target, ref, expectedSha: expectedSha?.toLowerCase() ?? null });
}

export function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (!Buffer.isBuffer(rawBody) || typeof signatureHeader !== "string" ||
      !/^sha256=[a-f0-9]{64}$/i.test(signatureHeader) ||
      typeof secret !== "string" || secret.length < 32) return false;
  const expected = Buffer.from("sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex"));
  const supplied = Buffer.from(signatureHeader);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

export function createBuildOrchestrator({
  identityProvider,
  permissionManager,
  operationGateway,
  github,
  audit,
  artifactVerifier,
  webhookSecret,
  now = () => new Date()
}) {
  const requests = new Map();
  const idempotency = new Map();
  const deliveries = new Set();

  for (const [name, dependency] of Object.entries({
    identityProvider, permissionManager, operationGateway, github, audit, artifactVerifier
  })) {
    if (!dependency) throw new Error(`Missing required dependency: ${name}`);
  }

  async function authenticate(credential) {
    const actor = await identityProvider.authenticate(credential);
    if (!actor?.id || actor.active !== true) {
      throw new OrchestratorError("UNAUTHENTICATED", "A valid active identity is required.", 401);
    }
    return actor;
  }

  async function createBuildRequest({ credential, idempotencyKey, input }) {
    const actor = await authenticate(credential);
    if (typeof idempotencyKey !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      throw new OrchestratorError("IDEMPOTENCY_KEY_REQUIRED", "A valid Idempotency-Key header is required.");
    }
    const build = validateBuildInput(input);
    const key = actor.id + ":" + idempotencyKey;
    const fingerprint = JSON.stringify(build);
    const prior = idempotency.get(key);
    if (prior) {
      if (prior.fingerprint !== fingerprint) {
        throw new OrchestratorError("IDEMPOTENCY_CONFLICT", "Idempotency key was already used for a different request.", 409);
      }
      return requests.get(prior.requestId);
    }

    const requestId = randomUUID();
    const request = {
      id: requestId, actorId: actor.id, ...build,
      status: "received", createdAt: now().toISOString(),
      workflowRunId: null, sourceSha: null, artifact: null, failure: null
    };
    requests.set(requestId, request);
    idempotency.set(key, { fingerprint, requestId });

    const decision = await permissionManager.authorize({
      actor, capability: "build:dispatch", resource: BUILD_POLICY.repository,
      scope: { projectId: build.projectId, target: build.target, ref: build.ref },
      purpose: "Create an Android debug build"
    });
    await audit.record({ type: "build.authorization", requestId, actorId: actor.id, decision: decision?.allow === true ? "allow" : "deny" });
    if (decision?.allow !== true) {
      request.status = "denied";
      throw new OrchestratorError("PERMISSION_DENIED", "Permission Manager denied this build request.", 403);
    }

    const dispatch = async () => {
      const result = await github.dispatch({
        repository: BUILD_POLICY.repository,
        workflow: BUILD_POLICY.workflow,
        ref: build.ref,
        inputs: {
          project: build.projectId,
          request_id: requestId,
          source_sha: build.expectedSha ?? ""
        }
      });
      if (!Number.isSafeInteger(result?.workflowRunId) || result.workflowRunId <= 0) {
        throw new OrchestratorError("DISPATCH_UNCONFIRMED", "GitHub did not return a valid workflow run ID.", 502);
      }
      request.workflowRunId = result.workflowRunId;
      request.status = "queued";
      request.updatedAt = now().toISOString();
      await audit.record({ type: "build.dispatched", requestId, actorId: actor.id, workflowRunId: result.workflowRunId });
      return request;
    };

    try {
      await operationGateway.execute({
        actor, capability: "build:dispatch", resource: BUILD_POLICY.repository,
        authorization: decision, requestId, operation: dispatch
      });
    } catch (error) {
      request.status = "failed";
      request.failure = error?.code ?? "DISPATCH_FAILED";
      await audit.record({ type: "build.dispatch_failed", requestId, actorId: actor.id, code: request.failure });
      throw error;
    }
    return request;
  }

  async function getBuildRequest({ credential, requestId }) {
    const actor = await authenticate(credential);
    const request = requests.get(requestId);
    if (!request || request.actorId !== actor.id) {
      throw new OrchestratorError("NOT_FOUND", "Build request not found.", 404);
    }
    if (request.workflowRunId && ["queued", "running"].includes(request.status)) {
      const status = await github.getRunStatus({
        repository: BUILD_POLICY.repository, runId: request.workflowRunId
      });
      if (status?.repository === BUILD_POLICY.repository &&
          status?.headSha && (!request.expectedSha || status.headSha === request.expectedSha)) {
        request.sourceSha = status.headSha.toLowerCase();\n        request.status = status.conclusion === "success" ? "succeeded" :
          status.conclusion ? "failed" : status.status === "in_progress" ? "running" : "queued";
        request.updatedAt = now().toISOString();
      }
    }
    return request;
  }

  async function handleWebhook({ rawBody, signature, deliveryId, event }) {
    if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) {
      throw new OrchestratorError("INVALID_WEBHOOK_SIGNATURE", "Webhook signature is invalid.", 401);
    }
    if (typeof deliveryId !== "string" || deliveryId.length < 1 || deliveryId.length > 200) {
      throw new OrchestratorError("INVALID_DELIVERY", "Webhook delivery ID is required.");
    }
    if (deliveries.has(deliveryId)) return { accepted: true, duplicate: true };
    deliveries.add(deliveryId);
    const payload = JSON.parse(rawBody.toString("utf8"));
    if (event === "workflow_run" && payload?.repository?.full_name === BUILD_POLICY.repository) {
      const runId = payload.workflow_run?.id;
      const sha = payload.workflow_run?.head_sha;
      for (const request of requests.values()) {
        if (request.workflowRunId === runId && (!request.expectedSha || request.expectedSha === sha)) {
          request.status = payload.workflow_run?.conclusion === "success" ? "succeeded" :
            payload.workflow_run?.conclusion ? "failed" :
            payload.workflow_run?.status === "in_progress" ? "running" : "queued";
          request.updatedAt = now().toISOString();
          await audit.record({ type: "build.webhook_update", requestId: request.id, workflowRunId: runId, status: request.status });
        }
      }
    }
    return { accepted: true, duplicate: false };
  }

  async function verifyArtifact({ credential, requestId, manifest, apk }) {
    const actor = await authenticate(credential);
    const request = requests.get(requestId);
    if (!request || request.actorId !== actor.id || request.status !== "succeeded") {
      throw new OrchestratorError("ARTIFACT_NOT_READY", "A successful owned build is required.", 404);
    }
    if (!Buffer.isBuffer(apk) || apk.length === 0 || apk.length > 200 * 1024 * 1024) {
      throw new OrchestratorError("INVALID_ARTIFACT", "APK is empty or exceeds the 200 MiB limit.");
    }
    const digest = sha256(apk);
    if (manifest?.schema !== "nexora.build-manifest.v1" ||
        manifest.requestId !== request.id ||
        manifest.projectId !== request.projectId ||
        manifest.target !== request.target ||
        manifest.workflowRunId !== String(request.workflowRunId) ||
        manifest.sourceSha !== request.sourceSha ||
        manifest.sha256 !== digest) {
      throw new OrchestratorError("PROVENANCE_MISMATCH", "Artifact manifest does not match the authorized build.");
    }
    const verification = await artifactVerifier.verify({ apk, manifest, request });
    if (verification?.valid !== true) {
      throw new OrchestratorError("ARTIFACT_VERIFICATION_FAILED", "APK archive, package identity or signature verification failed.", 422);
    }
    request.status = "ready";
    request.artifact = { sha256: digest, size: apk.length, verifiedAt: now().toISOString() };
    await audit.record({ type: "build.artifact_verified", requestId, actorId: actor.id, sha256: digest, size: apk.length });
    return request.artifact;
  }

  return Object.freeze({ createBuildRequest, getBuildRequest, handleWebhook, verifyArtifact });
}
