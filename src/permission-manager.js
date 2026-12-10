import { createHash, randomUUID } from "node:crypto";

const ACCESS_LEVELS = new Set(["read", "write", "execute"]);
const RISK_LEVELS = new Set(["R0", "R1", "R2", "R3", "R4"]);
const APPROVAL_RISKS = new Set(["R2", "R3", "R4"]);

function nonEmpty(value, max = 512) {
  return typeof value === "string" && value.trim().length > 0 &&
    value.length <= max && value === value.trim();
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map(key => [key, stableValue(value[key])])
    );
  }
  return value;
}

/** Hashes the security-relevant request fields; approvalId/requestHash are excluded. */
export function hashPermissionRequest(request) {
  if (!request || typeof request !== "object") {
    throw new TypeError("A permission request is required");
  }
  const canonical = {
    id: request.id,
    actorId: request.actorId,
    sessionId: request.sessionId ?? null,
    projectId: request.projectId ?? null,
    capability: request.capability,
    resource: request.resource,
    access: request.access,
    purpose: request.purpose,
    risk: request.risk,
    policyVersion: request.policyVersion ?? null
  };
  return createHash("sha256")
    .update(JSON.stringify(stableValue(canonical)))
    .digest("hex");
}

function sameScope(grant, request) {
  return grant.actorId === request.actorId &&
    grant.capability === request.capability &&
    grant.resource === request.resource &&
    grant.access === request.access &&
    grant.projectId === request.projectId;
}

function needsApproval(request) {
  return APPROVAL_RISKS.has(request.risk) ||
    request.access === "write" || request.access === "execute";
}

export class PermissionManager {
  #grants = new Map();
  #approvals = new Map();
  #consumedApprovals = new Set();
  #revokedGrants = new Set();
  #clock;
  #approvalVerifier;
  #riskClassifier;

  constructor({
    clock = () => Date.now(),
    approvalVerifier = () => false,
    // Until a trusted classifier is configured, classify every request as high risk.
    riskClassifier = () => "R4"
  } = {}) {
    if (typeof clock !== "function" ||
        typeof approvalVerifier !== "function" ||
        typeof riskClassifier !== "function") {
      throw new TypeError("Clock, approval verifier, and risk classifier must be functions");
    }
    this.#clock = clock;
    this.#approvalVerifier = approvalVerifier;
    this.#riskClassifier = riskClassifier;
  }

