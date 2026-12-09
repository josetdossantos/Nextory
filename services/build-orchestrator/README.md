# NEXORA Build Orchestrator

Node.js 20+ service module. It is deliberately separate from the Android process.

## Current implementation

- Deny-by-default identity and Permission Manager ports.
- Operation Gateway is mandatory before GitHub dispatch.
- Fixed repository, workflow, project, target and ref allowlists.
- Server-generated request UUID; caller-supplied idempotency key is scoped to the authenticated actor.
- GitHub dispatch, status-recovery and audit adapters are injected.
- GitHub webhook HMAC-SHA256 validation over the exact raw request body and delivery deduplication.
- Artifact manifest and SHA-256 checks before an injected archive/package/signature verifier can accept an APK.
- Minimal HTTP endpoints for health, build request, status and GitHub webhook.

## Run tests

From this directory:

```sh
npm test
npm run check
```

## Production adapters still required

This module is a tested coordination core, not a live GitHub integration or deployed service. Production must supply:

1. Identity provider with revocation/session expiry and TLS termination.
2. Permission Manager policy backed by durable consent/approval records.
3. Operation Gateway with execution-time policy recheck.
4. GitHub App token provider issuing short-lived installation tokens limited to this repository and Actions permissions.
5. GitHub REST adapter for workflow dispatch and run status.
6. Durable database for requests, idempotency keys, audit and webhook delivery IDs.
7. Webhook secret from a secret manager.
8. Artifact adapter that downloads only the artifact belonging to the exact workflow run, safely inspects ZIP entries (reject absolute paths, traversal and symlinks), checks APK package ID, verifies Android signing certificate and optionally provenance attestations.
9. Private artifact storage and authenticated, short-lived download/streaming endpoint.

No PAT, GitHub App private key, webhook secret, production keystore or deployment credential belongs in this repository or the Android APK. The in-memory store in this first slice is intentionally not production persistent. Do not connect the Studio UI until the production adapters and end-to-end tests are complete.
