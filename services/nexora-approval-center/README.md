# NEXORA Approval Center — Draft Pull Request workflow

This is an isolated, in-memory reference implementation of the first governed GitHub write operation. It is **not connected to GitHub** and does not create branches, pull requests, or perform network requests.

## First supported operation

`github.pull_request.create_draft`

The request is bound to an exact repository, base branch, head branch, 40-character source commit SHA, title, and body. A SHA-256 digest is calculated from a canonical representation of that payload.

## Lifecycle

1. An authenticated requester submits a Draft PR request. It enters `pending`.
2. The Studio displays the repository, refs, exact commit, title/body and digest for review.
3. A different authenticated human approves or rejects the request. Self-approval is denied.
4. Approval is valid only for the exact digest and expires after the configured TTL.
5. The authenticated Operation Gateway rechecks identity, policy, expiry and digest, then claims the operation once.
6. A GitHub adapter may create the PR with `draft: true`. The returned PR number/URL, draft flag and head SHA must match the approved operation before it is recorded as `executed`.
7. A changed commit requires a new request and a new approval.

Revocation is supported before execution. Rejected, expired, revoked, failed and executed requests cannot be reused.

## API in this prototype

- `createApprovalCenter({ authorize })` — deny-all unless an authorization policy is injected.\n- `requestDraftPullRequest(input)`
- `approve({ requestId, approverId, expectedDigest })`
- `reject({ requestId, actorId, reason })`
- `revoke({ requestId, actorId, reason })`
- `claimApprovedOperation({ requestId, executorId, expectedDigest })`
- `completeExecution(result)` / `failExecution(result)`
- `getRequest({ requestId })` / `listRequests()`

The module defaults to deny-all. Its injected synchronous `authorize({ actorId, capability, repository })` policy must return exactly `true` for each capability (request, approve, revoke, execute). Production routes must derive actor IDs from the trusted NEXORA Identity Provider and implement this callback through Permission Manager/Policy Engine; never accept client-supplied roles or trust an actor ID by itself.

## Security requirements before enabling a GitHub adapter

- Route every write through Permission Manager + Policy Engine + Operation Gateway.
- Require an explicit project/repository allowlist and branch policy; deny arbitrary repositories and refs by default.
- Keep GitHub App credentials server-side in a secret manager. Never put credentials in the Android app, source repository, request payload or audit record.
- Give the GitHub App only Pull Requests: write and Contents: read permissions, scoped to the selected repository. Do not grant Actions, Administration, Secrets or Contents: write for this first operation.
- The adapter must re-fetch the approved head ref and verify it still resolves to the approved SHA immediately before PR creation.
- Use GitHub's create-pull-request API with `draft: true`; verify returned repository, base, head, head SHA and draft state.
- Add durable PostgreSQL storage, transactional single-use claims, unique request/idempotency constraints, append-only audit events and recovery for interrupted `executing` requests before production.
- Protect the GitHub webhook endpoint with signature verification and delivery deduplication. Reconcile remote PR state instead of trusting client callbacks.
- Do not treat a GitHub PR being created as merge or release permission. Those are separate capabilities and separate approval flows.

## Run tests

From repository root:

```sh
node --test test/approval-center.test.js
node --check services/nexora-approval-center/src/approval-center.js
```

## Current limitations

The in-memory store loses requests on restart and is not safe for concurrent production workers. No HTTP routes, Studio UI, identity integration, GitHub adapter, webhook, PostgreSQL persistence, or CI result is included yet. This change creates the typed authorization lifecycle and tests only; it does not perform a GitHub operation.
