# NEXORA Agent Manager — local prototype

This module is the first isolated foundation for the NEXORA agent/task system. It is separate from the Android app and from the Ninja Shobu Godot project.

## Current scope

- Capability-based worker registration: build.monitor, build.diagnose, build.verify, test.run and report.generate.
- Heartbeat-based worker liveness.
- Capability-matched task claiming.
- Time-limited leases, lease renewal and recovery after worker interruption.
- Bounded retry attempts.
- Idempotent task submission.
- Task and worker snapshots for a future build-center dashboard.

## Safety boundaries

- This prototype does not execute shell commands, scripts, builds or arbitrary payload instructions.
- It does not access the phone, local user files, GitHub credentials, cloud accounts or external services.
- It is in-memory only; process restart loses state. PostgreSQL persistence is a later integration.
- Workers are logical registrations in this prototype, not installed daemons or self-hosted GitHub runners.
- No network listener or production endpoint is exposed.
- Build dispatch, repository writes, artifact publication and installation remain outside this module and require the existing Permission Manager + Operation Gateway and applicable human approval.

## Run tests

Requires Node.js 20 or newer.

    node --test services/nexora-agent-manager/test/agent-manager.test.js
    node --check services/nexora-agent-manager/src/agent-manager.js

## Next integration steps

1. Add PostgreSQL-backed worker, task, lease and event records.
2. Add authenticated API routes behind the existing NEXORA identity and Operation Gateway.
3. Connect read-only GitHub Actions monitoring: queue time, job status and logs.
4. Add local disposable workers that accept only typed, allowlisted tasks.
5. Add audit events, cancellation, resource limits and test fixtures.
6. Integrate the build-center UI after API contracts and persistence are validated.

The first consumer should be Ninja Shobu CI monitoring and test orchestration. Emulator validation and physical Moto G04s validation must remain separate release gates.
