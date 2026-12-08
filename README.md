# NEXORA

**NEXORA is an extensible software engineering and system-care platform.** Its purpose is to help people understand, build, test, diagnose, repair, and recover software through auditable, permission-controlled workflows.

This repository begins with the architecture and safety foundation. It is intentionally not presented as a finished product.

## Product principles

1. **Real functionality over mockups.** A screen is not a feature until its behavior, data flow, error handling, and tests are implemented.
2. **Permission before action.** Every capability that reads, writes, executes, repairs, installs, publishes, or accesses a resource must pass through the NEXORA Permission Manager.
3. **Deny by default.** Missing, ambiguous, expired, or insufficient authorization means no operation.
4. **Human approval for consequential actions.** Destructive changes, external publication, deployments, purchases, access to personal data, and irreversible operations require explicit, informed approval.
5. **Least privilege and isolation.** Modules receive only the permissions and resources needed for the current task.
6. **Evidence-based engineering.** Generated code must be inspected, tested, and validated; AI confidence is not proof of correctness.
7. **Modular and replaceable.** Models, runtimes, storage, builders, and integrations must be replaceable behind documented interfaces.
8. **Privacy and transparency.** Explain what data is accessed, why, where it goes, and how long it is retained.

## Core architecture

- **NEXORA Intelligence:** planning, research, task decomposition, model routing, and project context.
- **NEXORA Permission Manager (mandatory):** identity, authorization policies, consent, scopes, quotas, isolation, and audit decisions.
- **Operation Gateway:** the only route from modules to privileged operations and external integrations.
- **Code Intelligence:** repository inspection, code understanding, dependency analysis, and change proposals.
- **App Builder:** project scaffolding, UI, backend, data models, APIs, and packaging.
- **System Doctor:** diagnostics, health checks, logs, and root-cause hypotheses.
- **Repair Engine:** reversible, staged repairs with preconditions, backups where applicable, rollback plans, and verification.
- **Recovery Engine:** recovery workflows for supported data and software states; never promise recovery where evidence does not support it.
- **Testing Lab:** unit, integration, security, compatibility, accessibility, and device tests.
- **Interface Studio:** design systems, responsive interfaces, and accessibility.
- **Runtime & Distribution:** controlled builds, Android packaging, signing boundaries, release artifacts, and deployment workflows.
- **Observability & Audit:** structured events, provenance, operation history, and diagnostics without leaking secrets.

## Mandatory operation lifecycle

`request → identify actor and resource → classify risk → authorize scope → obtain consent if required → execute in sandbox/gateway → verify result → record audit event`

No module may bypass this lifecycle. Denial is the safe outcome when authorization or evidence is insufficient.

## Initial delivery sequence

1. Architecture, threat model, permission model, and acceptance criteria.
2. Minimal permission manager and operation gateway with deny-by-default tests.
3. Read-only repository inspector and project analyzer.
4. Sandboxed project generator with a small, reproducible template.
5. Automated test runner and build verification.
6. Controlled repair proposals with diff preview, explicit approval, and rollback.
7. Android prototype and device validation.
8. Additional operating-system, application, recovery, voice, local-AI, and spatial/AR capabilities.

## Quality gates

A capability is not considered complete until it has:
- documented inputs, outputs, permissions, and failure modes;
- automated tests for allowed and denied paths;
- safe handling of secrets and untrusted input;
- observable execution and an audit trail;
- reproducible build/test instructions;
- a clear rollback or recovery strategy where changes are made.

## Status

**Foundation / architecture stage.** This repository does not yet claim to contain a working app builder, system repair engine, recovery engine, or installable Android application. Those will be delivered incrementally and validated with real tests.

See [Architecture](docs/ARCHITECTURE.md), [Security model](docs/SECURITY.md), and [Roadmap](docs/ROADMAP.md).
