# NEXORA Roadmap

This roadmap is ordered by dependency and risk, not by visual appeal. Dates are intentionally omitted until effort and implementation constraints are measured.

## Phase 0 — Foundation
- [x] Establish product principles and initial architecture.
- [x] Define mandatory Permission Manager and deny-by-default policy.
- [ ] Add architecture decision records and threat-model review.
- [ ] Choose initial runtime after inspecting repository state and target-device constraints.

## Phase 1 — Secure core
- [ ] Implement typed operation requests and policy decisions.
- [ ] Implement Permission Manager with allow, deny, approval-required, scope, expiry, and quota cases.
- [ ] Implement Operation Gateway; adapters inaccessible except through the gateway.
- [ ] Add append-only audit events and secret redaction.
- [ ] Add automated security tests for bypass, expiry, scope mismatch, and denial.

Exit gate: a test suite proves that unauthorized operations never execute.

## Phase 2 — Read-only engineering intelligence
- [ ] Repository and project inventory.
- [ ] File-type, dependency, and framework detection.
- [ ] Static code analysis and architecture summaries.
- [ ] Risk-aware explanation of findings with source evidence.
- [ ] No automatic script execution.

Exit gate: analyze a supplied project without modifying it and produce a reproducible report.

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

## Phase 6 — Web Studio
- [ ] Add read-only web-project inventory and framework detection.
- [ ] Add accessibility, performance, SEO, dependency, and security reports.
- [ ] Add reviewed templates and diff-based web project generation.
- [ ] Add isolated web builds/tests and browser validation through Operation Gateway.
- [ ] Add approval-gated deployment adapters, starting with GitHub Pages.
- [ ] Integrate a guided Web Studio workspace into NEXORA clients.

See [NEXORA Web Studio](WEB_STUDIO.md) for engineering standards, architecture, gates, and the LEONIDA pilot findings.

## Phase 7 — Advanced capabilities
- [ ] Local model support and provider routing.
- [ ] Broader operating-system and application diagnostics.
- [ ] Supported recovery workflows.
- [ ] Secure plugin/adapter ecosystem.
- [ ] Avatar, AR anchoring, and spatial interface experiments.

## Release discipline

Every phase produces a working, testable increment, documentation, known limitations, and a feedback path. No feature is called complete based only on generated code or a screenshot. Public releases require security review, license review, reproducible builds, and explicit release approval.
