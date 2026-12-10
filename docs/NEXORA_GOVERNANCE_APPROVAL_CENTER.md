# NEXORA Governance & Approval Center

Status: architecture and guarded Draft PR prototype. Not production-ready.

## Purpose

Provide one policy-governed path for consequential operations across GitHub and future integrations. The Android/Studio client may request and review operations; it must never hold provider credentials or execute privileged writes directly.

## Trust boundary and execution path

`Identity Provider -> Permission Manager -> Policy Engine -> Approval Center -> Operation Gateway -> Integration Adapter -> provider`

- **Identity Manager / Provider:** resolves the authenticated human, agent or service identity. API callers cannot choose their own role or elevate an actor by sending an `actorId`.
- **Permission Manager:** checks an explicit, expiring grant for actor + capability + resource + access.
- **Policy Engine:** applies repository/project allowlists, branch rules, environment, risk, required checks and operation-specific constraints.
- **Approval Center:** binds a human decision to one immutable payload digest, operation, repository, target refs and source commit. Requester and approver must differ.
- **Operation Gateway:** the only component allowed to call write-capable adapters. It rechecks identity, permission, policy, expiry, digest and current provider state immediately before execution.
- **Integration Adapter:** contains provider-specific API code and narrowly scoped credentials.
- **Audit Center:** append-only record of request, decision, policy result, execution attempt and provider result. Never store secrets or provider tokens.

A client-supplied role, approval flag, actor name or status is never proof of authorization. The production Identity Provider must supply the actor identity to server-side routes.

## Operation lifecycle

`draft -> pending -> approved | rejected | expired | revoked -> executing -> executed | failed`

- Every request has a unique ID, TTL and canonical SHA-256 digest.
- Approval is bound to the exact payload digest and is invalid after any payload/commit change.
- Self-approval is denied.
- Claims are single-use. Production claims must be transactional and concurrency-safe.
- The Gateway verifies the source ref still resolves to the approved commit before creating the PR.
- A provider response is not trusted until repository, base, head, head SHA and draft state are read back and verified.
- Failure or timeout must not silently retry a non-idempotent write. Reconcile provider state first.

## Capability matrix

| Operation | Capability | Access / risk | Separate approval |
| --- | --- | --- | --- |
| Read repository / CI | `github.repository.read`, `github.actions.read` | read / R1 | Grant |
| Request Draft PR | `github.pull_request.create_draft:request` | write / R2 | Human approval |
| Approve/reject Draft PR request | `github.pull_request.create_draft:approve` | approval decision | Authenticated reviewer, not requester |
| Revoke Draft PR request | `github.pull_request.create_draft:revoke` | control | Authorized actor |
| Execute Draft PR creation | `github.pull_request.create_draft:execute` | execute / R2 | Approved exact digest |
| Mark PR ready for review | `github.pull_request.ready:execute` | write / R2 | New request and approval |
| Merge PR | `github.pull_request.merge:execute` | execute / R3 | New, separate approval |
| Create GitHub Release | `github.release.create:execute` | execute / R3 | New, separate approval |
| Distribute internal APK | `app.distribution.internal:execute` | execute / R3 | New, separate approval |
| Publish production app | `app.publish.production:execute` | execute / R4 | New, explicit production approval |

These are capability identifiers and policy targets, not enabled integrations. Only Draft PR request lifecycle is prototyped. Merge, Release and app publication must remain unavailable until their own policies, adapters, readback verification, audit events and tests are implemented.

## Draft PR implementation boundary

Current code: `services/nexora-approval-center/src/approval-center.js`.

- Supports only `github.pull_request.create_draft`.
- Authorization callback is deny-by-default and must return exactly `true` for each capability.
- The operation is prepared and claimed by the module, but there is no GitHub adapter in this module and no remote write occurs.
- No API route or client UI is trusted to supply its own identity.
- Current in-memory Map is a prototype only: restart loses state and concurrent production workers are unsafe.

## Required production work before enabling writes

1. Trusted server-side Identity Provider integration and session validation.
2. PostgreSQL persistence, unique request IDs, transactional one-time claim and idempotency key.
3. Append-only audit persistence, redaction, retention policy and trace correlation.
4. Policy Engine and explicit project/repository/branch allowlists.
5. Authenticated API routes and Studio review UI showing the complete payload, commit and digest.
6. GitHub App adapter using installation-scoped, short-lived credentials stored server-side. Start with repository read and Pull Requests write only; do not grant Contents write, Administration, Actions or Secrets for Draft PR creation.
7. Immediately before create, fetch the head ref and verify its SHA; after create, fetch the PR and verify repository, base, head, commit and `draft=true`.
8. Webhook signature verification, delivery deduplication and periodic remote-state reconciliation.
9. Recovery for interrupted executions; no blind replay after uncertain network outcomes.
10. Security tests, integration tests against a dedicated test repository and CI evidence.

## Future Merge gate

Merge is a different operation and must not reuse Draft PR approval. Its request must bind PR number, repository, base branch, current head SHA, expected merge method and policy snapshot. Before execution, re-fetch PR and commits, confirm the approved SHA is still current, validate required checks/reviews/conflicts and branch policy, then require a new human approval. Re-read remote state immediately before merge and verify the final merge commit afterward. If anything changed, expire/invalidate the request.

## Release and publication gate

GitHub Release, internal APK distribution and production publication are separate capabilities. Each must bind the exact source commit, version, package/application ID, artifact SHA-256, signing identity (never the private key), destination and release notes. Validate artifact signature and provenance, then obtain approval for that exact artifact and destination. Production publication must require an explicit final approval and independent post-publication verification.

## Current validation status

A GitHub Actions workflow exists at `.github/workflows/nexora-approval-center.yml` and runs syntax checks plus the Approval Center test file on relevant pushes. A workflow definition is not evidence of a passing run; consult the run and job logs before claiming validation. The prototype has not been approved for production.

## Configurable governance: what can change

The approval rule is not hard-coded as an eternal product limitation. The owner can choose a policy mode per operation and resource:

- `blocked`: operation is not allowed.
- `per_operation`: each execution requires a new, operation-specific human approval.
- `standing_grant`: a trusted human administrator grants bounded automation for a precise operation/resource scope, with an expiry and maximum execution count. The policy engine can then authorize executions within those limits without asking for a new approval each time.

Policy changes use the separate `governance.policy.update` capability, require a meaningful reason, create a new revision and emit an audit event. The registry denies changes by default. An agent cannot grant itself authority merely by supplying an actor ID; production must inject the actor from the trusted Identity Provider and authorize the policy change through Permission Manager and Policy Engine.

This is how the product can support different owner choices without allowing silent self-escalation. The owner may choose per-action approval or bounded standing authorization for supported operations. A standing grant is not a blanket permission: it must be scoped, expire, have a use limit and be revalidated at execution. Changing a policy does not retroactively approve an already pending request; the Gateway must re-evaluate the current policy and invalidate requests whose approval context no longer matches.

## Policy registry prototype

`services/nexora-approval-center/src/governance-policy.js` implements a small in-memory policy registry with deny-by-default updates, versioned revisions, three policy modes, scoped standing grants, expiry, bounded execution counts and audit callbacks.

This is an architectural prototype, not production enforcement. It is not yet wired into the HTTP/API layer, trusted Identity Provider, PostgreSQL, the existing Operation Gateway or a GitHub adapter. The in-memory revision and use counter are not safe for multiple processes. Production must make policy revision checks and standing-grant consumption transactional, and protect the root governance-administrator identity and recovery path.
