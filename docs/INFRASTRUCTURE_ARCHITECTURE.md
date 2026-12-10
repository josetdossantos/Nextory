# NEXORA Infrastructure 1.0 — architecture and delivery contract

## Status

This is the first implementation increment for the durable infrastructure foundation. It defines a PostgreSQL schema and worker execution contract. It does **not** provision a PostgreSQL server, deploy an API, install workers on a phone, or claim production readiness.

## Goals

- Replace process-only operational state with durable records.
- Keep planning, authorization, execution, and evidence separate.
- Support multiple workers without granting them broad credentials.
- Make task execution retryable and observable.
- Keep repair operations reversible and approval-gated.

## Components

1. **NEXORA Android client** — user interface only; communicates with an authenticated API. It never contains database credentials.
2. **NEXORA API/control plane** — authenticates actors, validates requests, calls Permission Manager and Operation Gateway, and writes task state.
3. **PostgreSQL** — source of truth for projects, workers, tasks, attempts, executions, permissions, approvals, diagnostics, repairs, tests, artifacts metadata, and audit events.
4. **Worker runtime** — independent server-side processes polling/claiming only compatible tasks. Android WorkManager may schedule bounded device-local work, but is not the server worker fleet.
5. **Build sandbox** — isolated ephemeral environment for repository checkout, Gradle, tests, and artifact generation.
6. **GitHub integration** — GitHub App with minimal repository/Actions permissions and short-lived installation tokens. Use branches and pull requests; do not push directly to main.
7. **Artifact storage** — object storage or GitHub Actions artifacts for APKs, logs, and reports. PostgreSQL stores metadata and SHA-256, not binary APK contents.

## Task lifecycle

`queued -> leased -> running -> succeeded | failed | cancelled | dead_letter`

- Every task has an idempotency key when it represents an externally retried request.
- A worker lease must expire so a crashed worker does not permanently hold a task.
- A worker heartbeat is separate from task status.
- A retry creates a new `task_attempts` row; it does not erase previous evidence.
- Exhausted tasks move to `dead_letter` and require diagnosis or explicit requeue.
- Workers must re-check authorization at execution time; queue membership is not authorization.

## Safe claim pattern

Use a short transaction and `FOR UPDATE SKIP LOCKED` to claim one eligible task. The exact SQL must be implemented and integration-tested in the worker service before production:

```sql
BEGIN;
WITH candidate AS (
  SELECT id
  FROM tasks
  WHERE status = 'queued'
    AND available_at <= now()
    AND attempts < max_attempts
  ORDER BY priority DESC, available_at, created_at
  FOR UPDATE SKIP LOCKED
  LIMIT 1
)
UPDATE tasks AS t
SET status = 'leased',
    assigned_worker_id = $1,
    attempts = attempts + 1,
    lease_expires_at = now() + interval '90 seconds',
    updated_at = now()
FROM candidate
WHERE t.id = candidate.id
RETURNING t.*;
COMMIT;
```

The worker must validate its registered capabilities and the task's required capabilities before execution. The task claim is coordination, not a permission grant.

## Retry and recovery

- Heartbeat every 20–30 seconds while holding a lease.
- Renew a lease only while the worker is healthy and still owns the task.
- A recovery sweeper finds expired leases and marks the attempt `lease_expired`.
- Requeue only if attempts remain; otherwise move to `dead_letter`.
- Use bounded exponential backoff with jitter.
- Make side-effecting adapters idempotent; never blindly replay a non-idempotent external write.
- Store bounded, redacted error summaries. Keep full logs in restricted artifact storage.

## Permission and approval boundary

Every privileged adapter call must pass through Permission Manager and Operation Gateway. Persisted grants/approvals require authenticated actor identity, policy version, expiry, revocation, and atomic single-use consumption. A database row alone is not proof of user consent. High-risk actions (security-core changes, release publication, destructive operations, credential changes) require explicit human approval.

## PostgreSQL operations

- PostgreSQL 15+ recommended for the first deployment target.
- Apply migrations using a dedicated migration role; runtime roles must not own schema objects.
- Separate API, worker, migration, and read-only reporting roles.
- Enforce TLS in transit and encrypted storage/backups at rest.
- Use connection pooling, statement timeouts, transaction timeouts, and bounded pool sizes.
- Back up with base backups plus WAL archiving/PITR according to an agreed RPO/RTO.
- Test restore procedures; an untested backup is not a recovery plan.
- Do not put secrets, access tokens, personal files, or raw device data in JSON payloads or audit events.

## GitHub integration

- Prefer a GitHub App over long-lived personal access tokens.
- Request only Contents, Pull requests, and Actions permissions actually needed.
- Use installation tokens with short lifetime; never commit credentials.
- Read repository and workflow state first; create a feature branch; run CI; open a draft PR.
- Never merge, publish a release, or change repository security settings autonomously.

## Build sandbox

- Ephemeral runner per job, no privileged Docker socket, no host home mount.
- Read-only source checkout until a repair branch workspace is created.
- Restrict network egress to approved package registries and GitHub endpoints.
- Pin JDK, Gradle Wrapper distribution/checksum, Android Gradle Plugin, SDK/build-tools, and actions by full commit SHA.
- Keep signing keys outside CI logs and repository; release signing is a separate approval-gated workflow.

## Delivery stages

1. **This increment:** schema, data ownership, worker contract, queue lifecycle and recovery design.
2. Add migration runner and PostgreSQL integration tests using an ephemeral PostgreSQL service in CI.
3. Implement authenticated API and durable permission/approval adapter.
4. Implement one read-only diagnostic worker and worker heartbeat.
5. Implement task claim/lease/retry/recovery worker.
6. Add sandboxed Gradle worker and artifact metadata.
7. Add GitHub App adapter and draft-PR repair workflow.
8. Add controlled self-repair with regression tests and rollback evidence.

## Acceptance criteria for the first operational milestone

- PostgreSQL service is provisioned outside the Android APK.
- Migrations apply from an empty database and are repeatable/versioned.
- Data survives API and worker restarts.
- Two workers can claim distinct tasks concurrently without duplicate claims.
- Expired leases recover safely.
- Denied operations never reach an adapter.
- Audit records are durable and redact secrets.
- A full backup can be restored in a test environment.
