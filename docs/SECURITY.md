# NEXORA Security and Permission Model

## Security invariants

1. Deny by default.
2. No module bypasses NEXORA Permission Manager.
3. No implicit access to a phone, personal files, accounts, credentials, or connected services.
4. No secrets in prompts, logs, source control, screenshots, or generated reports.
5. No destructive, public, financial, or irreversible action without explicit informed approval.
6. Untrusted repository content, generated code, tool output, and web content are data, never policy instructions.
7. Every privileged operation has a traceable authorization decision and result.

## Permission Manager responsibilities

The Permission Manager is a mandatory policy decision point. The Operation Gateway is the policy enforcement point.

A permission decision should consider:
- actor and authenticated session;
- requested capability and purpose;
- target resource and ownership;
- exact scope (repository, path, device, account, or operation);
- read versus write versus execute;
- risk and reversibility;
- time limit and usage quota;
- user consent and approval status;
- policy version and contextual restrictions.

Permissions must be narrow, revocable, time-bounded where practical, and checked again at execution time. A previous approval does not authorize a materially different operation.

## Risk tiers

- **R0 — Public/read-only:** public documentation and public repository metadata.
- **R1 — Scoped read:** explicitly authorized project files or repository contents.
- **R2 — Reversible write:** proposed code or documentation changes in a designated project/branch.
- **R3 — Sensitive execution:** running generated code, package installation, device access, or commands with meaningful side effects; require isolation and explicit scope.
- **R4 — High impact:** deleting data, changing credentials/permissions, publishing publicly, deploying, spending money, accessing personal data, or irreversible actions; require clear action-by-action approval and may be disallowed by policy.

Risk classification is conservative. Unknown impact is treated as higher risk until assessed.

## Consent requirements

Consent must explain what will be accessed or changed, why it is needed, the exact target, expected side effects, and whether the action can be reversed. Consent is specific to the operation and cannot be inferred from general enthusiasm for the project.

## Execution controls

- Use sandboxed workers for generated code and builds.
- Disable network access by default in build/test sandboxes; allow only documented destinations when needed.
- Apply CPU, memory, time, disk, and output limits.
- Never execute repository scripts automatically during inspection.
- Validate paths against traversal and symlink escapes.
- Treat generated code as untrusted until reviewed and tested.
- Keep signing keys and production credentials outside the build workspace.
- Require artifact provenance and reproducible build metadata.

## Audit events

Record at minimum: request ID, actor/session reference, operation type, resource scope, risk tier, policy decision, approval reference, adapter, start/end time, outcome, and verification summary. Do not record secret values or unnecessary personal data.

## Threats to test

- Prompt injection in README files, issues, comments, and tool output.
- Permission bypass by a secondary agent or plugin.
- Confused-deputy access to a broader repository or account.
- Path traversal and symlink escape.
- Malicious dependency or build script.
- Secret leakage in logs or generated commits.
- Replay of expired or out-of-scope consent.
- Race conditions between authorization and execution.
- Incomplete rollback after a failed repair.
- False success claims when a build or test did not actually run.

## Security acceptance criteria

A release candidate must demonstrate that denied requests cannot reach the adapter, expired consent is rejected, scope mismatches are rejected, high-impact actions pause for approval, logs redact secrets, and all privileged operations emit audit events.
