import { createHash, randomUUID } from "node:crypto";

const ACCESS_LEVELS = new Set(["read", "write", "execute"]);
const RISK_LEVELS = new Set(["R0", "R1", "R2", "R3", "R4"]);

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function sameScope(grant, request) {
  return grant.actorId === request.actorId &&
    grant.capability === request.capability &&
    grant.resource === request.resource &&
    grant.access === request.access;
}

/**
 * Produces a deterministic SHA-256 fingerprint for JSON-compatible operation
 * payloads. Approval records bind to this value so changed arguments require
 * a new approval.
 */
export function fingerprintPayload(payload) {
  const canonicalize = value => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.keys(value).sort().map(key => [key, canonicalize(value[key])])
      );
    }
    if (typeof value === "bigint" || typeof value === "function" ||
        typeof value === "symbol" || value === undefined) {
      throw new TypeError("Payload must contain only JSON-compatible values");
    }
    return value;
  };

  const serialized = JSON.stringify(canonicalize(payload));
  return createHash("sha256").update(serialized).digest("hex");
}

export class PermissionManager {
  #grants = [];
  #approvals = new Map();
  #consumedApprovals = new Set();
  #revocationListeners = new Set();
  #clock;

  constructor({ clock = () => Date.now() } = {}) {
    this.#clock = clock;
  }

  addGrant(grant) {
    if (!grant || !nonEmpty(grant.actorId) || !nonEmpty(grant.capability) ||
        !nonEmpty(grant.resource) || !ACCESS_LEVELS.has(grant.access) ||
        !Number.isFinite(grant.expiresAt) || grant.expiresAt <= this.#clock()) {
      throw new TypeError("Invalid or expired permission grant");
    }

    const normalized = Object.freeze({
      id: grant.id ?? randomUUID(),
      actorId: grant.actorId,
      capability: grant.capability,
      resource: grant.resource,
      access: grant.access,
      expiresAt: grant.expiresAt
    });

    this.#grants.push(normalized);
    return normalized.id;
  }

  subscribeRevocations(listener) {
    if (typeof listener !== "function") throw new TypeError("Listener must be a function");
    this.#revocationListeners.add(listener);
    return () => this.#revocationListeners.delete(listener);
  }

  revokeGrant(grantId) {
    if (!nonEmpty(grantId)) return false;
    const revoked = this.#grants.filter(grant => grant.id === grantId);
    if (revoked.length === 0) return false;
    this.#grants = this.#grants.filter(grant => grant.id !== grantId);
    for (const grant of revoked) {
      for (const listener of this.#revocationListeners) {
        try { listener(Object.freeze({ grantId: grant.id, actorId: grant.actorId })); }
        catch { /* revocation must not be rolled back by observers */ }
      }
    }
    return true;
  }

  registerApproval(approval) {
    if (!approval || !nonEmpty(approval.id) || !nonEmpty(approval.requestId) ||
        !nonEmpty(approval.actorId) || !nonEmpty(approval.capability) ||
        !nonEmpty(approval.resource) || !nonEmpty(approval.purpose) ||
        !RISK_LEVELS.has(approval.risk) || !ACCESS_LEVELS.has(approval.access) ||
        !/^[a-f0-9]{64}$/i.test(approval.payloadDigest ?? "") ||
        approval.approved !== true || !Number.isFinite(approval.expiresAt) ||
        approval.expiresAt <= this.#clock()) {
      throw new TypeError("Invalid, unapproved, or expired approval");
    }

    if (this.#approvals.has(approval.id)) {
      throw new Error("Approval ID already exists");
    }

    this.#approvals.set(approval.id, Object.freeze({ ...approval }));
  }

  revokeApproval(approvalId) {
    if (!nonEmpty(approvalId)) return false;
    return this.#approvals.delete(approvalId);
  }

  authorize(request, { payloadDigest } = {}) {
    const invalid = this.#validateRequest(request);
    if (invalid) return { allowed: false, code: "INVALID_REQUEST", reason: invalid };

    const now = this.#clock();
    const grant = this.#grants.find(item =>
      sameScope(item, request) && item.expiresAt > now
    );

    if (!grant) {
      return {
        allowed: false,
        code: "PERMISSION_DENIED",
        reason: "No active grant matches this actor, capability, resource, and access level."
      };
    }

    const approvalRequired = request.risk === "R2" || request.risk === "R3" ||
      request.risk === "R4" || request.access === "write" ||
      request.access === "execute";

    if (!approvalRequired) {
      return { allowed: true, code: "AUTHORIZED", grantId: grant.id, expiresAt: grant.expiresAt, expiresInMs: Math.max(0, grant.expiresAt - now) };
    }

    const approval = request.approvalId
      ? this.#approvals.get(request.approvalId)
      : undefined;

    if (!approval) {
      return {
        allowed: false,
        code: "APPROVAL_REQUIRED",
        reason: "This operation requires explicit, operation-specific approval."
      };
    }

    if (this.#consumedApprovals.has(approval.id)) {
      return {
        allowed: false,
        code: "APPROVAL_REPLAYED",
        reason: "This approval has already been consumed."
      };
    }

    const approvalMatches = approval.expiresAt > now &&
      approval.requestId === request.id &&
      approval.actorId === request.actorId &&
      approval.capability === request.capability &&
      approval.resource === request.resource &&
      approval.access === request.access &&
      approval.purpose === request.purpose &&
      approval.risk === request.risk &&
      approval.payloadDigest === payloadDigest &&
      approval.approved === true;

    if (!approvalMatches) {
      return {
        allowed: false,
        code: "APPROVAL_MISMATCH",
        reason: "Approval is expired or does not match this exact operation and payload."
      };
    }

    this.#consumedApprovals.add(approval.id);
    return { allowed: true, code: "AUTHORIZED_WITH_APPROVAL", grantId: grant.id, expiresAt: grant.expiresAt, expiresInMs: Math.max(0, grant.expiresAt - now) };
  }

  #validateRequest(request) {
    if (!request || !nonEmpty(request.id) || !nonEmpty(request.actorId) ||
        !nonEmpty(request.capability) || !nonEmpty(request.resource) ||
        !nonEmpty(request.purpose)) {
      return "Required request fields are missing.";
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
