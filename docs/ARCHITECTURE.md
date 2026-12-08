# NEXORA Architecture

## Architectural goals

NEXORA is a modular engineering platform, not a single prompt-to-screen generator. It must support a progression from research and project planning to code generation, execution, testing, diagnosis, repair, recovery, and controlled distribution.

The architecture is technology-neutral at its core. Frameworks are selected per module and may change when evidence shows a better option. The first implementation should favor a small, testable core over premature microservices.

## Logical layers

### 1. Experience layer
- Mobile-first user interface and accessible web interface.
- Project workspace, task history, code/diff review, test reports, and consent screens.
- Future voice interaction and spatial/AR avatar are separate clients of the same governed core.

### 2. Intelligence layer
- Task planner and workflow orchestrator.
- Model/provider adapters for hosted and local models.
- Retrieval over project documentation and explicitly authorized files.
- Specialized agents: researcher, architect, developer, tester, diagnostician, repair planner, and reviewer.
- Agents propose actions; they do not receive implicit operating-system or account authority.

### 3. Governance layer
- Identity and session context.
- NEXORA Permission Manager (mandatory policy enforcement point).
- Consent and approval records.
- Resource scopes, quotas, expiration, and risk classification.
- Audit event service.
- Policy decisions must be enforced server-side or in the trusted execution boundary, not only in UI code.

### 4. Operation layer
- Operation Gateway as the only path to privileged actions.
- Sandboxed build/test workers.
- Read-only adapters before write-capable adapters.
- Adapters for repositories, files, package managers, build tools, devices, and deployment providers.
- Explicit allowlists, timeouts, resource limits, and output sanitization.

### 5. Engineering capabilities
- Code Intelligence: parse, index, map dependencies, explain, and propose diffs.
- App Builder: generate project structure, UI, APIs, persistence, and packaging.
- System Doctor: collect authorized diagnostics and produce evidence-backed findings.
- Repair Engine: propose minimal, reversible changes and verify them.
- Recovery Engine: support defined recovery procedures with clear prerequisites and limitations.
- Testing Lab: run automated quality and security checks.
- Interface Studio: design tokens, components, responsive layouts, and accessibility checks.

### 6. Data and observability
- Project metadata and versioned artifacts.
- Secrets stored separately from ordinary project data.
- Audit records append-only where practical.
- Logs redact tokens, passwords, personal data, and sensitive payloads.
- Retention and deletion policies documented before storing user data.

## Mandatory operation flow

1. Receive a typed operation request.
2. Resolve the actor, session, target resource, and purpose.
3. Classify impact and risk.
4. Ask Permission Manager for a decision.
5. Require informed user approval when policy says so.
6. Execute through Operation Gateway in the narrowest available sandbox.
7. Capture output and verify postconditions.
8. Record decision, approvals, execution metadata, and result in the audit trail.

No agent or plugin may call privileged adapters directly.

## Build strategy

Start as a modular monolith with explicit interfaces. Split components into separate services only when scale, isolation, or deployment requirements justify the cost. Keep domain contracts independent of the UI and AI provider.

Recommended initial engineering choices are hypotheses, not permanent commitments:
- TypeScript for shared application and orchestration code where appropriate.
- A lightweight web UI for the first operator console.
- A separately evaluated Android client and native bridge.
- Rust only where native integration, performance, or isolation materially benefits from it.
- SQLite for local prototypes and a migration path to a server database when multi-user requirements arrive.
- Provider-neutral interfaces for LLMs, storage, build tools, and repository hosting.

The existing repository should be inspected before selecting frameworks or replacing code. Do not adopt a stack merely because another builder uses it.

## Definition of done

A module is complete only when its contract, authorization requirements, threat cases, automated tests, failure behavior, audit events, and operational documentation are present. A generated UI or successful demo is not sufficient evidence of completion.
