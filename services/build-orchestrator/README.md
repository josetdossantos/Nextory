# NEXORA Build Orchestrator

Node.js 20+ service module. It is deliberately separate from the Android process.

## Implemented in this branch

- PostgreSQL migrations and durable storage for build requests, history, idempotency keys, approvals, audit events, webhook delivery IDs and artifact metadata.
- OIDC JWT validation against a remote JWKS, issuer/audience validation and an explicit subject allowlist. The identity provider must issue the trusted `build:request` and `build:approve` roles. Dispatch also requires a currently active, unexpired per-user/project/target/ref grant in `build_permission_grants`; revocation is checked at execution time.
- Separate human approval; requester cannot approve their own request. Operation Gateway rechecks the persisted authorization before dispatch.
- GitHub App installation authentication, repository-restricted installation token, Actions permission only, workflow dispatch and status polling.
- HMAC-SHA256 webhook validation, delivery deduplication and run/ref/SHA/workflow correlation.
- GitHub artifact download with size caps and a restricted HTTPS redirect host.
- ZIP entry validation (path traversal, duplicate critical files, symlinks and expansion limits), APK package ID check and `apksigner verify`.
- Private S3-compatible object storage with server-side encryption and authenticated 60-second presigned download URLs.
- HTTP endpoints for build requests, approval, history, status, webhook and artifact download.

The Studio is not connected and no production credentials or cloud resources have been created.
 
## Run tests

From this directory:

```sh
npm test
npm run check
```

## Production deployment requirements

- Choose and configure a trusted OIDC issuer. Add only approved user subject IDs to the allowlist; issue `build:request` and `build:approve` roles only to authorized identities. Do not put a static API secret in the APK.
- Register/install a GitHub App on the Nextory repository only. Grant repository Contents read and Actions read/write; the service requests short-lived installation tokens with the minimum permission needed for each operation. Store its private key and the webhook secret in a secret manager.
- Provision PostgreSQL and run `npm run migrate` with a dedicated schema-migration role. The runtime DB role must not own schema objects and must not update/delete `build_audit`.
- Configure the S3 bucket with Block Public Access, encryption, a lifecycle rule and an IAM workload role limited to the artifact prefix. No static cloud keys in the application.
- Deploy behind HTTPS termination, rate limiting and request-size limits. Install Android Build Tools 35.0.0 on the worker host for `aapt` and `apksigner`.
- Generate and commit a package lockfile before production deployment. Run database-backed CI, real ZIP/APK verification tests, and an end-to-end test against a dedicated GitHub App installation.
- Configure the GitHub App webhook for `workflow_run` events and point it to `POST /v1/github/webhooks`. Configure the same secret in the service secret manager.
- Keep the Studio disconnected until the full integration test passes. No deployment, credentials, external accounts or paid infrastructure have been provisioned by this code change.

The sample environment file is a variable checklist only. Replace no values with production secrets in Git.

### Permission grant administration

The runtime service has no method or API to grant itself privileges. An administrator provisions a narrowly scoped row in `build_permission_grants` using a separate database administration identity, and revokes it when no longer needed. Database triggers automatically append immutable grant/revocation events to `build_audit`; grant scopes cannot be edited or deleted. The runtime database role receives SELECT-only access to this table. The service checks the live grant and the independent approval immediately before dispatch. Never grant broad wildcard project/ref scopes.
 
Example administrative grant (run only with the separate database administration identity):

```sql
INSERT INTO build_permission_grants
  (id, actor_id, capability, resource, project_id, target, git_ref, granted_by)
VALUES
  (gen_random_uuid(), 'OIDC_SUBJECT_ID', 'build:request', 'josetdossantos/Nextory',
   'nexora', 'android-debug', 'feat/ninja-shobu-0.2-world-combat-story', 'ADMIN_SUBJECT_ID');
```

Revoke by grant ID with `UPDATE build_permission_grants SET active=false, revoked_by='ADMIN_SUBJECT_ID', revoked_at=now() WHERE id='GRANT_UUID' AND active=true;`


### Runtime PostgreSQL privileges

Use a separate schema owner for migrations. Grant the runtime role only the operations the service needs (adapt role/database names during provisioning):

