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
