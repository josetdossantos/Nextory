# NEXORA Security Framework — Architectural Decisions

**Status:** accepted for the initial implementation; production choices remain gated by deployment evidence.  
**Date:** 2026-12-10  
**Related specification:** `docs/security/NSF-TECHNICAL-SPEC.md`

This register records explicit decisions so that implementation does not silently turn assumptions into architecture. Each decision may be superseded only by a reviewed ADR update.

## ADR-001 — Modular monolith for the control plane

**Status:** Accepted

**Decision**
- Keep the first NSF control plane inside the existing repository and modular boundaries.
- Preserve the current Node.js ESM core and its `node:test` test runner while hardening it.
- Do not introduce microservices, a new queue, a new database, or a new language in the first hardening increment.
- Keep workers as a separate trust boundary when untrusted execution is introduced; this is not part of the initial core.

**Rationale**
The repository already contains a small JavaScript Permission Manager, Operation Gateway, AuditLog and tests. The architecture document explicitly prefers a modular monolith before splitting services. Replacing the stack now would add migration and operational risk without solving the immediate authorization defects.

**Consequences**
- Existing public contracts must be inspected and versioned before changing.
- Node core is a prototype/control-plane component until identity, persistence and deployment hardening are implemented.
- Kotlin Android code remains a client/native capability boundary; it is not treated as an authoritative server-side policy engine.

## ADR-002 — One policy authority per trusted execution domain

**Status:** Accepted

**Decision**
- The Permission Manager is the policy decision point (PDP); the Operation Gateway is the enforcement point (PEP).
- All privileged Node adapters must be reachable only through the Gateway.
- Android native operations must be mediated by the Android PermissionManager/native boundary, with explicit user action and platform permission checks.
- A decision in one process or platform does not automatically authorize an operation in another trust domain.
- Agents, model prompts, UI state and adapter names are never sources of authority.

**Rationale**
A cross-platform application cannot safely rely on a client-side JavaScript decision to authorize server-side or native operations. Each execution boundary needs enforcement, while policy semantics and capability vocabulary remain aligned.

**Consequences**
- No direct adapter invocation from agents or feature modules.
- Any future remote execution requires server-authenticated actor/session context and independent authorization at the remote gateway.
- Android PermissionManager is not a substitute for server identity, grants or approvals.

## ADR-003 — Ephemeral grants are development-only until persistent identity exists

**Status:** Accepted

**Decision**
- Keep in-memory grants/approvals only for unit tests and isolated development.
- Do not expose the current in-memory PermissionManager as a production authorization service.
- Production persistence and identity are a release blocker for any multi-user or remote operation.
- Select a persistence backend only after inspecting deployment topology and the existing data layer; SQLite is acceptable for a single-device local prototype, while a shared service requires a transactional server database.

**Rationale**
The current implementation stores grants, approvals and consumed approvals in process memory. Restart loses state; multiple instances do not share revocation or replay protection. Choosing a database before knowing deployment topology would be premature.

**Consequences**
- The initial hardening work must make interfaces injectable and testable, but must not claim durable approvals.
- Production authorization remains disabled until persistent, transactional storage and authenticated identity are implemented and tested.
- Revocation and one-time approval consumption require atomic operations in the eventual persistent implementation.

## ADR-004 — Approval binds to the complete canonical request

**Status:** Accepted

**Decision**
- Approval must bind to a canonical request digest, actor, project, capability, normalized resource, access level, purpose, risk/policy context and expiry.
- Approval is single-use for sensitive operations and cannot be replayed.
- Gateway must verify approval at the execution boundary; UI-provided booleans such as `approved: true` are not trusted attestations.
- In the prototype, approval objects are test fixtures only; production approval requires an authenticated, integrity-protected attestation.

**Rationale**
The current implementation checks request ID and several fields but has no canonical request hash, authenticated approver or durable atomic consumption. The request may be changed without a complete cryptographic binding.

**Consequences**
- Add canonicalization and schema validation before adding persistent approval.
- Avoid claiming cryptographic approval until signing keys, identity and attestation verification exist.
- Keep sensitive approval requirements conservative and server-derived.

## ADR-005 — Audit failure blocks privileged execution

**Status:** Accepted

