# NEXORA Security Core — Technical Specification

**Document ID:** NEXORA-SEC-SPEC-001  
**Version:** 0.1.0 (proposed baseline)  
**Status:** Draft for architecture review  
**Target platform:** NEXORA platform and the future AOSP-derived NEXORA OS  
**Related architecture:** `docs/NEXORA_OS_ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`  
**Implementation status:** Specification only. This document does not claim that the described OS services, cryptographic controls, or enforcement integrations already exist.

---

## 1. Purpose and normative language

The NEXORA Security Core (NSC) is the logical security authority for identity, authorization policy, consent, capability grants, quotas, revocation, and security audit across NEXORA components.

Its purpose is to ensure that every protected operation is authenticated, authorized for an exact scope and purpose, enforced at the resource boundary, verified after execution, and recorded without exposing unnecessary sensitive data.

The words **MUST**, **MUST NOT**, **REQUIRED**, **SHOULD**, **SHOULD NOT**, and **MAY** are normative requirements.

This specification defines a common security contract. It does not require every deployment to run as a single process. The authority is logically centralized while enforcement is distributed to trusted boundaries.

## 2. Security objectives and invariants

The NSC MUST preserve these invariants:

1. **Default deny:** missing, malformed, stale, ambiguous, unverifiable, or unavailable authorization data results in denial.
2. **No self-authorization:** a module, agent, plugin, adapter, or AI model cannot create, expand, approve, or validate its own authority.
3. **Mandatory mediation:** every protected resource operation is enforced at a trusted resource boundary. Calling a UI library is not a security boundary.
4. **Least privilege:** grants are limited by actor, capability, resource, operation, purpose, context, time, and quota.
5. **Explicit consent:** consent is informed, specific, time-bounded, revocable where possible, and bound to the exact operation or narrowly defined operation set.
6. **Separation of duties:** policy evaluation, user approval, and privileged execution are distinct responsibilities.
7. **Native protections remain active:** NEXORA supplements rather than disables OS protections such as UID/GID isolation, Android permissions and AppOps, Binder identity, SELinux enforcing, seccomp, Verified Boot, and hardware-backed key facilities when available.
8. **Fail closed:** loss of the policy authority, identity proof, approval validation, or required audit path MUST NOT silently permit a protected operation.
9. **No ambient authority:** possession of an agent session or access to the NEXORA UI does not imply access to the device, files, accounts, credentials, network, or other modules.
10. **Evidence over claims:** an operation is successful only after its adapter result and required postconditions have been verified.
11. **Privacy by design:** audit and diagnostic records contain the minimum data necessary; secrets and unnecessary personal content are excluded.
12. **Human control:** high-impact actions require a deliberate approval from an authorized human or a separately governed policy authority. AI output is never approval.

## 3. Scope and non-goals

### 3.1 In scope

- Principal, identity, authentication, and session contracts.
- Permission Manager and Policy Decision Point (PDP).
- Policy registry, policy evaluation, and conflict resolution.
- Consent and approval lifecycle.
- Capability grants, quotas, expiration, and revocation.
- Operation Gateway and Policy Enforcement Points (PEPs).
- Resource and adapter contracts.
- Audit events, integrity, privacy, and retention.
- Sandboxing and execution constraints.
- Integration requirements for the current Node.js prototype and future AOSP system services.
- Threat model, test strategy, rollout phases, and acceptance criteria.

### 3.2 Out of scope

- A claim that the current Node.js prototype is a privileged Android security service.
- Replacing Android's permission model, Linux isolation, SELinux, Verified Boot, or vendor security boundaries.
- A promise that one NEXORA OS image supports every device.
- A complete cryptographic protocol implementation or production key-management implementation.
- Automatic approval of destructive, public, financial, privacy-sensitive, or irreversible actions.
- A guarantee that a compromised kernel or fully compromised trusted computing base can be contained by an ordinary application-level policy engine.

## 4. Trust model and components

The NSC consists of logical components with explicit interfaces. They may begin as modules in a modular monolith, but their trust boundaries MUST remain explicit.

### 4.1 Core components