```sql
GRANT CONNECT ON DATABASE nexora_build TO nexora_runtime;
GRANT USAGE ON SCHEMA public TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON build_requests TO nexora_runtime;
GRANT SELECT, INSERT ON build_idempotency TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON build_approvals TO nexora_runtime;
GRANT INSERT ON github_webhook_deliveries TO nexora_runtime;
GRANT INSERT ON build_audit TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON build_artifacts TO nexora_runtime;
GRANT SELECT ON build_permission_grants TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON native_jobs TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON native_workers TO nexora_runtime;
GRANT SELECT, INSERT ON native_job_events TO nexora_runtime;
GRANT SELECT ON native_execution_policy_grants, native_execution_policy_grant_events TO nexora_runtime;
GRANT USAGE, SELECT ON SEQUENCE build_audit_sequence_seq TO nexora_runtime;
```

Do not grant the runtime role DELETE, DDL, ownership, or INSERT/UPDATE/DELETE on `build_permission_grants`. Do not grant UPDATE/DELETE on `native_job_events`; its trigger enforces append-only history. The migration identity and administrative grant identity must remain separate from the service runtime identity.


## Native execution scheduler — Phase A

Phase A adds the persistent queue and backend-neutral execution contract; it does **not** add a runnable native worker or claim native builds are available yet.

- `migrations/002_native_execution.sql`: tenant-scoped worker registry, immutable-commit job queue, idempotency, expiring leases and append-only job events.
- `src/native-execution.js`: strict job contract, allowlisted versioned templates, policy authorization before enqueue, worker lifecycle controls, opaque lease tokens and bounded completion reports.
- `src/native-execution-store.js`: PostgreSQL queue adapter using transactions and `FOR UPDATE SKIP LOCKED`, worker concurrency limits, tenant partitioning, heartbeat and expired-lease recovery.
- Templates currently declared: `node-test-v1`, `android-debug-v1`, `godot-check-v1`. Inputs are schema-limited; arbitrary shell commands are not accepted.
- A lease token is returned once to the worker and only its SHA-256 hash is persisted. Expired leases are requeued only while attempts remain; otherwise the job becomes timed out.
- `npm run migrate` applies both the existing control-plane schema and the native-execution schema. `MIGRATE_ON_START=true` applies both at service startup.

The scheduler is not yet exposed as public HTTP endpoints and is not wired to a worker authentication provider. Before any worker can register, poll, heartbeat or finish jobs, add workload identity (prefer mTLS or short-lived workload tokens), enforce tenant identity server-side, and connect the scheduler's authorization callback to the platform Policy Engine. Never trust a worker ID or tenant ID supplied by an unauthenticated client.

### Phase A boundary / remaining work

At the Phase A baseline there was no worker process or container isolation. Phase B now adds a Docker-backed Node.js worker prototype described below; it is not yet deployed or connected to the service. Scheduler loop deployment, authenticated worker endpoints, live-log persistence, cancellation signal delivery, artifact upload from native workers, and native job UI remain absent. The existing GitHub Actions adapter remains the only integrated build executor. PostgreSQL-backed queue integration tests and multi-worker race tests must pass before Phase A is accepted. Do not mark native execution implemented or production-ready based on the scheduler contract alone.

## Phase B — isolated Node.js worker prototype

```js
import { createNodeWorker, createDockerNodeSandbox } from "./src/node-worker.js";

const sandbox = createDockerNodeSandbox({
  image: process.env.NEXORA_NODE_RUNNER_IMAGE, // mandatory sha256-pinned image
  npmCacheDirectory: process.env.NEXORA_NPM_CACHE_DIR
});
const worker = createNodeWorker({
  worker: authenticatedWorkerIdentity,
  tenantId: authenticatedTenantId,
  scheduler: nativeExecutionScheduler,
  sourceProvider: immutableCommitSourceProvider,
  sandbox
});
await worker.start();
```

