/**
 * Sandbox-only revocation registry. Production needs durable, shared revocation
 * state and an authenticated transport; this WeakSet is process-local.
 */
export class RevocableIdentityBoundary {
  #identity;
  #revoked = new WeakSet();

  constructor(identityManager) {
    if (!identityManager || typeof identityManager.getPrincipalContext !== "function") {
      throw new TypeError("Identity manager required");
    }
    this.#identity = identityManager;
  }

  getPrincipalContext(principal) {
    if (principal && this.#revoked.has(principal)) {
      const error = new Error("Principal has been revoked");
      error.code = "IDENTITY_REVOKED";
      throw error;
    }
    return this.#identity.getPrincipalContext(principal);
  }

  revoke(principal) {
    if (!this.#identity.isTrustedPrincipal(principal)) return false;
    this.#revoked.add(principal);
    return true;
  }
}
