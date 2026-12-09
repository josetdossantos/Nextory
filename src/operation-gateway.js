import { IdentityManager } from "./identity-manager.js";
import { PermissionManager } from "./permission-manager.js";

export class OperationGateway {
  #permissionManager;
  #identityManager;
  #auditLog;
  #adapters;

  constructor({ permissionManager, identityManager, auditLog, adapters = {} }) {
    if (!PermissionManager.isInstance(permissionManager)) {
      throw new TypeError("A genuine Permission Manager instance is required");
    }
    if (!IdentityManager.isInstance(identityManager)) {
      throw new TypeError("A genuine Identity Manager instance is required");
    }
    if (!auditLog || typeof auditLog.record !== "function") {
      throw new TypeError("An audit log is required");
    }
    this.#permissionManager = permissionManager;
    this.#identityManager = identityManager;
    this.#auditLog = auditLog;
    this.#adapters = new Map(Object.entries(adapters));
  }

  async execute(request, payload = {}, { principal } = {}) {
    let identity;
    try {
      identity = IdentityManager.prototype.getPrincipalContext.call(
        this.#identityManager,
        principal
      );
    } catch {
      this.#auditLog.record({
        requestId: request?.id ?? null,
        actorId: null,
        capability: request?.capability ?? null,
        resource: request?.resource ?? null,
        decision: "IDENTITY_REQUIRED",
        outcome: "blocked"
      });
      return {
        ok: false,
        decision: { allowed: false, code: "IDENTITY_REQUIRED" }
      };
    }

    // The authenticated principal is authoritative. Caller-supplied actorId
    // is deliberately overwritten before the mandatory Permission Manager.
    const authorizedRequest = {
      ...request,
      actorId: identity.actorId
    };
    const decision = PermissionManager.prototype.authorize.call(
      this.#permissionManager,
      authorizedRequest
    );

    if (!decision.allowed) {
      this.#auditLog.record({
        requestId: authorizedRequest?.id ?? null,
        actorId: identity.actorId,
        capability: authorizedRequest?.capability ?? null,
        resource: authorizedRequest?.resource ?? null,
        decision: decision.code,
        outcome: "blocked"
      });
      return { ok: false, decision };
    }

    const adapter = this.#adapters.get(authorizedRequest.capability);
    if (typeof adapter !== "function") {
      this.#auditLog.record({
        requestId: authorizedRequest.id,
        actorId: identity.actorId,
        capability: authorizedRequest.capability,
        resource: authorizedRequest.resource,
        decision: decision.code,
        outcome: "failed",
        error: "ADAPTER_NOT_FOUND"
      });
      return {
        ok: false,
        decision: { allowed: false, code: "ADAPTER_NOT_FOUND" }
      };
    }

    try {
      const result = await adapter({
        request: authorizedRequest,
        payload,
        principal: identity
      });
      this.#auditLog.record({
        requestId: authorizedRequest.id,
        actorId: identity.actorId,
        capability: authorizedRequest.capability,
        resource: authorizedRequest.resource,
        decision: decision.code,
        outcome: "success"
      });
      return { ok: true, decision, result };
    } catch {
      this.#auditLog.record({
        requestId: authorizedRequest.id,
        actorId: identity.actorId,
        capability: authorizedRequest.capability,
        resource: authorizedRequest.resource,
        decision: decision.code,
        outcome: "failed",
        error: "ADAPTER_EXECUTION_FAILED"
      });
      return {
        ok: false,
        decision,
        error: "ADAPTER_EXECUTION_FAILED"
      };
    }
  }
}
