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

  async execute(request, payload = {}, { signal: callerSignal } = {}) {
    if (callerSignal?.aborted) {
      return { ok:false, decision:{ allowed:false, code:"OPERATION_CANCELLED" }, error:"OPERATION_CANCELLED" };
    }
    let payloadDigest;
    try {
      payloadDigest = fingerprintPayload(payload);
    } catch {
      return {
        ok: false,
        decision: { allowed: false, code: "INVALID_PAYLOAD" }
      };
    }

    let decision;
    try {
      decision = await this.#permissionManager.authorize(request, { payloadDigest });
    } catch {
      this.#auditLog.record({
        requestId: request?.id ?? null, actorId: request?.actorId ?? null,
        capability: request?.capability ?? null, resource: request?.resource ?? null,
        decision: "AUTHORIZATION_BACKEND_UNAVAILABLE", outcome: "blocked"
      });
      return { ok: false, decision: { allowed: false, code: "AUTHORIZATION_BACKEND_UNAVAILABLE" } };
    }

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
      if (typeof this.#permissionManager.isGrantActive === "function" &&
          !await this.#permissionManager.isGrantActive(decision.grantId)) {
        this.#auditLog.record({
          requestId:request.id, actorId:request.actorId, capability:request.capability,
          resource:request.resource, decision:"PERMISSION_REVOKED", outcome:"blocked"
        });
        return { ok:false, decision:{ allowed:false, code:"PERMISSION_REVOKED" } };
      }
      if (typeof this.#permissionManager.isPrincipalActive === "function" &&
          !await this.#permissionManager.isPrincipalActive(request.actorId)) {
        this.#auditLog.record({
          requestId:request.id, actorId:request.actorId, capability:request.capability,
          resource:request.resource, decision:"IDENTITY_REVOKED", outcome:"blocked"
        });
        return { ok:false, decision:{ allowed:false, code:"IDENTITY_REVOKED" } };
      }
    } catch {
      return { ok:false, decision:{ allowed:false, code:"AUTHORIZATION_BACKEND_UNAVAILABLE" } };
    }

    const controller = new AbortController();
    const abortFromCaller = () => controller.abort(callerSignal?.reason ?? new Error("Caller cancelled"));
    if (callerSignal) {
      if (callerSignal.aborted) abortFromCaller();
      else {
        callerSignal.addEventListener("abort", abortFromCaller, { once: true });
        if (callerSignal.aborted) abortFromCaller();
      }
    }

    const remainingMs = Math.max(0, decision.expiresInMs ?? 0);
    const expiryTimer = setTimeout(() => controller.abort(new Error("Permission expired")), remainingMs);
    const unsubscribe = this.#permissionManager.subscribeRevocations?.(event => {
      if (event.grantId === decision.grantId) controller.abort(new Error("Permission revoked"));
    });
    let revocationPoll;
    if (typeof this.#permissionManager.isGrantActive === "function") {
      revocationPoll = setInterval(async () => {
        try {
          if (!await this.#permissionManager.isGrantActive(decision.grantId)) {
            controller.abort(new Error("Permission revoked"));
          }
          if (typeof this.#permissionManager.isPrincipalActive === "function" &&
              !await this.#permissionManager.isPrincipalActive(request.actorId)) {
            controller.abort(new Error("Identity revoked"));
          }
        } catch {
          controller.abort(new Error("Authorization backend unavailable"));
        }
      }, 100);
      revocationPoll.unref?.();
    }

    try {
      if (controller.signal.aborted) {
        return { ok: false, decision, error: "OPERATION_CANCELLED" };
      }
      const result = await adapter({ request, payload, signal: controller.signal });
      if (controller.signal.aborted) {
        this.#auditLog.record({
          requestId: request.id, actorId: request.actorId,
          capability: request.capability, resource: request.resource,
          decision: decision.code, outcome: "cancelled", error: "OPERATION_CANCELLED"
        });
        return { ok: false, decision, error: "OPERATION_CANCELLED" };
      }
      this.#auditLog.record({
        requestId: request.id, actorId: request.actorId,
        capability: request.capability, resource: request.resource,
        decision: decision.code, outcome: "success"
      });
      return { ok: true, decision, result };
    } catch {
      const cancelled = controller.signal.aborted;
      this.#auditLog.record({
        requestId: request.id, actorId: request.actorId,
        capability: request.capability, resource: request.resource,
        decision: decision.code, outcome: cancelled ? "cancelled" : "failed",
        error: cancelled ? "OPERATION_CANCELLED" : "ADAPTER_EXECUTION_FAILED"
      });
      return {
        ok: false, decision,
        error: cancelled ? "OPERATION_CANCELLED" : "ADAPTER_EXECUTION_FAILED"
      };
    } finally {
      clearTimeout(expiryTimer);
      if (revocationPoll) clearInterval(revocationPoll);
      unsubscribe?.();
      callerSignal?.removeEventListener("abort", abortFromCaller);
    }
  }
}