| Component | Responsibility | Security requirement |
|---|---|---|
| Identity & Session Authority | Authenticates principals and issues session context | Never trust caller-supplied actor IDs as proof of identity |
| Permission Manager / PDP | Evaluates policy and returns a decision | Default deny; deterministic, versioned evaluation |
| Policy Registry | Stores policy definitions and versions | Changes authenticated, reviewed, and auditable |
| Consent & Approval Service | Captures human approval | Approval bound to exact operation digest and expiry |
| Capability & Grant Manager | Issues scoped, expiring authority | No self-grant; revocation supported |
| Quota & Revocation Manager | Enforces limits and invalidates authority | Atomic consumption and immediate denial after revocation |
| Operation Gateway | Routes authorized operations to adapters | Mandatory mediation; no direct privileged adapter access |
| Policy Enforcement Point (PEP) | Enforces decisions at each protected boundary | Must authenticate caller and revalidate before use |
| Audit Ledger | Records decisions and execution outcomes | Append-only semantics, redaction, integrity evidence |
| Sandbox Manager | Creates constrained execution environments | Isolation and resource limits; untrusted code by default |
| Credential Vault | Protects secrets and key references | Secret material never returned to general agents or logs |
| Risk Engine | Classifies impact and reversibility | Unknown risk is elevated, never silently downgraded |

### 4.2 PDP and PEP separation

The PDP decides whether a request is allowed under the active policy. A PEP prevents access unless it has a valid decision for the exact request.

A successful PDP response is not, by itself, proof that an operation may execute. The PEP MUST verify:

- the authenticated caller and session;
- the request identifier and canonical request digest;
- the target resource and requested access;
- decision authenticity and expiry;
- policy version and revocation state;
- approval and quota state where required;
- that the decision is being used at the intended enforcement boundary.

Every protected adapter MUST be reachable only through an authenticated PEP/Gateway path. An adapter MUST NOT accept a caller-provided boolean such as `authorized: true` as proof.

### 4.3 Trust zones

1. **Untrusted inputs:** prompts, model output, repository files, issues, comments, downloaded content, generated code, plugins, and tool output.
2. **Application zone:** UI, orchestration, agents, and ordinary app modules. These can request actions but cannot grant themselves authority.
3. **Governance zone:** identity, PDP, consent, policy, quota, revocation, and audit services.
4. **Enforcement zone:** Gateway, OS service boundaries, Binder-protected services, and narrowly scoped adapters.
5. **Platform root of trust:** kernel, boot chain, hardware-backed facilities, and vendor components. NEXORA MUST preserve the platform's security assumptions and document dependencies on them.

Compromise of an untrusted input or application-zone component MUST NOT directly yield privileged execution.

## 5. Principal, identity, and session model

### 5.1 Principal types

The system MUST distinguish at least:

- human user;
- NEXORA first-party module;
- AI agent instance;
- plugin or third-party integration;
- system service;
- operation adapter;
- device or workload identity.

A principal has a stable internal identifier, type, issuer, status, and authentication method. Names and labels are descriptive only and MUST NOT be used as authentication.

### 5.2 Authenticated identity

The PDP MUST receive identity claims from a trusted authentication boundary, not from arbitrary request JSON. On Android, a future system integration MUST bind the caller to OS-authenticated process identity (for example, Binder calling UID and package/signing identity where applicable) and must not trust a package name supplied by the caller.

For service-to-service calls, use mutually authenticated workload identity or an equivalent platform-backed mechanism. Shared static secrets embedded in apps are not an acceptable identity system.

### 5.3 Sessions

A session MUST include:

- unique session ID;
- authenticated principal ID and principal type;
- authentication strength and method;
- issued-at and expiry;
- device/workload binding where applicable;
- session status and revocation reference;
- permitted context and constraints.

Sessions MUST expire, be revocable, and be revalidated for sensitive operations. A session identifier is a reference, not a bearer credential unless explicitly designed and protected as one. Tokens MUST be audience-bound, integrity-protected, short-lived, and protected against replay.

### 5.4 Authentication strength