The worker prototype:
- Claims only `node-test-v1` jobs and requires npm plus a valid package script name.
- Requires the source provider to materialize the exact 40-character commit SHA into a fresh temporary directory. The source provider is an injected interface; a production GitHub App/archive adapter is not included yet.
- Runs in a disposable Docker container with network disabled, read-only root filesystem, non-root UID, dropped Linux capabilities, no-new-privileges, PID/memory/CPU limits, and writable temporary filesystems only.
- Requires the runner image to be pinned by sha256 digest and a trusted pre-populated npm cache. The cache is mounted read-only and copied into the container's temporary filesystem. `npm ci --offline --ignore-scripts` prevents dependency lifecycle scripts and network fetches; projects whose dependency tarballs are absent from the trusted cache fail closed.
- Emits bounded stdout/stderr and reports only a capped summary to the queue. Temporary source is removed after execution. Job lease heartbeats are renewed while the sandbox is running.
- Does not mount Docker socket, host credentials, repository write tokens, or database credentials into the build container.

The Dockerfile under `worker-images/node` is only a minimal runner image definition. Build and publish it separately using an official Node 20 base image pinned by digest; record the final image digest in worker deployment configuration. No image has been built, published, or deployed by this change.

**Not production-operational yet:** the worker is a library/process prototype, not wired into `main.js` or public HTTP endpoints. A trusted workload identity/mTLS provider, immutable GitHub source provider, trusted npm-cache prefetch service, container runtime host, worker supervisor/deployment, cancellation-to-container signal handling, live log persistence, and end-to-end tests are still required. Do not expose the worker registration/lease methods to unauthenticated clients. The worker's `worker` and `tenantId` values must come from verified workload identity, never request JSON.

The Node worker CI adds syntax and unit tests. Passing those tests alone does not prove Docker isolation on a production host or successful builds of real projects.


**Multi-tenant isolation warning:** ordinary Docker containers share the host kernel and are a prototype boundary, not the final hostile-code isolation guarantee for a free public platform. Production workers should run rootless and preferably under a stronger sandbox runtime such as gVisor or Kata Containers, with disposable worker hosts/VMs, patched kernels, per-tenant quotas and an independent control plane. Do not expose a shared Docker daemon to project code.


## Phase C — authenticated worker, immutable source and scheduler API

The first Node worker now has an integration path to the native scheduler. This is source code and configuration only; it has not been deployed or run against a live OIDC issuer, GitHub App installation, PostgreSQL instance or Docker host.

- `src/native-execution-server.js` exposes a separate internal API for enqueue, worker registration, heartbeat, lease and completion. The user API and worker API use distinct OIDC identity providers. The server derives actor, worker and tenant IDs from verified identity; IDs in request JSON are ignored.
- Worker subjects are explicitly mapped to fixed `workerId` and `tenantId` values in `NATIVE_WORKER_SUBJECT_BINDINGS_JSON`. Tokens must carry the `nexora:native-worker` role and are checked for issuer, audience, client, signature, expiry and a five-minute maximum age. The host workload identity agent must rotate the token file.
- `src/native-worker-client.js` reads a fresh workload token for each request. Run the separate process with `npm run worker:node`; it does not run inside the orchestrator API process.
- `src/github-source-provider.js` asks the GitHub App adapter to compare the requested commit SHA with the authorized ref (the commit must be reachable from that ref), then downloads the ZIP archive addressed by that SHA. Extraction accepts only regular files/directories after path, symlink, duplicate, entry-count and expansion-size checks. The initial adapter is intentionally allowlisted to `josetdossantos/Nextory`.
- The GitHub App uses separate short-lived installation tokens: `contents:read` for source archive retrieval, `actions:read` for run/artifact reads and `actions:write` only for workflow dispatch. The installation must be granted those exact repository permissions.
- `migrations/003_native_execution_policy.sql` adds tenant/project/actor/repository/ref/template-specific grants. Their scope is immutable; grants can only be revoked. Grant/revocation events are append-only. A separate governance/database administrator provisions grants; the runtime service has SELECT only.
- Set `NATIVE_EXECUTION_ENABLED=true` only after the OIDC issuer, subject bindings, database migration, GitHub App permissions, TLS ingress and worker host are configured. The native API listens on its own port and must be reachable only through authenticated TLS ingress/private networking.
- Submit a Node job to `POST /v1/native/jobs` with a full commit SHA, an `Idempotency-Key`, project ID, repository, ref, template `node-test-v1`, and input `{ "packageManager": "npm", "script": "test" }`. The signed user identity must include `native:execute` and a tenant claim. An active matching native execution grant is also required.
- The worker host needs a token-file agent, GitHub App secret delivery, a pinned runner image digest, a trusted pre-populated npm cache and Docker (rootless/strong sandbox runtime recommended). The token file and GitHub App key remain on the host and are never mounted into project containers.

