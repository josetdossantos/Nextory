/**
 * PermissionManager-compatible PostgreSQL implementation.
 * All authorization decisions are delegated to the transactional store.
 */
export class PersistentPermissionManager {
  #store;
  #tenantId;
  #clock;
  constructor({ authorizationStore, tenantId, clock = () => new Date() }) {
    if (!authorizationStore || typeof authorizationStore.authorizeOperation !== "function" ||
        typeof authorizationStore.isGrantActive !== "function") {
      throw new TypeError("A transactional authorization store is required");
    }
    if (typeof tenantId !== "string" || !tenantId.trim()) throw new TypeError("Tenant ID required");
    this.#store = authorizationStore;
    this.#tenantId = tenantId;
    this.#clock = clock;
  }
  authorize(request, { payloadDigest } = {}) {
    return this.#store.authorizeOperation({
      tenantId: this.#tenantId, request, payloadDigest, at: this.#clock()
    });
  }
  isGrantActive(grantId) {
    return this.#store.isGrantActive(this.#tenantId, grantId, this.#clock());
  }
  revokeGrant(grantId) {
    return this.#store.revokeGrant(this.#tenantId, grantId);
  }
  async isPrincipalActive(actorId) {
    return !(await this.#store.isPrincipalRevoked(this.#tenantId, actorId));
  }
}
