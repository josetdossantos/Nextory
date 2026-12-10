function safeMetadata(request) {
  return {
    requestId: request?.id ?? null,
    actorId: request?.actorId ?? null,
    projectId: request?.projectId ?? null,
    capability: request?.capability ?? null,
    resource: request?.resource ?? null,
    access: request?.access ?? null,
    risk: request?.risk ?? null
  };
}

export class OperationGateway {
  #permissionManager;
  #auditLog;
  #adapters;

  constructor({ permissionManager, auditLog, adapters = {} }) {
    if (!permissionManager || typeof permissionManager.authorize !== "function") {
      throw new TypeError("A permission manager is required");
    }
    if (!auditLog || typeof auditLog.record !== "function") {
      throw new TypeError("A usable audit log is required");
    }
    if (!adapters || typeof adapters !== "object" || Array.isArray(adapters)) {
      throw new TypeError("Adapters must be a capability map");
    }
    for (const [capability, adapter] of Object.entries(adapters)) {
      if (!capability.trim() || typeof adapter !== "function") {
        throw new TypeError("Every adapter must be a named function");
      }
    }

    this.#permissionManager = permissionManager;
    this.#auditLog = auditLog;
    this.#adapters = new Map(Object.entries(adapters));
  }

  async execute(request, payload = {}) {
    const decision = this.#permissionManager.authorize(request);

    if (!decision.allowed) {
      this.#recordBestEffort({
        ...safeMetadata(request),
        event: "operation.blocked",
        decision: decision.code,
        outcome: "blocked"
      });
      return { ok: false, decision };
    }

    const adapter = this.#adapters.get(request.capability);
    if (typeof adapter !== "function") {
      this.#recordBestEffort({
        ...safeMetadata(request),
        event: "operation.adapter_missing",
        decision: "ADAPTER_NOT_FOUND",
        outcome: "failed"
      });
      return {
        ok: false,
        decision: { allowed: false, code: "ADAPTER_NOT_FOUND" }
      };
    }

    // Fail closed: no privileged adapter starts unless execution intent is audited.
    try {
      this.#auditLog.record({
        ...safeMetadata(request),
        event: "operation.started",
        decision: decision.code,
        outcome: "started"
      });
    } catch {
      return {
        ok: false,
        decision: { allowed: false, code: "AUDIT_UNAVAILABLE" }
      };
    }

    // Re-check every non-approval grant after the audit boundary and immediately
    // before adapter invocation. This closes a revocation/TOCTOU window where a
    // custom audit sink could revoke or otherwise invalidate the grant.
    if (!decision.approvalRequired) {
      const current = this.#permissionManager.authorize(request);
      if (!current.allowed ||
          current.grantId !== decision.grantId ||
          current.requestHash !== decision.requestHash) {
        this.#recordBestEffort({
          ...safeMetadata(request),
          event: "operation.authorization_changed",
          decision: current.code ?? "AUTHORIZATION_CHANGED",
          outcome: "blocked"
        });
        return {
          ok: false,
          decision: {
            allowed: false,
            code: current.allowed ? "AUTHORIZATION_CHANGED" : current.code
          }
        };
      }
    }

    if (decision.approvalRequired) {
      if (typeof this.#permissionManager.consumeApproval !== "function") {
        this.#recordBestEffort({
          ...safeMetadata(request),
          event: "operation.approval_failed",
          outcome: "blocked"
        });
        return {
          ok: false,
          decision: { allowed: false, code: "APPROVAL_CONSUMER_UNAVAILABLE" }
        };
      }

      const consumed = this.#permissionManager.consumeApproval(request, decision);
      if (!consumed.consumed) {
        this.#recordBestEffort({
          ...safeMetadata(request),
          event: "operation.approval_failed",
          decision: consumed.code,
          outcome: "blocked"
        });
        return {
          ok: false,
          decision: { allowed: false, code: consumed.code }
        };
      }
    }

    let result;
    try {
      result = await adapter({ request, payload });
    } catch {
      try {
        this.#auditLog.record({
          ...safeMetadata(request),
          event: "operation.failed",
          decision: decision.code,
          outcome: "failed",
          error: "ADAPTER_EXECUTION_FAILED"
        });
      } catch {
        return {
          ok: false,
          decision,
          error: "AUDIT_COMPLETION_FAILED",
          sideEffectMayHaveOccurred: true
        };
      }
      return {
        ok: false,
        decision,
        error: "ADAPTER_EXECUTION_FAILED"
      };
    }

    try {
      this.#auditLog.record({
        ...safeMetadata(request),
        event: "operation.completed",
        decision: decision.code,
        outcome: "success"
      });
    } catch {
      return {
        ok: false,
        decision,
        error: "AUDIT_COMPLETION_FAILED",
        sideEffectMayHaveOccurred: true
      };
    }

    return { ok: true, decision, result };
  }

  #recordBestEffort(event) {
    try {
      this.#auditLog.record(event);
    } catch {
      // Denied operations remain denied even if their audit event cannot be persisted.
    }
  }
}