Example grant provisioning (run only through the separate governance/database-admin identity; substitute real scoped values):
```sql
INSERT INTO native_execution_policy_grants
  (tenant_id, project_id, actor_id, repository, git_ref, template, granted_by)
VALUES
  ('tenant-example', 'project-example', 'OIDC_USER_SUBJECT',
   'josetdossantos/Nextory', 'feat/nexora-build-center-agent-manager',
   'node-test-v1', 'GOVERNANCE_ADMIN_SUBJECT');
```

Runtime database role must have SELECT on `native_execution_policy_grants` and no INSERT/UPDATE/DELETE on either grants or grant events. Keep the API port private; do not publish Docker daemon access. Ordinary Docker shares the host kernel and is not the final isolation boundary for arbitrary public workloads; use rootless execution plus gVisor/Kata or disposable VM workers before enabling untrusted public tenants.

### Current integration boundary

The source adapter is restricted to this repository, and the user identity provider still requires its configured subject allowlist. No worker token issuer/agent, secret manager integration, runner image, trusted npm-cache seeding service, container host, deployment manifest or real end-to-end environment is provisioned by these commits. The API and worker must not be enabled in production until CI, PostgreSQL integration tests, OIDC tests and a real isolated Node job all pass.


Native execution grants and their event history are provisioned/revoked only by a separate governance database identity. The runtime role receives read-only access; do not grant it write access to these two tables.


The native execution CI now builds a disposable Node runner image and includes an end-to-end test using a real PostgreSQL service, locally signed OIDC user/worker JWTs, the HTTP queue/lease/completion API, immutable-source ZIP extraction from a fixed test fixture, and an actual Docker sandbox process. It does not use live production OIDC credentials or a real GitHub App installation; those remain a separate deployment acceptance test.


## Workflow Manager — read-only phase (draft)

The isolated branch `feat/nexora-workflow-manager-readonly` adds read-only GitHub Actions visibility to the Build Orchestrator. These endpoints are not part of the stable NEXORA release until this draft PR is reviewed and merged.

- `GET /v1/workflows` lists the repository workflow catalog.
- `GET /v1/workflow-runs` lists runs, optionally filtered by workflow ID, branch or status.
- `GET /v1/workflow-runs/:id` returns a run summary.
- `GET /v1/workflow-runs/:id/jobs` lists jobs and step summaries.
- `GET /v1/workflow-jobs/:id/logs` returns a bounded log excerpt.

Catalog, run and job reads require the OIDC role `workflow:read`, an active `workflow:read` database grant, and an Operation Gateway authorization recheck. Log reads additionally require the separate `workflow:logs:read` OIDC role and database grant. Every successful read is written to the append-only build audit log. Log responses are truncated and common token/private-key patterns are redacted; this is defense in depth, not a guarantee that arbitrary application secrets never appear in logs.

A separate governance/database-admin identity provisions and revokes grants. Example:

```sql
INSERT INTO workflow_permission_grants
  (id, actor_id, capability, repository, granted_by)
VALUES
  (gen_random_uuid(), 'OIDC_USER_SUBJECT', 'workflow:read',
   'josetdossantos/Nextory', 'GOVERNANCE_ADMIN_SUBJECT');

INSERT INTO workflow_permission_grants
  (id, actor_id, capability, repository, granted_by)
VALUES
  (gen_random_uuid(), 'OIDC_USER_SUBJECT', 'workflow:logs:read',
   'josetdossantos/Nextory', 'GOVERNANCE_ADMIN_SUBJECT');
```

Use a runtime database role with SELECT-only access to `workflow_permission_grants`; it must not create, modify or delete grants. Revocation is an audited update setting `active=false`, `revoked_by` and `revoked_at`. Grant rows cannot be deleted or have their scope edited.

This phase deliberately adds no workflow dispatch, cancellation, rerun, approval or other mutating Actions operation. Those require separately scoped capabilities and a later reviewed phase. The GitHub App token used for these endpoints requests only `actions:read`.