The policy engine SHOULD support assurance levels. Sensitive operations may require recent user re-authentication or platform-backed user presence. Biometric or device-unlock signals MUST be verified by the trusted OS/platform service; an app-provided claim is insufficient.

## 6. Canonical operation request contract

All protected operations MUST use a typed, versioned request. The following is an illustrative logical schema, not a deployed API:

```json
{
  "schemaVersion": "1",
  "requestId": "unique-random-id",
  "principal": {
    "principalId": "authenticated-principal-reference",
    "sessionId": "authenticated-session-reference"
  },
  "capability": "repository.file.write",
  "resource": {
    "type": "repository",
    "id": "repository-id",
    "scope": ["branch:docs/security-spec", "path:docs/"]
  },
  "action": "write",
  "purpose": "Add the reviewed NEXORA security specification",
  "context": {
    "deviceId": "optional-device-reference",
    "moduleId": "authenticated-module-reference",
    "origin": "user-directed-workflow"
  },
  "risk": {
    "tier": "R2",
    "reversibility": "reversible"
  },
  "constraints": {
    "notBefore": null,
    "expiresAt": "short-lived-timestamp",
    "maxUses": 1
  },
  "approvalReference": null,
  "idempotencyKey": "unique-operation-key"
}
```

The authenticated principal fields are populated or verified by trusted middleware. Callers MUST NOT be able to impersonate another principal by editing the request.

### 6.1 Validation and canonicalization

The PEP MUST reject unknown schema versions, missing required fields, invalid enums, oversized values, malformed identifiers, invalid timestamps, and unsupported resource types.

Resource identifiers MUST be canonicalized by the resource-owning adapter. Path-based resources MUST defend against traversal, ambiguous encodings, case-folding differences, and symlink escapes. A request for one resource MUST NOT match a broader resource through string-prefix comparison alone.

The canonical request digest MUST cover every security-relevant field, including principal, capability, resource, action, purpose, constraints, and relevant context. Any material change creates a new request and requires a new decision/approval.

## 7. Capability and grant model

### 7.1 Capability vocabulary

Capabilities name actions, not roles. Examples:

- `project.inspect`
- `repository.file.read`
- `repository.file.write`
- `build.execute`
- `device.diagnostics.read`
- `device.settings.change`
- `app.install`
- `system.repair.propose`
- `system.repair.apply`
- `release.publish`
- `credential.use`

Capabilities MUST be registered and versioned. Wildcard capabilities SHOULD be prohibited for ordinary principals. Broad administrative capabilities require separate governance and should not be assigned to agents.

### 7.2 Grant fields

A grant MUST bind:

- grant ID and issuer;
- subject principal or narrowly defined principal class;
- capability;
- canonical resource and scope;
- allowed action/access level;
- purpose or purpose class;
- issue and expiry time;
- maximum uses and/or rate limits;
- contextual conditions;
- policy version;
- revocation handle.

Grants MUST be created only by a trusted authority after policy evaluation. AI agents and ordinary modules cannot issue grants. A grant does not override native OS denial.

### 7.3 Access levels

Use explicit action semantics such as `read`, `write`, `execute`, `administer`, and domain-specific operations. Do not assume that `write` implies `delete`, or that `read` implies export. Destructive actions should have distinct capabilities.

### 7.4 Quotas and consumption

Quota checks and use consumption MUST be atomic with authorization at the enforcement boundary. A failed operation's quota treatment must be defined per capability; retry behavior must use an idempotency key. Distributed deployments require a consistency strategy that prevents two concurrent requests from consuming the same single-use grant.

## 8. Policy evaluation

### 8.1 Evaluation inputs

The PDP evaluates:

- authenticated principal and session assurance;
- capability and requested action;
- canonical resource and ownership;
- declared purpose and permitted purpose;
- device/workload and execution context;
- risk tier and reversibility;
- grant status, time, quota, and revocation;
- approval state and approval digest;
- policy version and applicable native OS constraints.

### 8.2 Decision outcomes

The PDP MUST return a typed outcome:

