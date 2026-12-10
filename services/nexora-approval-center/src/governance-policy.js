const MODES = new Set(["blocked", "per_operation", "standing_grant"]);
const OPERATIONS = new Set([
  "github.pull_request.create_draft",
  "github.pull_request.ready",
  "github.pull_request.merge",
  "github.release.create",
  "app.distribution.internal",
  "app.publish.production"
]);

export class GovernancePolicyError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "GovernancePolicyError";
    this.code = code;
    this.status = status;
  }
}

const clone = value => structuredClone(value);

function validateRule(rule) {
  if (!rule || typeof rule !== "object" || Array.isArray(rule) ||
      !OPERATIONS.has(rule.operation) || !MODES.has(rule.mode) ||
      typeof rule.resource !== "string" || !/^[A-Za-z0-9_.:/-]{3,255}$/.test(rule.resource) ||
      !Number.isSafeInteger(rule.expiresAt) || rule.expiresAt <= 0) {
    throw new GovernancePolicyError("INVALID_POLICY", "Policy rule fields are invalid.");
  }
  if (rule.mode === "standing_grant" &&
      (typeof rule.grantedBy !== "string" || rule.grantedBy.length < 3 ||
       !Number.isSafeInteger(rule.maxExecutions) || rule.maxExecutions < 1 ||
       rule.maxExecutions > 10_000)) {
    throw new GovernancePolicyError("INVALID_STANDING_GRANT", "Standing grants require a named human grantor and bounded execution count.");
  }
  return Object.freeze({
    operation: rule.operation,
    mode: rule.mode,
    resource: rule.resource,
    expiresAt: rule.expiresAt,
    ...(rule.mode === "standing_grant" ? {
      grantedBy: rule.grantedBy,
      maxExecutions: rule.maxExecutions
    } : {})
  });
}

/**
 * In-memory policy registry prototype. Production must persist revisions and
 * audit events transactionally and obtain actor identity from a trusted IdP.
 */
export function createGovernancePolicyRegistry({
  now = () => Date.now(),
  authorizeChange = () => false,
  audit = () => {}
} = {}) {
  if (typeof now !== "function" || typeof authorizeChange !== "function" || typeof audit !== "function") {
    throw new TypeError("Invalid governance registry dependencies.");
  }
  const policies = new Map();
  const history = [];
  const executions = new Map();

  function setPolicy({ actorId, rule, reason }) {
    if (typeof actorId !== "string" || actorId.length < 3 ||
        typeof reason !== "string" || reason.trim().length < 8) {
      throw new GovernancePolicyError("INVALID_CHANGE", "A trusted actor and a meaningful change reason are required.");
    }
    const normalized = validateRule(rule);
    if (normalized.expiresAt <= now()) {
      throw new GovernancePolicyError("POLICY_EXPIRED", "Policy expiration must be in the future.");
    }
    let allowed = false;
    try {
      allowed = authorizeChange({
        actorId,
        capability: "governance.policy.update",
        resource: normalized.resource,
        operation: normalized.operation
      }) === true;
    } catch {
      allowed = false;
    }
    if (!allowed) {
      throw new GovernancePolicyError("PERMISSION_DENIED", "Policy changes require a separately authorized governance administrator.", 403);
    }

    const key = normalized.operation + "|" + normalized.resource;
    const previous = policies.get(key);
    const revision = (previous?.revision ?? 0) + 1;
    const entry = Object.freeze({
      ...normalized,
      revision,
      changedBy: actorId,
      reason: reason.trim(),
      changedAt: now()
    });
    policies.set(key, entry);
    history.push(entry);
    audit({
      event: "governance.policy.changed",
      actorId,
      operation: entry.operation,
      resource: entry.resource,
      mode: entry.mode,
      revision,
      reason: entry.reason
    });
    return clone(entry);
  }

  function evaluate({ operation, resource }) {
    const entry = policies.get(operation + "|" + resource);
    if (!entry || entry.expiresAt <= now() || entry.mode === "blocked") {
      return { allowed: false, mode: entry?.mode ?? "blocked", reason: "NO_ACTIVE_POLICY" };
    }
    if (entry.mode === "per_operation") {
      return { allowed: true, mode: "per_operation", requiresApproval: true, revision: entry.revision };
    }
    const used = executions.get(operation + "|" + resource) ?? 0;
    if (used >= entry.maxExecutions) {
      return { allowed: false, mode: "standing_grant", reason: "STANDING_GRANT_EXHAUSTED" };
    }
    return {
      allowed: true,
      mode: "standing_grant",
      requiresApproval: false,
      revision: entry.revision,
      grantedBy: entry.grantedBy,
      remainingExecutions: entry.maxExecutions - used
    };
  }

  function consumeStandingGrant({ operation, resource, expectedRevision }) {
    const decision = evaluate({ operation, resource });
    if (!decision.allowed || decision.mode !== "standing_grant" || decision.revision !== expectedRevision) {
      throw new GovernancePolicyError("STANDING_GRANT_NOT_VALID", "No matching active standing grant is available.", 403);
    }
    const key = operation + "|" + resource;
    const used = executions.get(key) ?? 0;
    executions.set(key, used + 1);
    audit({
      event: "governance.standing_grant.consumed",
      operation,
      resource,
      revision: expectedRevision,
      executionNumber: used + 1
    });
    return { ...decision, remainingExecutions: decision.remainingExecutions - 1 };
  }

  function getPolicy({ operation, resource }) {
    const entry = policies.get(operation + "|" + resource);
    return entry ? clone(entry) : null;
  }

  function listHistory() {
    return history.map(clone);
  }

  return Object.freeze({ setPolicy, evaluate, consumeStandingGrant, getPolicy, listHistory });
}

export const GOVERNANCE_POLICY_MODES = Object.freeze([...MODES]);
export const GOVERNANCE_OPERATIONS = Object.freeze([...OPERATIONS]);
