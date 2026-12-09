const PRINCIPAL_TYPES = new Set([
  "human",
  "first_party_module",
  "ai_agent",
  "plugin",
  "system_service",
  "operation_adapter",
  "device",
  "workload"
]);

const ASSURANCE_LEVELS = new Set(["AAL1", "AAL2", "AAL3"]);
const IDENTITY_MANAGER_INSTANCES = new WeakSet();

function nonEmpty(value, maxLength = 256) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maxLength;
}

function isPlainRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export class IdentityAuthenticationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "IdentityAuthenticationError";
    this.code = code;
  }
}

/**
 * Issues opaque, immutable principal handles after a trusted verifier validates
 * an authentication proof. This is an in-process domain boundary, not an OS
 * authentication mechanism; production adapters must bind claims to platform
 * authenticated identity (for example, Binder caller identity on Android).
 */
export class IdentityManager {
  #verifyProof;
  #trustedIssuers;
  #maxAuthenticationAgeMs;
  #clock;
  #issuedPrincipals = new WeakSet();

  constructor({
    verifyProof,
    trustedIssuers,
    maxAuthenticationAgeMs = 5 * 60 * 1000,
    clock = () => Date.now()
  } = {}) {
    if (typeof verifyProof !== "function") {
      throw new TypeError("A trusted proof verifier is required");
    }
    if (!Array.isArray(trustedIssuers) || trustedIssuers.length === 0 ||
        trustedIssuers.some(issuer => !nonEmpty(issuer))) {
      throw new TypeError("At least one trusted identity issuer is required");
    }
    if (!Number.isSafeInteger(maxAuthenticationAgeMs) ||
        maxAuthenticationAgeMs <= 0) {
      throw new TypeError("A positive authentication age limit is required");
    }
    if (typeof clock !== "function") {
      throw new TypeError("A clock function is required");
    }

    this.#verifyProof = verifyProof;
    this.#trustedIssuers = new Set(trustedIssuers);
    this.#maxAuthenticationAgeMs = maxAuthenticationAgeMs;
    this.#clock = clock;
    IDENTITY_MANAGER_INSTANCES.add(this);
  }

  static isInstance(value) {
    return Boolean(value && IDENTITY_MANAGER_INSTANCES.has(value));
  }

  async authenticate(proof) {
    let claims;
    try {
      claims = await this.#verifyProof(proof);
    } catch {
      throw new IdentityAuthenticationError(
        "AUTHENTICATION_FAILED",
        "The authentication proof could not be verified."
      );
    }

    if (!isPlainRecord(claims) ||
        !nonEmpty(claims.principalId) ||
        !PRINCIPAL_TYPES.has(claims.principalType) ||
        !nonEmpty(claims.issuer) ||
        !nonEmpty(claims.authMethod) ||
        !ASSURANCE_LEVELS.has(claims.assurance) ||
        !Number.isSafeInteger(claims.authenticatedAt)) {
      throw new IdentityAuthenticationError(
        "INVALID_IDENTITY_CLAIMS",
        "The trusted verifier returned incomplete or invalid identity claims."
      );
    }

    if (!this.#trustedIssuers.has(claims.issuer)) {
      throw new IdentityAuthenticationError(
        "UNTRUSTED_ISSUER",
        "The identity issuer is not trusted."
      );
    }

    const now = this.#clock();
    const age = now - claims.authenticatedAt;
    if (!Number.isSafeInteger(now) || age < 0 ||
        age > this.#maxAuthenticationAgeMs) {
      throw new IdentityAuthenticationError(
        "STALE_AUTHENTICATION",
        "The authentication proof is outside the permitted freshness window."
      );
    }

    const principal = Object.freeze({
      principalId: claims.principalId,
      principalType: claims.principalType,
      issuer: claims.issuer,
      authMethod: claims.authMethod,
      assurance: claims.assurance,
      authenticatedAt: claims.authenticatedAt,
      status: "active"
    });

    this.#issuedPrincipals.add(principal);
    return principal;
  }

  isTrustedPrincipal(principal) {
    return Boolean(principal && this.#issuedPrincipals.has(principal));
  }

  getPrincipalContext(principal) {
    if (!this.isTrustedPrincipal(principal)) {
      throw new IdentityAuthenticationError(
        "UNTRUSTED_PRINCIPAL",
        "The principal was not issued by this Identity Manager."
      );
    }

    return Object.freeze({
      actorId: principal.principalId,
      principalType: principal.principalType,
      issuer: principal.issuer,
      assurance: principal.assurance,
      authenticatedAt: principal.authenticatedAt
    });
  }
}

export const IdentityVocabulary = Object.freeze({
  principalTypes: Object.freeze([...PRINCIPAL_TYPES]),
  assuranceLevels: Object.freeze([...ASSURANCE_LEVELS])
});