- `PERMIT`: all required checks passed; PEP still validates decision at use time.
- `DENY`: policy or native constraint prohibits the operation.
- `REQUIRE_APPROVAL`: operation may proceed only after the exact approval flow completes.
- `STEP_UP_AUTHENTICATION`: stronger or recent authentication is required.
- `INDETERMINATE`: policy evaluation could not safely complete; enforcement treats this as denial.

The response SHOULD include a stable reason code, decision ID, request digest, policy version, issued-at, expiry, obligations, and a cryptographic integrity reference. Avoid returning sensitive policy internals to untrusted callers.

### 8.3 Conflict resolution

- Explicit deny overrides permit.
- More restrictive native OS controls always win.
- Missing policy is not permission.
- Ambiguous resource or identity resolution is denial.
- Policy precedence MUST be deterministic and documented.
- Emergency override, if ever introduced, requires a separately designed break-glass process, strong authentication, narrow scope, short expiry, dual control where practical, and mandatory audit. It MUST NOT be available to AI agents.

### 8.4 Re-evaluation

The PEP MUST revalidate at the moment of use, not only when a UI prompt is displayed. Long-running operations SHOULD be checked at defined checkpoints. Revocation, session expiry, policy change, or context change MUST stop or safely contain the operation where technically possible.

## 9. Consent and approval protocol

### 9.1 Required approval cases

At minimum, explicit approval is required for:

- writing to user-controlled project or repository content unless a narrowly scoped standing grant explicitly covers it;
- executing generated or downloaded code;
- installing packages or software with side effects;
- device access beyond ordinary app sandbox permissions;
- changing security settings, credentials, permission grants, or recovery state;
- applying repairs or modifying system files;
- deleting or overwriting data;
- publishing, deploying, or making content public;
- spending money or initiating financial actions;
- accessing personal or sensitive data.

Policy may require approval for lower-risk actions. Approval is never inferred from general project authorization.

### 9.2 Approval content

The approval screen MUST explain, in understandable language:

- the actor requesting the action;
- exact operation and target;
- data to be read, changed, or transmitted;
- purpose and reason;
- expected side effects;
- risk and reversibility;
- destination or recipients, if data leaves the device;
- duration and use count;
- available cancellation or rollback path.

### 9.3 Approval binding

An approval MUST be cryptographically bound to the canonical request digest, authenticated approver, target, capability, action, expiry, and single-use or explicitly limited use count.

Approvals MUST be non-transferable and non-replayable. A material change to the operation invalidates the approval. A boolean `approved: true` supplied by a client is never sufficient evidence.

Approval consumption MUST be atomic. A consumed approval cannot be reused, including after process restart or distributed retry. Store only the minimum evidence needed to validate and audit approval.

### 9.4 Approver authority

The approver must be authenticated and authorized for the target resource and risk tier. An agent cannot approve its own request. For particularly sensitive operations, require recent re-authentication, dual control, or an independent reviewer according to policy.

## 10. Operation Gateway and enforcement contract

### 10.1 Gateway responsibilities

The Operation Gateway is the mandatory route from NEXORA orchestration to protected adapters. It MUST:

1. authenticate the caller or accept only a trusted authenticated context;
2. validate and canonicalize the request;
3. resolve the target resource;
4. obtain a PDP decision;
5. complete approval and step-up flows when required;
6. revalidate decision, grant, quota, and revocation immediately before execution;
7. dispatch only to an allowlisted adapter for the requested capability;
8. enforce timeout, cancellation, resource, and output limits;
9. verify adapter result and required postconditions;
10. write decision and outcome audit events.

### 10.2 Adapter contract

Adapters MUST be capability-specific, narrowly scoped, versioned, and registered through trusted configuration. An adapter MUST NOT accept arbitrary command strings where a typed operation is possible.

An adapter receives a validated operation context, a constrained payload, and a decision reference. It MUST NOT be given broad credentials or ambient authority. Credentials are obtained through the Credential Vault for the exact destination and purpose, and should be passed as short-lived handles rather than exposed secret values.

### 10.3 Direct access and bypass prevention

