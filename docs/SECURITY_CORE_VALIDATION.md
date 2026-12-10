# NEXORA Security Core — validation record

**Status:** code review completed; regression hardening committed; automated CI pending. This is not a production-security approval.

## Reviewed components

- `src/permission-manager.js`: exact actor/project/capability/resource/access grants, expiry, revocation, canonical SHA-256 request binding, risk classification and one-time approval consumption.
- `src/operation-gateway.js`: mandatory authorization before adapter lookup/execution; audit intent before adapter invocation; completion/failure events.
- `src/audit-log.js`: bounded in-memory event list, recursive field/value redaction and immutable stored events.
- Existing tests: default deny, exact scope, expiry/revocation, approval verification/replay, request digest mismatch, blocked adapter execution, audit failure, and secret redaction.

## Hardening added in this validation pass

The Gateway now re-authorizes non-approval operations after recording the start event and immediately before invoking the adapter. This closes a revocation/TOCTOU window in which a custom audit sink could invalidate a grant after the initial authorization decision.

Regression tests were added for:
- revoking a grant during the `operation.started` audit callback; the adapter must not run;
- audit persistence failure; the adapter must not run.

The NEXORA Core CI workflow now runs on pushes to `feat/nexora-security-core`, so the security branch receives its own automated test and syntax-check run.

## Current CI status

The latest recorded run for this validation pass is queued. No automated test result is claimed until GitHub Actions reports a completed run and its job conclusion.

## Remaining production blockers

1. Authenticated identity/session binding is not implemented.
2. Approval issuance is still an in-process trusted input; it needs a separate trusted issuer/verifier with cryptographic binding and anti-replay guarantees.
3. Grants, approvals, revocations and audit events are in memory, not durable or transactionally protected.
4. Policy versioning and trusted server-side risk classification need a production policy service.
5. The audit implementation is not tamper-evident or remotely durable.
6. Adapter execution still needs a hardened sandbox, resource limits and OS-level isolation.
7. The current test verifier is only a fixture. It must never be configured in a production build.

## Exit criteria before Project Analyzer

- All core tests and syntax checks pass in hosted CI.
- Negative tests prove no adapter execution on missing/expired/replayed/out-of-scope approval, audit failure, revoked grant and policy/verifier failure.
- Authenticated actor/session and trusted approval issuance are designed and reviewed.
- Durable audit and grant storage have defined failure semantics.
- Threat model and product-owner review are complete.

The Project Analyzer remains gated until these conditions are met. This record documents progress and known limitations; it does not authorize production use.
