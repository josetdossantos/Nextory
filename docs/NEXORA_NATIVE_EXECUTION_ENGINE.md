# NEXORA Native Execution Engine

Status: architecture proposal for the next Build Orchestrator evolution. This document does not claim that native workers are implemented or deployed.

## Objective

NEXORA must be able to create, schedule, execute, observe and validate builds and tests for its own code and for projects belonging to other tenants. GitHub Actions remains an optional execution adapter, not the platform's only execution engine.

The product surface is the NEXORA Build Center. The backend control plane is the Build Orchestrator. Work is executed by isolated, replaceable NEXORA Workers.

## Execution model

`Studio / API -> Identity Provider -> Tenant & Project Policy -> Build Queue -> Scheduler -> Operation Gateway -> Worker Lease -> Isolated Workspace -> Toolchain -> Test / Build -> Artifact Verification -> Private Artifact Store -> Audit & Results`

The control plane schedules and authorizes work; it does not execute untrusted project code inside the API process. A worker receives a short-lived, narrowly scoped lease for one job and reports signed/ authenticated status, logs and artifact metadata.

## Execution backends

Define a provider-neutral execution adapter:

- `native-worker`: NEXORA-managed ephemeral workers; the target long-term default.
- `github-actions`: current adapter and compatibility/fallback backend.
- `external-runner`: future tenant-managed runners for private networks or specialized hardware.

A project policy selects allowed backends. The scheduler records which backend and worker image executed every job. Backend selection must never bypass the same tenant, project, capability, approval, quota or audit policies.

## Worker lifecycle

1. Validate the requested repository, immutable commit SHA, project, target and tenant.
2. Authorize the actor and check project grants, quotas and any required approval.
3. Create a queued job with an idempotency key and immutable execution specification.
4. Scheduler leases the job to a compatible healthy worker using a short lease and heartbeat.
5. Worker creates a fresh ephemeral workspace, checks out only the approved repository and exact commit, and verifies the checkout SHA.
6. Execute only allowlisted job templates and toolchain images. Do not interpolate untrusted strings into shell commands.
7. Capture structured step status, bounded logs, timings, exit codes and resource usage.
8. Verify artifacts (format, size, checksum, package identity, signature/provenance where applicable).
9. Upload artifacts to private storage; issue short-lived, actor- and tenant-scoped download access.
10. Persist the terminal result and append audit events. Destroy the workspace and revoke the job lease.

Jobs must support cancellation, timeout, retry policy, heartbeat expiry, worker loss recovery and idempotent result reconciliation. A lost worker must not cause an unsafe duplicate external write.

## Isolation and security baseline

- Never execute repository code in the API/control-plane process.
- Use disposable VM or strongly isolated container workers. Untrusted multi-tenant builds should use a VM boundary; a plain shared process/container is not sufficient.
- Run as non-root, with read-only base images, per-job writable workspaces, CPU/memory/disk/time limits and no host Docker socket.
- Deny network egress by default. Add narrowly scoped allowlists for dependency mirrors and required services; block cloud metadata endpoints and private control-plane networks.
- Do not mount host credentials, signing keys, database credentials, GitHub App private keys or other tenants' data into build jobs.
- Repository checkout credentials must be short-lived and read-only, scoped to one repository/job, and revoked on lease completion.
- Signing and publication happen in separate trusted services after artifact verification and their own policy/approval gates; private signing keys never enter build workers.
- Redact secrets from logs and cap log size, artifact size, concurrency, duration and storage retention.
- Worker identity is authenticated independently. A job payload cannot choose its own tenant, privileges, worker identity or approval state.
- Every job, worker lease, policy decision, artifact and cancellation is auditable.

## Multi-tenant model

Each tenant owns projects, repositories, allowed refs, build templates, quotas, artifact visibility and permitted execution backends. The platform baseline is always intersected with tenant grants, actor capabilities and operation constraints. No tenant may inspect another tenant's source, logs, cache, artifacts, environment variables or job metadata.

