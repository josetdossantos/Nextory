# NEXORA Permission Manager — OWASP hardening

This increment applies OWASP authorization and AI-agent security guidance to the existing modular core.

## Controls implemented in this increment

- **Deny by default and least privilege:** every request still requires a live grant matching actor, capability, resource, and access level.
- **Revocation:** grants and pending approvals can be revoked by identifier; revoked entries stop matching subsequent authorization checks.
- **Operation-bound consent:** approval records must match request ID, actor, capability, resource, access level, purpose, risk tier, expiry, and a SHA-256 fingerprint of the exact JSON payload.
- **Replay resistance:** an approval is consumed once after a successful authorization decision.
- **Gateway enforcement:** the Operation Gateway fingerprints the payload and passes that fingerprint to the Permission Manager before an adapter can run.
- **Input safety:** non-JSON payload values are rejected before execution; secret values are not included in the fingerprint or audit record.

## Approval workflow

1. Build the exact operation request and JSON payload.
2. Compute `fingerprintPayload(payload)`.
3. Present the complete target, purpose, risk, and payload to the user for consent.
4. Register an approval containing the request context and payload fingerprint.
5. Execute only through `OperationGateway.execute(request, payload)`.
6. The gateway recomputes the fingerprint; any changed payload or request context is denied.
7. The approval can be consumed only once. Revoke unused approvals when the workflow is cancelled.

Example approval fields:

- `id`, `requestId`, `actorId`
- `capability`, `resource`, `access`
- `purpose`, `risk`, `payloadDigest`
- `approved: true`, `expiresAt`

## Remaining security work

This module currently stores grants, approvals, and consumed-approval state in process memory. It is not yet a durable, multi-process authorization service. Before production use, add authenticated actor/session identity, secure persistence with atomic single-use consumption, concurrency-safe revocation, policy versioning, quotas, trusted approval UI, adapter isolation, and integration tests against every privileged adapter. A payload fingerprint proves equality with the approved payload; it does not prove that the payload is safe.

## OWASP references

- Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- Authorization Patterns Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Patterns_Cheat_Sheet.html
- AI Agent and MCP Security: https://owasp.github.io/DevSecOpsGuideline/2-Process/2-2-Develop/2-2-5-AI-Agent-and-MCP-Security/
- AI Agent Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
- MCP Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