No module may import or call privileged adapters directly. Build-time dependency rules and runtime access controls SHOULD enforce this architecture. Protected OS services must perform their own caller checks; a Gateway-only check in an ordinary app is insufficient.

### 10.4 Cancellation and postconditions

Long-running operations MUST support cancellation where feasible. Cancellation is not proof that side effects did not occur. The adapter must report its final state, and the Gateway must verify postconditions or record that verification was unavailable.

### 10.5 Idempotency

Operations with external or irreversible side effects MUST use idempotency keys or equivalent deduplication. Retries must not publish, charge, install, delete, or modify the same target twice unintentionally.

## 11. AOSP and Android integration requirements

The current repository's Node.js Permission Manager and Operation Gateway are domain prototypes. They are useful for contracts and tests, but they are **not** Android security boundaries and cannot prevent an app from using an independent OS API.

The future NEXORA OS implementation MUST:

- run security-critical authority in appropriately privileged, minimized system components;
- authenticate Binder callers using OS-provided caller identity and validate package/signing identity where applicable;
- integrate with Android permissions, AppOps, Package Manager, storage/network services, and other resource-owning services as appropriate;
- enforce policy at each protected resource boundary, not only in NEXORA UI or a shared library;
- preserve SELinux enforcing and use narrowly scoped SELinux domains and policy;
- preserve UID/GID sandboxing, seccomp, Verified Boot/AVB, encryption, and vendor/system boundaries;
- avoid granting ordinary apps broad platform or signature permissions merely to simplify integration;
- define failure behavior for service crash, restart, binder death, stale decisions, and upgrade;
- provide versioned system-service interfaces and compatibility tests;
- document any resource path that cannot be mediated and explicitly exclude it from claims of NSC protection.

A native service must not trust caller-provided package names, user IDs, process IDs, or permission claims when the OS can supply authenticated values.

### 11.1 Enforcement map

For every capability, maintain an enforcement map with:

| Field | Required description |
|---|---|
| Capability | Exact registered capability |
| Resource owner | OS service or adapter that owns the resource |
| Entry points | Every API/path capable of reaching the resource |
| PEP | Component performing enforcement |
| Native controls | Android permission, AppOps, SELinux, UID, etc. |
| Bypass analysis | Known alternate paths and how they are blocked |
| Tests | Positive, negative, concurrency, and failure tests |
| Limitations | Unmediated paths or device-specific gaps |

No capability is production-ready until all relevant entry points are mapped or explicitly excluded.

## 12. Credential Vault and key management

The Credential Vault stores or references secrets; it is not a general-purpose secret disclosure API.

- Prefer OS-backed keystore/TEE/StrongBox facilities when available and appropriate.
- Use envelope encryption and key separation for server-side stored secrets.
- Separate encryption, signing, audit-integrity, and release-signing keys.
- Apply least privilege, purpose binding, rotation, revocation, and access audit.
- Never commit private keys, production tokens, passwords, or recovery codes.
- Never place secret values in prompts, agent context, audit events, crash reports, or build logs.
- Return short-lived, destination-bound credential handles to adapters where possible.
- Define backup, restore, device-loss, compromise, and key-rotation procedures.
- Document when hardware-backed protection is unavailable; do not imply equivalent assurance.

## 13. Sandbox and untrusted execution

All generated code, downloaded code, plugins, build scripts, and untrusted dependencies MUST be treated as hostile until reviewed.

A sandbox profile MUST specify:

- filesystem view and writable paths;
- network policy (disabled by default);
- CPU, memory, disk, process, and wall-clock limits;
- allowed syscalls/capabilities and isolation mechanism;
- secrets and credential access (none by default);
- artifact/output limits;
- cancellation and cleanup behavior;
- logging and redaction rules.

On Linux/AOSP targets, use layered isolation appropriate to the threat: separate UID, SELinux domain, seccomp, namespaces/cgroups where supported, and disposable workspaces. A container alone is not a complete security boundary. Do not execute repository scripts during passive inspection.

## 14. Audit Ledger and privacy

### 14.1 Required event classes

The ledger MUST record:

