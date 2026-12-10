# NEXORA Worker Runtime — contract

This directory defines the worker boundary. No worker is considered installed or operational until it runs as a separately supervised process, authenticates to the control plane, registers its version/capabilities, emits heartbeats, and completes an integration-tested task.

## Worker responsibilities

- Authenticate using a worker-specific identity; never share a human token.
- Register a stable worker key, type, version, and declared capabilities.
- Claim only tasks compatible with its capabilities.
- Treat task payloads, repository files, logs, and model output as untrusted input.
- Re-check authorization through the Operation Gateway immediately before each privileged side effect.
- Use a lease and heartbeat; stop work if the lease is lost.
- Persist attempt state and bounded, redacted evidence.
- Make retries idempotent and bounded.
- Return structured results and artifact checksums.
- Never store credentials in task payloads, logs, source code, or generated reports.

## Initial worker types

| Type | First permitted scope |
|---|---|
| diagnostic | Read-only project and CI inspection |
| github | Read repository/workflow metadata; later branch/PR operations with authorization |
| android_build | Build/test in ephemeral sandbox; no release signing |
| database | Health checks and migrations only through approved migration role |
| repair | Prepare isolated patch proposals; never merge to main |
| test | Execute declared test suites and collect reports |
| monitoring | Heartbeats, queue age, service health |
| documentation | Generate docs and evidence summaries |

## Protocol

```json
{
  "protocol_version": "1",
  "worker_id": "uuid",
  "worker_type": "diagnostic",
  "version": "0.1.0",
  "capabilities": ["repository.inspect", "workflow.inspect"],
  "heartbeat_interval_seconds": 25
}
```

A task result contains `task_id`, `attempt_id`, `status`, `started_at`, `finished_at`, `summary`, `evidence_refs`, and optional `artifact_refs`. It must not include secrets or raw personal data.

## Lifecycle

`start -> authenticate -> register -> heartbeat -> claim -> authorize -> execute -> verify -> persist result -> heartbeat`

On shutdown, stop claiming work, finish or safely release the current lease, and mark the worker draining/offline. A crashed worker is detected by heartbeat expiry and recovered by the lease sweeper.

## Local development

The runtime implementation is not included in this architecture-only increment. The next increment must provide a runnable worker package, a fake adapter for tests, and PostgreSQL-backed integration tests before any worker is described as active.