  addGrant(grant) {
    if (!grant || !nonEmpty(grant.actorId) || !nonEmpty(grant.capability) ||
        !nonEmpty(grant.resource) || !ACCESS_LEVELS.has(grant.access) ||
        (grant.projectId !== undefined && !nonEmpty(grant.projectId)) ||
        !Number.isFinite(grant.expiresAt) || grant.expiresAt <= this.#clock()) {
      throw new TypeError("Invalid or expired permission grant");
    }

    const id = grant.id ?? randomUUID();
    if (!nonEmpty(id) || this.#grants.has(id)) {
      throw new TypeError("Grant ID must be unique and non-empty");
    }

    this.#grants.set(id, Object.freeze({
      id,
      actorId: grant.actorId,
      projectId: grant.projectId,
      capability: grant.capability,
      resource: grant.resource,
      access: grant.access,
      expiresAt: grant.expiresAt
    }));
    return id;
  }

  revokeGrant(grantId) {
    if (!this.#grants.has(grantId)) return false;
    this.#revokedGrants.add(grantId);
    return true;
  }

  registerApproval(approval) {
    if (!approval || !nonEmpty(approval.id) || !nonEmpty(approval.requestId) ||
        !nonEmpty(approval.requestHash) || !nonEmpty(approval.actorId) ||
        !nonEmpty(approval.capability) || !nonEmpty(approval.resource) ||
        !ACCESS_LEVELS.has(approval.access) || approval.approved !== true ||
        !Number.isFinite(approval.expiresAt) || approval.expiresAt <= this.#clock()) {
      throw new TypeError("Invalid, unapproved, or expired approval");
    }

    if (this.#approvals.has(approval.id)) {
      throw new Error("Approval ID already exists");
    }

    this.#approvals.set(approval.id, Object.freeze({ ...approval }));
  }

  authorize(request) {
    const invalid = this.#validateRequest(request);
    if (invalid) return this.#deny("INVALID_REQUEST", invalid);

    let effectiveRequest;
    try {
      const classifiedRisk = this.#riskClassifier(Object.freeze({ ...request }));
      if (!RISK_LEVELS.has(classifiedRisk)) {
        return this.#deny("POLICY_UNAVAILABLE", "The server risk classifier returned no valid risk tier.");
      }
      effectiveRequest = { ...request, risk: classifiedRisk };
    } catch {
      return this.#deny("POLICY_UNAVAILABLE", "The server risk classifier is unavailable.");
    }

    const now = this.#clock();
    const grant = [...this.#grants.values()].find(item =>
      !this.#revokedGrants.has(item.id) &&
      sameScope(item, effectiveRequest) &&
      item.expiresAt > now
    );

    if (!grant) {
      return this.#deny(
        "PERMISSION_DENIED",
        "No active grant matches this actor, project, capability, resource, and access level."
      );
    }

    const requestHash = hashPermissionRequest(effectiveRequest);
    if (request.requestHash && request.requestHash !== requestHash) {
      return this.#deny("REQUEST_HASH_MISMATCH", "The request digest does not match its canonical fields.");
    }

    if (!needsApproval(effectiveRequest)) {
      return {
        allowed: true,
        code: "AUTHORIZED",
        grantId: grant.id,
        requestId: request.id,
        requestHash,
        approvalRequired: false
      };
    }

    const approval = request.approvalId
      ? this.#approvals.get(request.approvalId)
      : undefined;

    if (!approval) {
      return this.#deny(
        "APPROVAL_REQUIRED",
        "This operation requires a verified, operation-specific approval.",
        { approvalRequired: true, requestHash }
      );
    }

    if (this.#consumedApprovals.has(approval.id)) {
      return this.#deny("APPROVAL_REPLAYED", "This approval has already been consumed.");
    }

    const approvalMatches = approval.expiresAt > now &&
      approval.requestId === request.id &&
      approval.requestHash === requestHash &&
      approval.actorId === effectiveRequest.actorId &&
      approval.projectId === (effectiveRequest.projectId ?? undefined) &&
      approval.capability === effectiveRequest.capability &&
      approval.resource === effectiveRequest.resource &&
      approval.access === effectiveRequest.access &&
      approval.approved === true;

    let verified = false;
    if (approvalMatches) {
      try {
        verified = this.#approvalVerifier(approval, Object.freeze(effectiveRequest)) === true;
      } catch {
        verified = false;
      }
    }

    if (!approvalMatches || !verified) {
      return this.#deny(
        "APPROVAL_UNVERIFIED",
        "Approval is expired, mismatched, or was not verified by a trusted verifier."
      );
    }

    return {
      allowed: true,
      code: "AUTHORIZED_WITH_APPROVAL",
      grantId: grant.id,
      approvalId: approval.id,
      requestId: request.id,
      requestHash,
      approvalRequired: true
    };
  }

  /** Atomically consumes an approval after the Gateway has recorded execution intent. */
  consumeApproval(request, decision) {
    let effectiveRequest;
    try {
      const classifiedRisk = this.#riskClassifier(Object.freeze({ ...request }));
      if (!RISK_LEVELS.has(classifiedRisk)) {
        return { consumed: false, code: "POLICY_UNAVAILABLE" };
      }
      effectiveRequest = { ...request, risk: classifiedRisk };
    } catch {
      return { consumed: false, code: "POLICY_UNAVAILABLE" };
    }

    if (!decision?.allowed || decision.approvalRequired !== true ||
        decision.requestId !== request?.id ||
        decision.requestHash !== hashPermissionRequest(effectiveRequest)) {
      return { consumed: false, code: "APPROVAL_CONTEXT_MISMATCH" };
    }

    const current = this.authorize(request);
    if (!current.allowed || current.grantId !== decision.grantId ||
        current.approvalId !== decision.approvalId) {
      return { consumed: false, code: current.code };
    }

    if (this.#consumedApprovals.has(current.approvalId)) {
      return { consumed: false, code: "APPROVAL_REPLAYED" };
    }

    this.#consumedApprovals.add(current.approvalId);
    return { consumed: true, code: "APPROVAL_CONSUMED" };
  }

  #deny(code, reason, extra = {}) {
    return { allowed: false, code, reason, ...extra };
  }

  #validateRequest(request) {
    if (!request || !nonEmpty(request.id, 128) ||
        !nonEmpty(request.actorId, 256) ||
        !nonEmpty(request.capability, 256) ||
        !nonEmpty(request.resource, 2048) ||
        !nonEmpty(request.purpose, 1024)) {
      return "Required request fields are missing or invalid.";
    }
    if (request.projectId !== undefined && !nonEmpty(request.projectId, 256)) {
      return "Project identifier is invalid.";
    }
    if (request.sessionId !== undefined && !nonEmpty(request.sessionId, 256)) {
      return "Session identifier is invalid.";
    }
    if (!ACCESS_LEVELS.has(request.access)) return "Unsupported access level.";
    if (!RISK_LEVELS.has(request.risk)) return "Unsupported risk classification.";
    return null;
  }
}

export const PermissionVocabulary = Object.freeze({
  access: Object.freeze([...ACCESS_LEVELS]),
  risk: Object.freeze([...RISK_LEVELS])
});