- authentication/session creation, expiry, and revocation;
- grant issue, change, expiry, and revocation;
- policy version changes;
- authorization decisions, including denials and indeterminate outcomes;
- approval request, approval, rejection, expiry, and consumption;
- quota consumption and limit rejection;
- adapter dispatch, completion, failure, cancellation, and postcondition result;
- security configuration and enforcement-map changes.

### 14.2 Minimum event fields

Each event SHOULD contain:

- event ID and schema version;
- timestamp and monotonic sequence reference where available;
- request ID and decision ID;
- actor/principal reference and session reference;
- capability, canonical resource reference, and action;
- purpose category;
- risk tier;
- policy version;
- decision and stable reason code;
- approval/grant references (not bearer tokens);
- adapter and enforcement point;
- outcome, duration, and verification summary;
- integrity metadata.

### 14.3 Integrity and storage

The ledger SHOULD be append-only at the application interface. For stronger tamper evidence, use hash chaining or signed checkpoints with protected keys, and define checkpoint verification and recovery. Hash chaining alone does not prevent an attacker with storage and key control from rewriting the ledger; document the actual trust anchor.

Use access controls and separate write/read roles. Exported audit bundles should be integrity-verifiable and redact sensitive content. Do not log full prompts, file contents, credentials, tokens, or personal payloads by default.

### 14.4 Retention and user rights

Define retention periods by event class and jurisdiction before production collection. Provide authorized export and deletion/retention workflows consistent with legal obligations and security requirements. Security audit must not become unrestricted surveillance. Access to audit data is itself audited.

## 15. Failure behavior

| Failure | Required behavior |
|---|---|
| PDP unavailable or timeout | Deny protected operation |
| Identity cannot be verified | Deny |
| Approval invalid, expired, replayed, or mismatched | Deny |
| Policy missing or corrupt | Deny and raise operational alert |
| Revocation state unavailable | Deny sensitive operation; no stale permissive cache |
| Quota service unavailable | Deny operations requiring quota enforcement |
| Audit service unavailable | Deny high-impact operations; any narrowly permitted degraded mode must be pre-defined and bounded |
| Adapter missing or version mismatch | Do not dispatch |
| Adapter crash or timeout | Stop/contain, record failure when possible, verify side effects |
| Device/service restart mid-operation | Recover from durable operation state; never assume success |
| Clock uncertainty | Reject time-sensitive grants/approvals if validity cannot be established |

No cached permit may outlive its explicit validity window or revocation guarantees. Any degraded mode must be capability-specific, documented, tested, and deny-by-default.

## 16. Risk classification

Risk is classified by impact, sensitivity, scope, exposure, reversibility, and uncertainty. The caller's proposed tier is advisory; the trusted Risk Engine or policy owns the final classification.

| Tier | Meaning | Examples | Baseline control |
|---|---|---|---|
| R0 | Public, read-only, no private data | Public documentation | Authenticated service context and audit as appropriate |
| R1 | Scoped read of explicitly selected project data | Read selected repository files | Exact grant and resource scope |
| R2 | Reversible project mutation | Edit a file on a designated branch | Exact grant, preview/diff, explicit approval unless standing grant narrowly covers it, audit |
| R3 | Execution or sensitive device/system interaction | Run build scripts, install dependency, access device diagnostics | Isolated sandbox, explicit approval, strict limits and verification |
| R4 | High impact, sensitive, public, destructive, financial, or hard to reverse | Delete data, change security policy, publish release, deploy, spend money | Per-operation explicit approval, strong/recent authentication, additional controls or prohibition |

Unknown or disputed risk is escalated to the higher plausible tier. Risk cannot be lowered by an agent or adapter.

## 17. Threat model

### 17.1 Adversaries and failure sources

- malicious or compromised plugin/agent;
- prompt injection in repository, issue, web, or tool content;
- compromised application module or adapter;
- malicious dependency/build script;
- confused deputy with broader authority than the requester;
- stolen session or replayed approval;
- path traversal, symlink escape, resource aliasing;
- race between authorization and use (TOCTOU);
- audit tampering or secret leakage;
- service crash, stale cache, clock drift, or partial failure;
- compromised OS/kernel/vendor component.

