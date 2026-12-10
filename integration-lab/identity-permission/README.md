# Identity + Permission integration sandbox

This is a disposable integration harness. It copies the current Identity Manager
from `feat/nexora-identity-manager` and the hardened Permission Manager,
Operation Gateway, and Audit Log from
`feat/nexora-permission-manager-owasp-hardening`.

It does not replace either source branch or alter production application code.

## Run

Requires Node.js 20 or newer:

```sh
node --test integration-lab/identity-permission/test
```

## Contract

1. The Identity Manager must mint the principal.
2. The adapter derives `actorId` only from that manager's trusted principal context.
3. Caller-supplied actor identity substitution is rejected.
4. Permission Manager remains deny-by-default and enforces actor/capability/resource/access scope.
5. Operation Gateway is the only route to the adapter.
6. Audit events are checked for secret redaction.

## Limits

These tests exercise in-process contracts only. They do not prove OS-backed identity,
cross-process authenticity, durable audit, concurrency safety, database transactions,
network authentication, or production deployment. The source Identity Manager's
issued-principal registry is process-local. Production integration requires a
trusted platform verifier and a transport boundary that cannot accept caller-forged
principal objects.

## Expanded contract coverage

The sandbox now also checks identity revocation, permission-grant revocation,
grant expiry before authorization, approval payload binding/replay, concurrent
reuse of one approval, and adapter exception containment.

### Current implementation status

- `PersistentPermissionManager` now implements the PermissionManager authorization
  contract using PostgreSQL. The Operation Gateway awaits this decision and
  returns `AUTHORIZATION_BACKEND_UNAVAILABLE` without calling an adapter if the
  database cannot authorize.
- `authorizeOperation` checks the active tenant-scoped grant and atomically
  consumes the operation-specific approval in one database transaction. The
  approval is bound to request ID, actor, capability, resource, access, purpose,
  risk, payload SHA-256 digest, expiry, and one-time consumption.
- `PersistentIdentityBoundary` checks durable principal revocation before the
  identity-bound Gateway can proceed. The in-process identity verifier still
  mints opaque principal handles; it is not a cross-process credential format.
- The Gateway polls persistent grant status while an operation is active. A
  database revocation or store failure aborts the operation signal.
- `IsolatedWorkerSupervisor` starts only allowlisted worker entrypoints in
  separate OS processes, restricts inherited environment variables, applies
  output/time limits, and kills the worker process group on cancellation or
  timeout. This is not yet a container/VM sandbox and does not impose CPU,
  memory, filesystem, or network policy.

### Remaining hardening

- Audit events can be persisted by the store adapter, but the current
  Operation Gateway still uses the injected in-process AuditLog in its
  integration tests. Durable audit delivery and fail-closed audit semantics
  must be wired and tested before production.
- A grant revocation poll has up to 100 ms detection latency. The database
  transaction prevents revocation racing between grant validation and approval
  consumption, but it does not retroactively undo external side effects.
- PostgreSQL migration versioning, connection pooling policy, database role
  separation, TLS, backup/restore, and production secret management remain
  deployment work.
- Worker process isolation is not equivalent to container isolation. Production
  execution still needs an OCI/runtime boundary, resource limits, filesystem
  allowlists, network egress policy, authenticated IPC, and supervisor recovery.
- Cross-process principal authentication remains outside this sandbox; never
  serialize and trust the current opaque in-memory principal object.

## Gate before Build Orchestrator / agents

Do not connect Build Orchestrator or agent workers until the latest workflow
passes, the PostgreSQL tests are confirmed non-skipped, cancellation semantics
are reviewed for non-cooperative work, and the durable store is wired behind a
single authorization interface with tenant isolation and authenticated
process identity.
