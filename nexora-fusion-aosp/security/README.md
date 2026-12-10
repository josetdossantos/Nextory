# Security integration notes

The AIDL service must be registered only by trusted platform code. Its caller permission must use signature protection. Production code must verify Binder UID, package ownership and signing certificate; never trust a caller-supplied package name.

Candidate service context (not a complete policy):
```
nexora_system u:object_r:system_server_service:s0
```

Before merging policy, confirm actual process and registration path, minimal service-manager add/find permissions, neverallow compliance, SELinux enforcing and CTS/VTS/policy tests.

Non-negotiable:
- SELinux enforcing; no permissive domains.
- Android UID/GID sandbox, Binder identity and app permissions remain active.
- No shell/root command execution API, arbitrary paths, shell strings or raw device-node access.
- No secrets or release signing keys in app, image, CI logs or repository.
- Mutations require signed operation-specific consent, exact scope, expiry, replay protection, preconditions, rollback and postcondition verification.
- Denial, timeout, service crash or audit failure must fail closed for privileged operations.
