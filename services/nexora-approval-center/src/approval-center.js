import { createHash } from "node:crypto";

const OPERATION = "github.pull_request.create_draft";
const STATES = new Set(["pending", "approved", "rejected", "executing", "executed", "expired", "revoked", "failed"]);

export class ApprovalCenterError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "ApprovalCenterError";
    this.code = code;
    this.status = status;
  }
}

const clone = value => structuredClone(value);
const validActor = value => typeof value === "string" && /^[A-Za-z0-9._:@-]{3,128}$/.test(value);
const validRef = value => typeof value === "string" && value.length <= 255 &&
  !value.startsWith("-") && !value.endsWith("/") && !value.includes("..") &&
  /^[A-Za-z0-9._/-]+$/.test(value);
const canonical = value => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
};
const digest = value => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");

function validateDraftRequest(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApprovalCenterError("INVALID_REQUEST", "Draft PR request must be an object.");
  }
  const { requestId, requesterId, repository, baseRef, headRef, headSha, title, body = "" } = input;
  if (typeof requestId !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(requestId) ||
      !validActor(requesterId) ||
      typeof repository !== "string" || !/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(repository) ||
      !validRef(baseRef) || !validRef(headRef) || baseRef === headRef ||
      typeof headSha !== "string" || !/^[a-f0-9]{40}$/i.test(headSha) ||
      typeof title !== "string" || title.trim().length < 5 || title.length > 256 ||
      typeof body !== "string" || body.length > 20_000) {
    throw new ApprovalCenterError("INVALID_REQUEST", "Draft PR request metadata is invalid.");
  }
  return Object.freeze({
    operation: OPERATION, repository, baseRef, headRef, headSha: headSha.toLowerCase(),
    title: title.trim(), body
  });
}

