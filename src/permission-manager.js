const ACCESS_LEVELS = new Set(["read", "write", "execute"]);
const RISK_LEVELS = new Set(["R0", "R1", "R2", "R3", "R4"]);
const PERMISSION_MANAGER_INSTANCES = new WeakSet();

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function sameScope(grant, request) {
  return grant.actorId === request.actorId &&
    grant.capability === request.capability &&
    grant.resource === request.resource &&
    grant.access === request.access;
}

export class PermissionManager {
  #grants = [];
  #approvals = new Map();
  #consumedApprovals = new Set();
  #clock;

  constructor({ clock = () => Date.now() } = {}) {
    this.#clock = clock;
    PERMISSION_MANAGER_INSTANCES.add(this);
  }

  static isInstance(value) {
    return Boolean(value && PERMISSION_MANAGER_INSTANCES.has(value));
  }

  addGrant(grant) {
    if (!grant || !nonEmpty(grant.actorId) || !nonEmpty(grant.capability) ||
        !nonEmpty(grant.resource) || !ACCESS_LEVELS.has(grant.access) ||
        !Number.isFinite(grant.expiresAt) || grant.expiresAt <= this.#clock()) {
      throw new TypeError("Invalid or expired permission grant");
    }

    const normalized = Object.freeze({
      id: grant.id ?? crypto.randomUUID(),
      actorId: grant.actorId,
      capability: grant.capability,
      resource: grant.resource,
      access: grant.access,
      expiresAt: grant.expiresAt
    });

    this.#grants.push(normalized);
    return normalized.id;
  }

  registerApproval(approval) {
    if (!approval || !nonEmpty(approval.id) || !nonEmpty(approval.requestId) ||
        !nonEmpty(approval.actorId) || !nonEmpty(approval.capability) ||
        !nonEmpty(approval.resource) || !ACCESS_LEVELS.has(approval.access) ||
        approval.approved !== true || !Number.isFinite(approval.expiresAt) ||
        approval.expiresAt <= this.#clock()) {
      throw new TypeError("Invalid, unapproved, or expired approval");
    }

    if (this.#approvals.has(approval.id)) {
      throw new Error("Approval ID already exists");
    }

    this.#approvals.set(approval.id, Object.freeze({ ...approval }));
  }

  authorize(request) {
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
      return { allowed: true, code: "AUTHORIZED", grantId: grant.id };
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
      approval.approved === true;

    if (!approvalMatches) {
      return {
        allowed: false,
        code: "APPROVAL_MISMATCH",
        reason: "Approval is expired or does not match this exact operation."
      };
    }

    this.#consumedApprovals.add(approval.id);
    return { allowed: true, code: "AUTHORIZED_WITH_APPROVAL", grantId: grant.id };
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
