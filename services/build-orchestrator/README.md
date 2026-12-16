# Build Orchestrator — Node worker

The Node worker accepts only the `node-test-v1` template and executes the selected npm script through an injected sandbox adapter.

## Worker dependencies

- `scheduler`: `registerWorker`, `heartbeatWorker`, `leaseNext`, `heartbeat`, and `finish`.
- `sourceProvider`: materializes an immutable repository commit. When paired with `createDockerNodeSandbox`, it **must** return a non-empty directory path or an object containing `sourceDirectory` / `path`; the Docker adapter rejects a missing path. A custom sandbox may use a preconfigured workspace only when its own contract explicitly supports that behavior.
- `sandbox`: runs a validated job script and returns an exit code, optional timeout flag, and bounded output.

The worker reports unsupported templates, invalid commit SHAs, materialization errors, sandbox errors, and timeouts as failed jobs. Lease tokens are passed only to scheduler calls and are never written to worker logs. **Current limitation:** a lease-heartbeat failure is logged but does not currently cancel the running materialization or container; do not treat the current adapter as safe for production scheduling until lease-loss cancellation and fencing are implemented and tested.

## Docker sandbox defaults

The Docker adapter requires an image pinned by SHA-256 digest. It invokes Docker without a shell and applies: disabled network, read-only container filesystem and source mount, dropped Linux capabilities, no-new-privileges, non-root UID/GID, process/memory/CPU limits, bounded output, and a timeout.

## Important limitations

This is an initial worker adapter, not a production deployment. Before production use, the scheduler and source-provider contracts must be reviewed against their actual implementations; workspace cleanup, lease-loss cancellation and stale-lease fencing, guaranteed container termination on timeout, container image provenance, Docker daemon isolation, disk quotas, seccomp/AppArmor policy, and end-to-end tenant isolation require integration tests and operational controls. A read-only mount prevents source mutation but does not by itself make the host or Docker daemon safe from all container-escape risks.

## Validation status

The CI suite is being used as the acceptance gate for this initial adapter. A green unit-test run does not replace the integration and isolation reviews listed above.

The Docker argument list is intentionally explicit so automated checks can inspect the isolation flags independently.
