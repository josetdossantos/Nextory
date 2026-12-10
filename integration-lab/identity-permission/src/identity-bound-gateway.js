/**
 * Integration boundary for the identity -> permission -> operation flow.
 * The caller never supplies an authoritative actorId: it is derived from a
 * principal minted by this exact IdentityManager instance.
 */
export class IdentityBoundGateway {
  #identity;
  #gateway;

  constructor({ identityManager, operationGateway }) {
    if (!identityManager || typeof identityManager.getPrincipalContext !== "function") {
      throw new TypeError("A trusted identity manager is required");
    }
    if (!operationGateway || typeof operationGateway.execute !== "function") {
      throw new TypeError("An operation gateway is required");
    }
    this.#identity = identityManager;
    this.#gateway = operationGateway;
  }

  async execute(principal, request, payload = {}, options = {}) {
    let context;
    try {
      context = await this.#identity.getPrincipalContext(principal);
    } catch (error) {
      return {
        ok: false,
        decision: {
          allowed: false,
          code: error?.code === "IDENTITY_REVOKED" ? "IDENTITY_REVOKED" : "UNTRUSTED_PRINCIPAL"
        }
      };
    }

    if (!request || (request.actorId !== undefined && request.actorId !== context.actorId)) {
      return { ok: false, decision: { allowed: false, code: "PRINCIPAL_SCOPE_MISMATCH" } };
    }

    const boundRequest = { ...request, actorId: context.actorId };
    return this.#gateway.execute(boundRequest, payload, options);
  }
}