Shared caches must be content-addressed and partitioned by tenant or proven-safe public inputs. Private cache entries must never cross tenant boundaries. Free access can use transparent fair-use quotas; payment cannot bypass isolation, audit or security controls.

## Initial supported templates

Start with explicit templates rather than arbitrary commands:

- Node.js: dependency install from a lockfile, syntax checks and tests.
- Android: Gradle Wrapper validation, unit tests, debug APK build and APK verification.
- Godot: headless import, project validation, automated tests where available, and Android export when the required export templates/SDK are installed.
- Artifact inspection: checksums, package ID, signature and provenance validation.

Every template pins toolchain versions and image digests. Project-specific custom commands require a reviewed template or an explicitly isolated advanced-runner policy.

## NEXORA self-hosting and bootstrap

NEXORA can use the native engine to build and test later versions of itself once a trusted worker pool is deployed. The first control plane and first worker image must be bootstrapped by an already trusted environment (for example, the current GitHub Actions workflow or an administrator-provisioned runner). This bootstrap dependency is normal and must be documented; it is not safe to claim that a platform can create its first trusted execution environment from nothing.

A safe migration is incremental:
1. Keep the existing GitHub Actions backend working.
2. Define the backend-neutral job contract, job state machine and scheduler.
3. Build a disposable native worker and run non-privileged tests on it.
4. Add Android and Godot pinned toolchain images and artifact verification.
5. Run the same commit and test suite on both backends and compare results.
6. Enable native execution for selected projects after security and reliability gates pass.
7. Make native execution the default only after sustained parity; keep GitHub Actions as a fallback.
8. Use NEXORA native workers to build NEXORA itself, with independent release approval and rollback.

## Required implementation phases

### Phase A — Job contract and scheduler
Persistent job model, queue, lease/heartbeat, state transitions, cancellation, timeout, idempotency, scheduler and backend adapter interface. Add unit and database concurrency tests.

### Phase B — Isolated worker MVP
Worker registration, authenticated polling/lease, ephemeral workspace, exact-SHA checkout, fixed Node.js test template, structured logs, resource limits and teardown. No secrets, signing or production publication.

### Phase C — Android and Godot workers
Immutable images with pinned JDK/Android SDK/Build Tools/Gradle and Godot/export templates. Build debug artifacts only; verify package ID, checksum and signature. Validate on emulator/device separately.

### Phase D — Studio Build Center
Create build/test jobs, select project/ref/commit/template/backend, stream logs, show queued/running/succeeded/failed/cancelled states, display evidence and download authorized artifacts.

### Phase E — Multi-tenant production hardening
VM isolation, quotas, abuse controls, network policy, cache partitioning, observability, disaster recovery, independent security review and operational runbooks.

## Acceptance criteria

- A job cannot run unless identity, tenant/project grants, policy, quota and any required approval pass.
- Worker executes the exact immutable commit requested; mismatch fails closed.
- Two tenants cannot access each other's workspaces, caches, logs or artifacts.
- Worker crash, duplicate delivery and scheduler restart do not produce duplicate unsafe side effects.
- Cancellation and timeout reliably terminate the job and destroy its workspace.
- Logs and artifacts are size-limited, redacted and access-controlled.
- Artifact checksum and verification results are persisted and visible in Studio.
- The same test suite can run through native-worker and GitHub Actions adapters with comparable structured results.
- No build worker can merge code, create releases, publish apps, access signing keys or modify platform policy.
- CI evidence and integration tests exist before native execution is declared production-ready.

## Current boundary

The existing `services/build-orchestrator` is a persistent, approval-aware control plane prototype that dispatches the Android workflow to GitHub Actions and retrieves/verifies artifacts. Its README explicitly states that Studio is not connected and that no production credentials or cloud resources have been provisioned. It is not yet a native worker scheduler or an in-platform build environment. This proposal defines that missing layer without misrepresenting the current implementation.