### 17.2 Required mitigations

- authenticate principals at trusted boundaries;
- canonicalize and bind resource identifiers;
- revalidate authorization immediately before use;
- make approvals single-use and digest-bound;
- atomically consume quota and approval state;
- isolate generated and downloaded code;
- enforce policy at resource owners;
- use deny-by-default and fail-closed behavior;
- redact logs and minimize collected data;
- test alternate entry points and bypass attempts;
- maintain signed, reviewed policy changes and software provenance;
- document kernel/TEE/firmware compromise as a platform-level residual risk.

### 17.3 Residual risk

The NSC cannot independently protect a device whose trusted computing base is fully compromised. It cannot mediate an OS resource path that has not been integrated with a PEP. These limitations MUST be disclosed in product security claims.

## 18. Verification and test strategy

Tests MUST include unit, contract, integration, adversarial, concurrency, and failure-injection coverage.

Minimum cases:

1. no grant → denied and adapter not invoked;
2. exact active grant → permitted only for exact scope;
3. wrong principal, capability, resource, action, purpose, or device → denied;
4. expired grant/session/approval → denied;
5. approval digest mismatch → denied;
6. approval replay and concurrent double consumption → at most one success;
7. explicit deny conflicts with permit → denied;
8. native OS denial → denied even if NEXORA permits;
9. PDP timeout or unavailable revocation → denied;
10. quota exhaustion and concurrent requests → no over-consumption;
11. TOCTOU resource change between decision and execution → denied or safely revalidated;
12. path traversal and symlink escape → denied;
13. direct adapter invocation attempt → blocked by architecture/runtime boundary;
14. malformed/oversized request and unknown schema → denied;
15. adapter failure, timeout, cancellation, and partial side effect → accurately recorded and verified;
16. audit redaction covers nested secrets and sensitive payloads;
17. audit integrity verification detects modification relative to a protected checkpoint;
18. untrusted repository instructions cannot alter policy or authorize execution;
19. policy update is authenticated, versioned, reviewed, and auditable;
20. service restart does not restore consumed approvals or revoked grants.

The current Node.js tests cover a useful subset of grant matching, expiry, approval replay, gateway blocking, and basic secret redaction. They do not prove authenticated identity, durable atomic state, cryptographic approval, Android enforcement, distributed consistency, or tamper-resistant audit. Test results MUST state this distinction.

## 19. Versioning and compatibility

- All public/internal contracts MUST be versioned.
- Breaking changes require a new schema/API version and migration plan.
- Unknown critical fields or versions MUST be rejected rather than silently ignored.
- Policy changes are versioned independently from software releases.
- Grants and approvals MUST reference the policy and schema context under which they were issued.
- A downgrade MUST NOT reactivate revoked authority or replay consumed approvals.
- AOSP integration MUST maintain a compatibility matrix by Android release, device profile, and enforcement point.

## 20. Implementation roadmap and exit criteria

### Phase A — Prototype hardening (repository / Node.js)

- Define typed request, principal, grant, decision, approval, and audit contracts.
- Replace caller-asserted identity with an authenticated test boundary.
- Persist grant/approval/revocation state with atomic single-use semantics.
- Add canonical resource and request-digest handling.
- Add policy versioning, deny-overrides, quotas, and revocation.
- Harden Gateway adapter registration and failure behavior.
- Expand tests for replay, concurrency, malformed requests, TOCTOU simulations, and audit redaction.

**Exit:** reproducible tests prove the domain contract and that denied requests do not reach registered adapters. This is still not OS enforcement.

### Phase B — Security service design (AOSP)

- Select a pinned AOSP release and Cuttlefish target.
- Define system-service identity, Binder API, SELinux domains, and permissions.
- Produce the capability-to-enforcement map.
- Integrate one low-risk resource end-to-end.
- Test caller spoofing, direct API bypass, service crash, and native denial.

**Exit:** a demonstrable system-service PEP protects one real resource boundary without weakening native controls.

### Phase C — Platform integration

