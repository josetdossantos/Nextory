# NEXORA Build Orchestrator

Node.js 20+ service module. It is deliberately separate from the Android process.

## Implemented in this branch

- PostgreSQL migrations and durable storage for build requests, history, idempotency keys, approvals, audit events, webhook delivery IDs and artifact metadata.
- OIDC JWT validation against a remote JWKS, issuer/audience validation and an explicit subject allowlist. The identity provider must issue the trusted `build:request` and `build:approve` roles. Dispatch also requires a currently active, unexpired per-user/project/target/ref grant in `build_permission_grants`; revocation is checked at execution time.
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

## Production deployment requirements

- Choose and configure a trusted OIDC issuer. Add only approved user subject IDs to the allowlist; issue `build:request` and `build:approve` roles only to authorized identities. Do not put a static API secret in the APK.
- Register/install a GitHub App on the Nextory repository only. Grant repository Actions permission only; the service requests an installation token restricted to `Nextory` with `actions: write`. Store its private key and the webhook secret in a secret manager.
- Provision PostgreSQL and run `npm run migrate` with a dedicated schema-migration role. The runtime DB role must not own schema objects and must not update/delete `build_audit`.
- Configure the S3 bucket with Block Public Access, encryption, a lifecycle rule and an IAM workload role limited to the artifact prefix. No static cloud keys in the application.
- Deploy behind HTTPS termination, rate limiting and request-size limits. Install Android Build Tools 35.0.0 on the worker host for `aapt` and `apksigner`.
- Generate and commit a package lockfile before production deployment. Run database-backed CI, real ZIP/APK verification tests, and an end-to-end test against a dedicated GitHub App installation.
- Configure the GitHub App webhook for `workflow_run` events and point it to `POST /v1/github/webhooks`. Configure the same secret in the service secret manager.
- Keep the Studio disconnected until the full integration test passes. No deployment, credentials, external accounts or paid infrastructure have been provisioned by this code change.

The sample environment file is a variable checklist only. Replace no values with production secrets in Git.

### Permission grant administration

The runtime service has no method or API to grant itself privileges. An administrator provisions a narrowly scoped row in `build_permission_grants` using a separate database administration identity, and revokes it when no longer needed. Database triggers automatically append immutable grant/revocation events to `build_audit`; grant scopes cannot be edited or deleted. The runtime database role receives SELECT-only access to this table. The service checks the live grant and the independent approval immediately before dispatch. Never grant broad wildcard project/ref scopes.
 
Example administrative grant (run only with the separate database administration identity):

```sql
INSERT INTO build_permission_grants
  (id, actor_id, capability, resource, project_id, target, git_ref, granted_by)
VALUES
  (gen_random_uuid(), 'OIDC_SUBJECT_ID', 'build:request', 'josetdossantos/Nextory',
   'nexora', 'android-debug', 'feat/ninja-shobu-0.2-world-combat-story', 'ADMIN_SUBJECT_ID');
```

Revoke by grant ID with `UPDATE build_permission_grants SET active=false, revoked_by='ADMIN_SUBJECT_ID', revoked_at=now() WHERE id='GRANT_UUID' AND active=true;`


### Runtime PostgreSQL privileges

Use a separate schema owner for migrations. Grant the runtime role only the operations the service needs (adapt role/database names during provisioning):

```sql
GRANT CONNECT ON DATABASE nexora_build TO nexora_runtime;
GRANT USAGE ON SCHEMA public TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON build_requests TO nexora_runtime;
GRANT SELECT, INSERT ON build_idempotency TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON build_approvals TO nexora_runtime;
GRANT INSERT ON github_webhook_deliveries TO nexora_runtime;
GRANT INSERT ON build_audit TO nexora_runtime;
GRANT SELECT, INSERT, UPDATE ON build_artifacts TO nexora_runtime;
GRANT SELECT ON build_permission_grants TO nexora_runtime;
GRANT USAGE, SELECT ON SEQUENCE build_audit_sequence_seq TO nexora_runtime;
```

Do not grant the runtime role DELETE, DDL, ownership, or INSERT/UPDATE/DELETE on `build_permission_grants`. The migration identity and administrative grant identity must remain separate from the service runtime identity.
