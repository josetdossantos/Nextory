# NEXORA Remote Build Orchestrator

This is a separately deployed Node 20 service. It is not part of the Android APK and is not active until an operator provisions secrets, creates the database table, configures a GitHub App, and deploys it.

## Security boundary

- The APK receives only a short-lived NEXORA access token. It never receives a GitHub token, GitHub App private key, Supabase service-role key, or release keystore.
- The API accepts only the two allowlisted project IDs, the pinned repository, one branch, one workflow, and the `android-debug` target.
- A request must include an explicit consent receipt and an idempotency key.
- The backend compares the supplied commit SHA with the current allowlisted branch head before dispatching.
- The workflow checks out the exact commit SHA supplied as an input.
- GitHub App installation tokens are short-lived and cached only in backend memory.
- The database service-role key is backend-only. RLS is enabled; client access must not be granted.
- Access tokens are HMAC-SHA256 JWTs provisioned by a trusted identity service or operator. This service intentionally has no token-issuing endpoint.

## Required GitHub App permissions

Install the App only on `josetdossantos/Nextory`. Grant repository permissions:
- Contents: Read-only
- Actions: Read and write

Do not grant Administration, Secrets, or Contents write. Do not expose the App private key to Actions jobs.

## Provisioning

1. Create the GitHub App and install it only on the target repository.
2. Configure the required Actions/Contents permissions and record App ID, installation ID, and private key in the backend secret manager.
3. Create a private Supabase project and run `schema.sql`. Keep the service-role key only in backend secrets.
4. Set `NEXORA_AUTH_SECRET` to at least 32 random bytes and `NEXORA_AUTH_ISSUER` to the exact issuer identifier. Access JWTs must have matching `iss`, `aud=nexora-build-orchestrator`, a subject, integer `iat`/`exp` with a maximum 15-minute lifetime, and an HMAC-SHA256 signature using this secret.
5. Configure optional comma-separated `NEXORA_ALLOWED_ORIGINS` if a browser client is used. Native Android clients do not need CORS.
6. Build from the repository root with `docker build -f services/build-orchestrator/Dockerfile -t nexora-build-orchestrator .`. Deploy that image to a trusted HTTPS container host. Restrict ingress and enable platform request limits.
7. Call `GET /healthz`, then authenticate and test only against a non-production debug build.

## API

### Submit
`POST /v1/build-requests`

```json
{
  "projectId": "ninja-shobu-godot",
  "branch": "feat/ninja-shobu-next-architecture",
  "commitSha": "40-character-commit-sha",
  "target": "android-debug",
  "idempotencyKey": "client-generated-unique-value",
  "consentReceipt": { "approved": true, "acceptedAt": "2026-12-10T12:00:00.000Z" }
}
```

Returns HTTP 202 only after GitHub accepts workflow dispatch. Repeated idempotency keys return the existing request for the same authenticated subject; keys are scoped per user.

### Status
`GET /v1/build-requests/{requestId}`

Returns the stored request, matching workflow status, sanitized job summaries and artifact metadata (name, size and expiry). GitHub artifact URLs and credentials are never exposed to the app.


### Download a completed artifact
`GET /v1/build-requests/{requestId}/artifacts/{artifactId}/download`

Streams the ZIP through the authenticated backend only when:
- the request belongs to the authenticated subject;
- the matching workflow run is completed with conclusion `success`;
- the artifact ID belongs to that exact run and its project-specific allowlisted artifact name;
- the artifact is not expired and is within the 1 GiB transfer limit.

The API never returns the GitHub signed download URL or installation token. The client must treat the response as an untrusted ZIP, enforce extraction limits, locate only the expected APK/checksum entries, and compare SHA-256 before offering installation. APK signature verification remains a trusted CI responsibility using `apksigner`; the device-side ZIP/SHA-256 inspection is supplementary.
\n## Known first-version limitations

- Authentication tokens must be issued out-of-band; account linking/OIDC exchange is not yet implemented.
- Run discovery matches workflow, branch, commit SHA and the request UUID included in the workflow display title. A production multi-tenant deployment should additionally correlate a signed run marker from workflow logs or a callback.
- The authenticated artifact ZIP proxy is implemented, but Android download integration, APK/checksum extraction and comparison, install consent flow, and retention management are not yet connected or end-to-end tested.
- Cancellation and remote test selection are not exposed in this first API version.
- This service has not been deployed or connected to the Android app. Do not display remote-build capability as active until deployment and integration tests pass.