**Decision**
- Gateway must write an auditable "execution intent/started" event before invoking a privileged adapter and a completion/failure event afterwards.
- If the required pre-execution audit write fails, the adapter must not run.
- Audit records must be structured, redacted, correlated and append-only at the storage interface.
- The current in-memory AuditLog is a test/development implementation only; production durability and tamper-evidence remain release blockers.

**Rationale**
The current Gateway writes audit only after adapter completion for allowed calls. A crash during execution can leave no record that the operation started. The in-memory log is mutable/lost on restart and is not tamper-evident.

**Consequences**
- Introduce an AuditStore interface and explicit failure semantics.
- Redaction must handle nested objects, arrays, key variants and accidental secret values in strings/output.
- Do not claim immutable or tamper-proof audit based only on in-process arrays or hash chaining.

## ADR-006 — Project Analyzer starts strictly read-only and non-executing

**Status:** Accepted

**Decision**
- Initial Analyzer accepts only an explicitly selected repository/project snapshot.
- It inventories and parses files without invoking project scripts, package managers, build tools, Gradle, Gradle Wrapper, hooks, plugins or binaries.
- No dependency installation and no outbound code upload in the first implementation.
- Any scanner requiring execution runs only as a separately authorized, isolated worker in a later phase.
- Analyzer must return `incomplete` if a required parser/scanner fails; it must never translate missing coverage into "clean".

**Rationale**
Static inspection is a lower-risk first capability and establishes snapshot/digest provenance before execution support is considered.

**Consequences**
- Project Analyzer can be built and tested independently from build orchestration.
- Archive/path handling, symlinks, file-size limits and prompt injection are in scope from day one.
- Testing Lab may validate static-analysis contracts without running repository-controlled code.

## ADR-007 — External security tools are adapters, not authorities

**Status:** Accepted

**Decision**
- NEXORA owns normalized finding schemas, policy, orchestration, evidence, UI and acceptance criteria.
- CodeQL, Semgrep, Trivy, OWASP Dependency-Check, OPA, CycloneDX, Cosign and SLSA are candidates, not mandatory dependencies in the first increment.
- Pin tool versions and validate outputs; scanner output is untrusted input.
- Select an initial tool set only after measuring repository language coverage, licensing, resource cost, offline capability and CI compatibility.

**Rationale**
This preserves replaceability and prevents a third-party tool's severity or policy defaults from silently becoming NEXORA's security decisions.

**Consequences**
- First Project Analyzer increment should establish deterministic native inventory/parsing and adapter contracts.
- Add external scanners one at a time with fixtures and false-positive/coverage evaluation.

## ADR-008 — No automatic fixes, publishing or signing in the first core

**Status:** Accepted

**Decision**
- Security Core and Project Analyzer are read-only except for writing their own reports/test artifacts to their designated storage.
- No code patch application, device repair, deployment, release publication or production artifact signing.
- Any future write operation requires a separate capability, exact diff/target preview, risk classification, explicit approval and rollback/postcondition plan.

**Rationale**
The first release must prove authorization and analysis before enabling operations with side effects.

**Consequences**
- No access to production signing keys or repository write tokens is needed by the initial analyzer.
- A successful scan is not authorization to repair or build.

## ADR-009 — Separate implementation branches and staged integration

**Status:** Accepted

**Decision**
- Specification/docs remain in `docs/nexora-security-framework-spec`.
- Security Core implementation is isolated in `feat/nexora-security-core`.
- Project Analyzer is developed in `feat/nexora-project-analyzer` only after Security Core contracts and independent tests are stable.
- No changes to Workflow Manager, Build Orchestrator or Ninja Shobu in these branches.
- Merge/integration happens only after PR review, CI evidence and acceptance criteria.

**Rationale**
Independent review and test evidence reduce coupling and make regressions attributable.

**Consequences**
- Branches must have explicit base refs and PRs must show only scoped files.
- Do not merge or retarget branches silently to bypass a dependency.

## Explicitly unresolved before production

1. Authenticated identity provider and session lifecycle.
2. Deployment topology and transactional persistence backend.
3. Audit retention, backup, access control and tamper-evidence service.
4. Android/native trust boundary and API contract with the control plane.
5. Worker isolation technology and threat-driven escape testing.
6. External scanner selection, licensing and data egress policy.
7. Key management, signing identity and provenance verification.

These are not blockers to isolated unit-test hardening or a local read-only analyzer prototype. They are blockers to production claims, remote privileged operations, and execution of untrusted project code.
