# NEXORA

**NEXORA is an extensible software engineering and system-care platform.** Its purpose is to help people understand, build, test, diagnose, repair, and recover software through auditable, permission-controlled workflows.

This repository contains the initial architecture, a small executable security core, and two independent Android Kotlin/WebView prototypes: NEXORA and Ninja Shobu. They are development prototypes, not finished products.

## Product principles

1. **Real functionality over mockups.** A screen is not a feature until its behavior, data flow, error handling, and tests are implemented.
2. **Permission before action.** Every capability that reads, writes, executes, repairs, installs, publishes, or accesses a resource must pass through the NEXORA Permission Manager.
3. **Deny by default.** Missing, ambiguous, expired, or insufficient authorization means no operation.
4. **Human approval for consequential actions.** Destructive changes, external publication, deployments, purchases, access to personal data, and irreversible operations require explicit, informed approval.
5. **Least privilege and isolation.** Modules receive only the permissions and resources needed for the current task.
6. **Evidence-based engineering.** Generated code must be inspected, tested, and validated; AI confidence is not proof of correctness.
7. **Modular and replaceable.** Models, runtimes, storage, builders, and integrations must be replaceable behind documented interfaces.
8. **Privacy and transparency.** Explain what data is accessed, why, where it goes, and how long it is retained.

## Implemented in the first prototype

- **PermissionManager:** exact actor/capability/resource/access grants, expiration, deny-by-default decisions, and one-time operation-specific approval records.
- **OperationGateway:** routes capability calls through the permission decision before an adapter can execute.
- **AuditLog:** records outcomes and redacts common secret-like field names.
- **Automated tests:** cover denied access, scope mismatch, expiry, approval requirements, approval replay, adapter blocking, successful gateway execution, and audit redaction.

The approval records in this prototype are trusted in-process inputs. They are **not** yet backed by an authenticated user interface, signed approval service, durable storage, or a production identity system. Do not expose these classes as a security boundary to untrusted callers.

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

## Run locally

Requires Node.js 20 or newer. The initial core uses only Node.js built-in modules.

```bash
npm test
npm run check
```

GitHub Actions CI is configured in `.github/workflows/ci.yml`. A workflow run must be observed as completed before claiming hosted CI has passed.

## Delivery sequence

1. Harden the permission manager with authenticated identity, trusted approval issuance, persistence, policy versioning, and security tests.
2. Add a read-only repository inspector and project analyzer.
3. Add a sandboxed project generator with reproducible templates.
4. Add build and test orchestration with resource limits.
5. Add controlled repair proposals with diff preview, explicit approval, and rollback.
6. Build and validate an Android prototype on physical devices.
7. Expand to supported operating-system, application, recovery, voice, local-AI, and spatial/AR capabilities.

## Quality gates

A capability is not considered complete until it has documented contracts, authorization requirements, automated tests for allowed and denied paths, safe handling of secrets and untrusted input, an audit trail, reproducible build/test instructions, and a rollback strategy where changes are made.

## Current limitations

The repository does not yet contain a production app builder, system repair engine, recovery engine, durable permission database, authenticated consent UI, or sandboxed execution service. Two independent Android Kotlin/WebView prototypes are included: NEXORA (`:app`) and Ninja Shobu (`:ninja-shobu`). Their debug APKs still require successful CI build verification and physical-device testing. Ninja Shobu's current game presentation remains a 2D prototype; the planned detailed 3D action-RPG presentation is not yet implemented. The current in-memory core is a first implementation to test and harden, not a claim of production security.

See [Architecture](docs/ARCHITECTURE.md), [Security model](docs/SECURITY.md), and [Roadmap](docs/ROADMAP.md).


## NEXORA Studio prototype

The Android app now includes an initial Studio / Build Center screen for selecting NEXORA or Ninja Shobu Godot and preparing a structured, audited build request. In this prototype, the request is shared through Android's native chooser; it does **not** yet dispatch a remote build or compile an APK from inside the app. The secure Build Orchestrator, remote artifact retrieval, project analyzer, and local on-device build runtime remain future implementation stages. See [NEXORA Studio prototype](docs/NEXORA_STUDIO_PROTOTYPE.md).

## Android prototype

See [Android build instructions](docs/ANDROID_BUILD.md). Both Android apps are built with JDK 17, Android Gradle Plugin 8.7.3, Kotlin 2.0.21, Android SDK 35, and a Gradle 8.9 Wrapper bootstrapped in CI. Their debug APKs are uploaded as GitHub Actions artifacts for device testing; they are not Play Store releases.
