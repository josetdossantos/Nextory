/**
 * Async identity boundary backed by durable revocation state.
 * Principal authenticity still comes from the trusted in-process verifier;
 * only revocation state is persisted by this adapter.
 */
export class PersistentIdentityBoundary {
  #identity;
  #store;
  #tenantId;

  constructor({ identityManager, authorizationStore, tenantId }) {
    if (!identityManager || typeof identityManager.getPrincipalContext !== "function") {
      throw new TypeError("A trusted identity manager is required");
    }
    if (!authorizationStore || typeof authorizationStore.isPrincipalRevoked !== "function" ||
        typeof authorizationStore.revokePrincipal !== "function") {
      throw new TypeError("A persistent authorization store is required");
    }
    if (typeof tenantId !== "string" || !tenantId.trim()) {
      throw new TypeError("A tenant identifier is required");
    }
    this.#identity = identityManager;
    this.#store = authorizationStore;
    this.#tenantId = tenantId;
  }

  async getPrincipalContext(principal) {
    const context = this.#identity.getPrincipalContext(principal);
    if (await this.#store.isPrincipalRevoked(this.#tenantId, context.actorId)) {
      const error = new Error("Principal has been revoked");
      error.code = "IDENTITY_REVOKED";
      throw error;
    }
    return context;
  }

  async revoke(principal, reasonCode = "REVOKED") {
    const context = this.#identity.getPrincipalContext(principal);
    await this.#store.revokePrincipal(this.#tenantId, context.actorId, reasonCode);
    return true;
  }
}
