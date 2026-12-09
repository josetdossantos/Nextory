# NEXORA Build Orchestrator

Node.js 20+ service module. It is deliberately separate from the Android process.

## Implemented in this branch

- PostgreSQL migrations and durable storage for build requests, history, idempotency keys, approvals, audit events, webhook delivery IDs and artifact metadata.
- OIDC JWT validation against a remote JWKS, issuer/audience validation and an explicit subject allowlist. The identity provider must issue the trusted `build:request` and `build:approve` roles.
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
