# NEXORA Roadmap

This roadmap is ordered by dependency and risk, not by visual appeal. Dates are intentionally omitted until effort and implementation constraints are measured.

## Phase 0 — Foundation
- [x] Establish product principles and initial architecture.
- [x] Define mandatory Permission Manager and deny-by-default policy.
- [x] Record initial interactive-AI architecture decisions in `docs/AI_ARCHITECTURE_DECISIONS.md`.
- [ ] Complete product-owner approval and threat-model review.
- [ ] Choose initial runtime after inspecting repository state and target-device constraints.

## Phase 1 — Secure core
- [ ] Implement typed operation requests and policy decisions.
- [ ] Implement Permission Manager with allow, deny, approval-required, scope, expiry, and quota cases.
- [ ] Implement Operation Gateway; adapters inaccessible except through the gateway.
- [ ] Add append-only audit events and secret redaction.
- [ ] Add automated security tests for bypass, expiry, scope mismatch, and denial.

Exit gate: a test suite proves that unauthorized operations never execute. AI agents remain proposal-only until this gate passes.

## Phase 2 — Read-only engineering intelligence
- [ ] Repository and project inventory.
- [ ] File-type, dependency, and framework detection.
- [ ] Static code analysis and architecture summaries.
- [ ] Risk-aware explanation of findings with source evidence.
- [ ] No automatic script execution.
- [ ] Add model-assisted retrieval only behind the security core, with untrusted-content isolation and citation/provenance.

Exit gate: analyze a supplied project without modifying it and produce a reproducible report. This phase must not begin before Phase 1 passes.

## Phase 3 — Controlled app generation
- [ ] Template-driven project scaffolding.
- [ ] UI, data model, API, and test generation as separate steps.
- [ ] Diff preview and human review.
- [ ] Build in a sandbox with resource limits.
- [ ] Produce installable artifacts only after successful build and validation.

Exit gate: generate a small app, build it, run tests, and explain any unsupported requirements honestly.

## Phase 4 — Diagnosis and repair
- [ ] Diagnostic collectors with explicit permissions.
- [ ] Evidence-linked root-cause hypotheses.
- [ ] Repair plans with preconditions and expected effects.
- [ ] Reversible patch application and rollback.
- [ ] Post-repair verification.

Exit gate: demonstrate a controlled repair on a disposable test project, including a failed-repair rollback.

## Phase 5 — Android prototype
- [ ] Define minimum supported Android version and device constraints.
- [ ] Build a mobile-first client.
- [ ] Add local project workspace with user-selected folders only.
- [ ] Add voice interface behind explicit microphone permission.
- [ ] Validate APK installation and operation on physical devices.

## Phase 6 — Advanced capabilities
- [ ] Provider-neutral model routing and local inference only after device capability evaluation.
- [ ] Session and project memory with review, correction, isolation and deletion.
- [ ] Voice conversation with explicit microphone permission and visible state.
- [ ] Broader operating-system and application diagnostics.
- [ ] Supported recovery workflows.
- [ ] Secure plugin/adapter ecosystem.
- [ ] Avatar, AR anchoring, and spatial interface experiments.

## Interactive AI architecture

See:
- `docs/INTERACTIVE_AI_INTEGRATION.md` — assistant, agent roles, memory, provider routing, Android constraints and acceptance tests.
- `docs/AI_ARCHITECTURE_DECISIONS.md` — model authority boundary, approvals, hybrid inference, memory and security-core gate.

Fictional inspirations (Mushoku Tensei, The Rising of the Shield Hero, Shangri-La Frontier, Sword Art Online and That Time I Got Reincarnated as a Slime) are translated into original product principles. No protected story, character, artwork, dialogue or proprietary implementation is copied.

## Release discipline

Every phase produces a working, testable increment, documentation, known limitations, and a feedback path. No feature is called complete based only on generated code or a screenshot. Public releases require security review, license review, reproducible builds, and explicit release approval.
