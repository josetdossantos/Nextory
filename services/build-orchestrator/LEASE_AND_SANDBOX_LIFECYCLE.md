# Node Worker — lease and sandbox lifecycle contract (proposal)

Status: **contract proposal; not implemented or integration-verified**.

This document defines the minimum scheduler/worker boundary required before the Node worker can be considered safe to run jobs. It is deliberately explicit so the worker adapter is not allowed to infer lease semantics from an opaque token or from heartbeat timing.

## 1. Lease acquisition and fencing

A successful `leaseNext({ workerId, tenantId, template })` must return:
- `id`, `template`, immutable `commitSha`, and a non-empty opaque `leaseToken`;
- a lease expiry or server-issued lease generation/fencing value, if the scheduler uses one;
- any bounded execution timeout and validated job input.

The scheduler is authoritative for lease ownership. The worker must not manufacture, extend, or locally assume ownership.

Every lease-scoped scheduler operation (`heartbeat` and `finish`) must validate the exact tuple `tenantId + jobId + workerId + leaseToken` (or a monotonically increasing fencing generation) atomically with the state transition. A stale token/generation must be rejected without changing job state. Token comparison and the state update must be one atomic scheduler operation; checking ownership separately is insufficient.

A successful heartbeat means the scheduler has extended/confirmed the current lease. A rejected heartbeat, explicit lease-lost response, or inability to confirm lease before the configured safety deadline means ownership is lost. Transient transport errors are not proof of lease loss by themselves, but the worker must stop before its locally configured lease-safety deadline if it cannot re-confirm ownership. The actual lease duration and safety margin must be part of the scheduler contract, not guessed by the adapter.

## 2. Worker cancellation semantics

The worker creates one AbortController per leased job. The signal is passed to source materialization and sandbox execution. On confirmed lease loss or expiry of the heartbeat safety deadline, the worker:
1. aborts materialization/execution;
2. requests sandbox termination and awaits its completion;
3. does not call `finish` with the stale lease token;
4. emits a bounded, secret-free diagnostic and returns a distinct `lease_lost` result.

The scheduler remains responsible for requeue/recovery after lease expiry. The worker must not report success/failure for a lease it no longer owns. Worker shutdown signal is distinct from lease-loss cancellation and must also be propagated.

## 3. Container identity and timeout termination

The Docker adapter must create a unique container identity before execution (for example, a generated container name or cidfile) and retain it for the full run. The process wrapper's exit is not proof that the container stopped.

On timeout, abort, or Docker CLI transport failure, the adapter must:
1. issue an explicit force-removal/termination operation against that exact container identity;
2. await the Docker command's completion;
3. verify the container is absent or in a terminal state using an inspect/list operation;
4. return a termination-confirmed result only after verification succeeds.

If termination cannot be confirmed, reject with a distinct cleanup/containment error. Do not silently convert it to an ordinary timeout result. Keep `--rm` as secondary cleanup, not the sole guarantee. The Docker daemon itself remains a trusted boundary and requires separate isolation review.

## 4. Required regression tests

Scheduler/worker tests:
- heartbeat rejection while materialization is pending aborts materialization and never starts the sandbox;
- heartbeat rejection while sandbox is pending aborts the sandbox and never calls `finish`;
- a heartbeat transport failure that is recovered before the safety deadline does not falsely lose the lease;
- failure to re-confirm by the safety deadline cancels the job and suppresses stale `finish`;
- stale token/fencing generation is rejected atomically by a scheduler contract test;
- worker shutdown aborts active work and waits for cleanup.

Docker adapter tests (using a controllable fake Docker CLI):
- timeout invokes termination for the exact created container;
- successful termination is followed by an inspect/list confirmation of absence/terminal state;
- CLI process exit without container termination is treated as cleanup failure;
- termination command failure or inspect uncertainty is surfaced as unconfirmed cleanup;
- abort and timeout races issue cleanup at most once and settle deterministically;
- container identity cannot be injected through untrusted job input.

## 5. Acceptance gates and remaining integration evidence

This proposal cannot establish the scheduler's real semantics. Before implementation is accepted, inspect the actual scheduler implementation and prove:
- lease duration, renewal cadence, and expiry behavior;
- atomic stale-token/fencing enforcement on heartbeat and finish;
- retry/requeue behavior after lease expiry;
- tenant scoping and authorization for all lease operations.

Then implement the worker and Docker adapter against that verified contract, add the regression tests above, run the relevant CI on the new HEAD, and perform integration tests with a real isolated Docker daemon. Document daemon isolation, seccomp/AppArmor, disk quotas, image provenance, workspace cleanup, and tenant isolation limitations separately.

**Current status:** the present worker still logs heartbeat failures without cancelling work, calls `finish` after the work path, and kills only the Docker CLI on timeout. The existing unit suite does not prove lease-loss cancellation, stale-finish suppression, or confirmed container termination. This document is a design gate, not evidence that those defects are fixed.