- Add resource-owner PEPs for selected services.
- Integrate Android permission/AppOps decisions and SELinux policy.
- Add protected consent UI, audit viewer, policy update controls, and recovery behavior.
- Run integration, compatibility, and security regression tests.

**Exit:** all claimed protected capabilities have mapped and tested entry points.

### Phase D — Production readiness

- Complete independent threat-model and code review.
- Establish key management, signing, rotation, incident response, retention, and vulnerability handling.
- Verify Verified Boot/AVB and OTA/rollback behavior for each supported product.
- Publish SBOM, provenance, limitations, and device support matrix.

**Exit:** security review accepts documented evidence for the exact product and version. No blanket universal-security claim.

## 21. Release acceptance gates

A release MUST NOT claim the NSC is production-ready until all applicable gates pass:

- [ ] All protected capabilities have an owner and enforcement map.
- [ ] Authenticated identity is derived from trusted boundaries.
- [ ] Default deny and deny-overrides are proven.
- [ ] No self-authorization path exists.
- [ ] Approval is human-authenticated, digest-bound, expiring, and replay-resistant.
- [ ] Grant, quota, and revocation operations are atomic where required.
- [ ] PEP revalidates at use time.
- [ ] Native Android/Linux controls remain enabled and effective.
- [ ] Direct bypass paths are tested.
- [ ] Failure behavior is fail-closed and exercised.
- [ ] Audit events are complete enough for accountability and redact secrets.
- [ ] Audit integrity claims match the actual trust anchor.
- [ ] Sandboxes enforce documented resource and network limits.
- [ ] Key management, rotation, recovery, and incident procedures exist.
- [ ] SBOM, provenance, security review, and compatibility evidence are available.
- [ ] Residual risks and unsupported devices/resources are disclosed.

## 22. Decisions required before implementation

The following are deliberately open and MUST be recorded as Architecture Decision Records before the corresponding implementation phase:

1. AOSP release and pinned manifest revision.
2. First Cuttlefish product target and build infrastructure.
3. System-service process boundary and minimum privilege model.
4. Binder API and authenticated caller representation.
5. Policy language/representation and policy update authority.
6. Durable state technology and transactional consistency model.
7. Cryptographic algorithms, key custody, hardware-backed availability, and rotation.
8. Audit storage, integrity anchor, retention, and export format.
9. Initial protected resource and complete enforcement map.
10. Approval UX, authentication assurance, and dual-control thresholds.
11. Degraded-mode policy for audit and revocation outages.
12. Security response, vulnerability disclosure, and recovery ownership.

## 23. Relationship to current repository

The existing `src/permission-manager.js`, `src/operation-gateway.js`, and `src/audit-log.js` are an initial in-process Node.js prototype. Their current behavior is useful as a testable domain baseline, but they lack several production requirements in this specification, including trusted identity, durable transactional grants, cryptographic approval, distributed revocation, and OS-level enforcement.

The implementation should evolve incrementally:

- preserve existing behavior where tests and review support it;
- add contracts and tests before replacing the prototype;
- keep the Node.js prototype clearly labeled as non-OS enforcement;
- introduce platform-specific PEPs only with an explicit threat model and enforcement map;
- do not grant the Android app broad privileges as a shortcut;
- do not claim that a security property exists until its enforcement and tests demonstrate it.

## 24. Reference material

Implementation work should use the official documentation applicable to the pinned platform version:

- Android architecture: https://source.android.com/docs/core/architecture
- Android application sandbox: https://source.android.com/docs/security/app-sandbox
- Android SELinux: https://source.android.com/docs/security/features/selinux
- Android security features: https://source.android.com/docs/security/features
- Android permissions: https://developer.android.com/guide/topics/permissions/overview
- Android AppOps APIs and platform source documentation, as applicable to the selected AOSP release
- Android Verified Boot: https://source.android.com/docs/security/features/verifiedboot
- Android Keystore system: https://developer.android.com/privacy-and-security/keystore

---

**Status statement:** This specification is a proposed engineering baseline for review. It is not evidence that the complete NEXORA Security Core has been implemented, that all Android resource paths are mediated, or that a NEXORA OS image is available.