export function createApprovalCenter({ now = () => Date.now(), ttlMs = 15 * 60_000, authorize = () => false } = {}) {
  if (typeof now !== "function" || typeof authorize !== "function" || !Number.isSafeInteger(ttlMs) || ttlMs < 30_000 || ttlMs > 24 * 60 * 60_000) {
    throw new TypeError("Invalid approval center clock, TTL, or authorization policy.");
  }

  const requests = new Map();

  function requireCapability(actorId, action, repository) {
    if (!validActor(actorId)) {
      throw new ApprovalCenterError("INVALID_ACTOR", "A trusted actor identity is required.", 403);
    }
    let allowed = false;
    try {
      allowed = authorize({
        actorId,
        capability: `${OPERATION}:${action}`,
        repository
      }) === true;
    } catch {
      allowed = false;
    }
    if (!allowed) {
      throw new ApprovalCenterError("PERMISSION_DENIED", "The actor is not authorized for this Approval Center capability.", 403);
    }
  }

  function getLiveRequest(requestId) {
    const request = requests.get(requestId);
    if (!request) throw new ApprovalCenterError("REQUEST_NOT_FOUND", "Approval request was not found.", 404);
    if (request.status === "pending" || request.status === "approved") {
      if (request.expiresAt <= now()) {
        request.status = "expired";
        request.updatedAt = now();
      }
    }
    return request;
  }

  function requestDraftPullRequest(input) {
    const payload = validateDraftRequest(input);
    const { requestId, requesterId } = input;
    requireCapability(requesterId, "request", payload.repository);
    if (requests.has(requestId)) throw new ApprovalCenterError("REQUEST_EXISTS", "Approval request ID already exists.", 409);
    const timestamp = now();
    const request = {
      requestId, operation: OPERATION, requesterId, payload, payloadDigest: digest(payload),
      status: "pending", createdAt: timestamp, updatedAt: timestamp, expiresAt: timestamp + ttlMs,
      decision: null, execution: null
    };
    requests.set(requestId, request);
    return publicRequest(request);
  }

  function approve({ requestId, approverId, expectedDigest }) {
    const request = getLiveRequest(requestId);
    requireCapability(approverId, "approve", request.payload.repository);
    if (request.status !== "pending") throw new ApprovalCenterError("INVALID_STATE", "Only a pending request can be approved.", 409);
    if (approverId === request.requesterId) throw new ApprovalCenterError("SELF_APPROVAL", "The requester cannot approve their own Draft PR operation.", 403);
    if (expectedDigest !== request.payloadDigest) throw new ApprovalCenterError("PAYLOAD_MISMATCH", "Approval must match the exact reviewed operation payload.", 409);
    request.status = "approved";
    request.updatedAt = now();
    request.decision = { outcome: "approved", actorId: approverId, at: request.updatedAt, payloadDigest: request.payloadDigest };
    return publicRequest(request);
  }

  function reject({ requestId, actorId, reason = "" }) {
    const request = getLiveRequest(requestId);
    requireCapability(actorId, "approve", request.payload.repository);
    if (request.status !== "pending") throw new ApprovalCenterError("INVALID_STATE", "Only a pending request can be rejected.", 409);
    if (actorId === request.requesterId) {
      throw new ApprovalCenterError("SELF_APPROVAL", "The requester cannot reject their own Draft PR request.", 403);
    }
    if (typeof reason !== "string" || reason.length > 2_000) throw new ApprovalCenterError("INVALID_REASON", "Rejection reason is invalid.");
    request.status = "rejected";
    request.updatedAt = now();
    request.decision = { outcome: "rejected", actorId, at: request.updatedAt, reason };
    return publicRequest(request);
  }

  function revoke({ requestId, actorId, reason = "" }) {
    const request = getLiveRequest(requestId);
    requireCapability(actorId, "revoke", request.payload.repository);
    if (!["pending", "approved"].includes(request.status) ||
        typeof reason !== "string" || reason.length > 2_000) {
      throw new ApprovalCenterError("INVALID_REVOCATION", "This request cannot be revoked with the supplied details.", 409);
    }
    request.status = "revoked";
    request.updatedAt = now();
    request.decision = { outcome: "revoked", actorId, at: request.updatedAt, reason };
    return publicRequest(request);
  }

  // Called only by the authenticated Operation Gateway after rechecking identity and policy.
  function claimApprovedOperation({ requestId, executorId, expectedDigest }) {
    const request = getLiveRequest(requestId);
    requireCapability(executorId, "execute", request.payload.repository);
    if (request.status !== "approved") throw new ApprovalCenterError("NOT_APPROVED", "A current approval is required before execution.", 403);
    if (expectedDigest !== request.payloadDigest) {
      throw new ApprovalCenterError("EXECUTION_CONTEXT_MISMATCH", "The reviewed payload does not match approval.", 403);
    }
    request.status = "executing";
    request.updatedAt = now();
    request.execution = { executorId, claimedAt: request.updatedAt, payloadDigest: request.payloadDigest };
    return Object.freeze({
      requestId: request.requestId,
      operation: request.operation,
      repository: request.payload.repository,
      baseRef: request.payload.baseRef,
      headRef: request.payload.headRef,
      headSha: request.payload.headSha,
      title: request.payload.title,
      body: request.payload.body,
      draft: true,
      approvedBy: request.decision.actorId,
      payloadDigest: request.payloadDigest
    });
  }

  function completeExecution({ requestId, executorId, pullRequestNumber, pullRequestUrl, draft, headSha }) {
    const request = getLiveRequest(requestId);
    requireCapability(executorId, "execute", request.payload.repository);
    if (request.status !== "executing" || request.execution?.executorId !== executorId) {
      throw new ApprovalCenterError("EXECUTION_NOT_OWNED", "Executor does not own this approved operation.", 409);
    }
    if (!Number.isSafeInteger(pullRequestNumber) || pullRequestNumber < 1 ||
        typeof pullRequestUrl !== "string" || !/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/\d+$/.test(pullRequestUrl) ||
        draft !== true || headSha !== request.payload.headSha) {
      request.status = "failed";
      request.updatedAt = now();
      request.execution = { ...request.execution, outcome: "failed", errorCode: "GITHUB_RESULT_MISMATCH", completedAt: request.updatedAt };
      throw new ApprovalCenterError("GITHUB_RESULT_MISMATCH", "GitHub result did not match the approved Draft PR operation.", 502);
    }
    request.status = "executed";
    request.updatedAt = now();
    request.execution = { ...request.execution, outcome: "succeeded", completedAt: request.updatedAt,
      pullRequestNumber, pullRequestUrl, draft: true, headSha };
    return publicRequest(request);
  }

  function failExecution({ requestId, executorId, errorCode }) {
    const request = getLiveRequest(requestId);
    requireCapability(executorId, "execute", request.payload.repository);
    if (request.status !== "executing" || request.execution?.executorId !== executorId) {
      throw new ApprovalCenterError("EXECUTION_NOT_OWNED", "Executor does not own this operation.", 409);
    }
    request.status = "failed";
    request.updatedAt = now();
    request.execution = { ...request.execution, outcome: "failed", completedAt: request.updatedAt,
      errorCode: typeof errorCode === "string" ? errorCode.slice(0, 100) : "GITHUB_OPERATION_FAILED" };
    return publicRequest(request);
  }

  function publicRequest(request) {
    return clone({
      requestId: request.requestId, operation: request.operation, requesterId: request.requesterId,
      payload: request.payload, payloadDigest: request.payloadDigest, status: request.status,
      createdAt: request.createdAt, updatedAt: request.updatedAt, expiresAt: request.expiresAt,
      decision: request.decision, execution: request.execution
    });
  }

  function getRequest({ requestId }) {
    return publicRequest(getLiveRequest(requestId));
  }

  function listRequests() {
    for (const request of requests.values()) getLiveRequest(request.requestId);
    return [...requests.values()].map(publicRequest);
  }

  return Object.freeze({ requestDraftPullRequest, approve, reject, revoke, claimApprovedOperation,
    completeExecution, failExecution, getRequest, listRequests });
}

export const DRAFT_PULL_REQUEST_OPERATION = OPERATION;
export const APPROVAL_STATES = Object.freeze([...STATES]);
