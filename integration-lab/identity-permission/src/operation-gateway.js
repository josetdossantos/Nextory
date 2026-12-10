import { fingerprintPayload } from "./permission-manager.js";

export class OperationGateway {
  #permissionManager;
  #auditLog;
  #adapters;

  constructor({ permissionManager, auditLog, adapters = {} }) {
    if (!permissionManager || typeof permissionManager.authorize !== "function") {
      throw new TypeError("A permission manager is required");
    }
    if (!auditLog || typeof auditLog.record !== "function") {
      throw new TypeError("An audit log is required");
    }
    this.#permissionManager = permissionManager;
    this.#auditLog = auditLog;
    this.#adapters = new Map(Object.entries(adapters));
  }

  async execute(request, payload = {}) {
    let payloadDigest;
    try {
      payloadDigest = fingerprintPayload(payload);
    } catch {
      return {
        ok: false,
        decision: { allowed: false, code: "INVALID_PAYLOAD" }
      };
    }

    const decision = this.#permissionManager.authorize(request, { payloadDigest });

    if (!decision.allowed) {
      this.#auditLog.record({
        requestId: request?.id ?? null,
        actorId: request?.actorId ?? null,
        capability: request?.capability ?? null,
        resource: request?.resource ?? null,
        decision: decision.code,
        outcome: "blocked"
      });
      return { ok: false, decision };
    }

    const adapter = this.#adapters.get(request.capability);
    if (typeof adapter !== "function") {
      this.#auditLog.record({
        requestId: request.id,
        actorId: request.actorId,
        capability: request.capability,
        resource: request.resource,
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
      const result = await adapter({ request, payload });
      this.#auditLog.record({
        requestId: request.id,
        actorId: request.actorId,
        capability: request.capability,
        resource: request.resource,
        decision: decision.code,
        outcome: "success"
      });
      return { ok: true, decision, result };
    } catch {
      this.#auditLog.record({
        requestId: request.id,
        actorId: request.actorId,
        capability: request.capability,
        resource: request.resource,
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
