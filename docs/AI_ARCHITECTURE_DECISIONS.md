# NEXORA — Architecture Decision Records for Interactive AI

**Status:** proposed decisions for review; not a production security certification.

## ADR-NX-001 — AI models and agents never hold privileged authority

**Decision:** models and agents may interpret context and produce typed proposals. Every side-effecting operation must pass through the NEXORA Permission Manager and Operation Gateway.

**Reason:** natural-language output and retrieved content are untrusted. Separating reasoning from enforcement prevents a prompt, model error or compromised agent from becoming system authority.

**Consequences:** adapters are inaccessible to models; typed schemas, authorization checks, audit events and deterministic postcondition checks are required.

## ADR-NX-002 — Deny by default and action-specific approval remain mandatory

**Decision:** no implicit permission is created by conversational intent, prior unrelated consent or a general request to develop the project. Permissions are scoped to actor, target, operation, purpose and time; sensitive operations require explicit approval.

**Reason:** user intent to build a product is not blanket consent to access personal data, alter device settings, publish code or deploy services.

**Consequences:** expired, revoked, replayed or mismatched grants fail closed. Missing audit persistence blocks privileged execution.

## ADR-NX-003 — Provider-neutral hybrid inference

**Decision:** expose a provider-neutral model interface. Local inference may be selected only after device capability and performance validation. Remote inference requires disclosure, consent and data minimization.

**Reason:** hardware, model availability, latency, privacy and cost vary by device and provider.

**Consequences:** deterministic/offline fallback remains available; the Moto G04s is a compatibility test target, not an assumption of local model support.

## ADR-NX-004 — Memory is explicit, scoped and user-controllable

**Decision:** separate session context from persistent project/user memory. Persistent memory must be inspectable, correctable and deletable, with isolation by user and project.

**Reason:** conversational continuity must not create silent or cross-project data retention.

**Consequences:** define retention, export and deletion behavior before production persistence; do not store secrets or unnecessary sensitive data.

## ADR-NX-005 — Secure-core gate precedes AI-powered project analysis

**Decision:** complete and test the NEXORA security core before implementing the read-only Project Analyzer or connecting model-driven retrieval to project files.

**Reason:** even read-only project inspection exposes untrusted content and may trigger prompt injection or data leakage.

**Consequences:** preserve the existing delivery sequence: specification/ADR review, security implementation, negative tests, then read-only analyzer.

## Review checklist

- [ ] Product owner review and approval.
- [ ] Threat-model review and abuse-case sign-off.
- [ ] Verify all adapters are reachable only through Operation Gateway.
- [ ] Verify audit failure blocks privileged execution.
- [ ] Verify scope, expiry, revocation and replay rejection.
- [ ] Verify memory isolation, retention and deletion.
- [ ] Verify remote inference disclosure and consent.
