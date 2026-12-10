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

### Explicitly detected gaps

- **Expiry/revocation after adapter start:** the current gateway authorizes once
  before calling the adapter. It does not cancel an already-running operation if
  a grant expires or is revoked while the adapter is executing. A production
  design needs a cancellation token/lease checked by cooperative adapters and,
  for privileged work, an execution supervisor that can terminate the worker.
- **Persistence and process isolation:** grants, approvals, consumed-approval
  markers, issued principals, and audit events are held in process memory. They
  do not survive restart and are not shared between processes. This lab does not
  claim to test durable persistence. Before production, use transactional storage,
  unique constraints/atomic consume for approvals, tenant-scoped records, and
  process-boundary authentication. Do not serialize the current opaque principal
  object and trust it in another process.
- **In-memory identity helper:** `RevocableIdentityBoundary` remains a test-only
  WeakSet wrapper. The new `PersistentIdentityBoundary` consults PostgreSQL for
  durable revocation, while principal issuance itself still depends on the
  configured trusted verifier and is not a cross-process credential format.

## Cancellation contract

The Operation Gateway now passes an `AbortSignal` to adapters and aborts it
when the caller cancels, the permission grant is revoked, or its authorization
lease expires. Adapters must cooperate with this signal. A non-cooperative
adapter may continue its side effects; the gateway cannot forcibly terminate
an arbitrary in-process function. Production privileged operations must run in
supervised, isolated workers that can be terminated.

## PostgreSQL durability contract

The lab includes a PostgreSQL schema and adapter for tenant-scoped identity
revocation, permission grants, one-time approvals, and audit events. Approval
consumption uses a single conditional UPDATE so two independent processes
cannot both consume the same approval. The transaction test checks that grant
revocation and its audit event roll back together.

GitHub Actions starts PostgreSQL 16 and runs the cross-process and restart tests.
When run without `DATABASE_URL`, PostgreSQL tests are skipped; that is not a
passing persistence validation. The in-memory managers are still used by the
basic unit contracts and are not transparently replaced by this adapter.

## Gate before Build Orchestrator / agents

Do not connect Build Orchestrator or agent workers until the latest workflow
passes, the PostgreSQL tests are confirmed non-skipped, cancellation semantics
are reviewed for non-cooperative work, and the durable store is wired behind a
single authorization interface with tenant isolation and authenticated
process identity.
