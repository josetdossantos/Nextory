# Architecture and integration contract

## ADR-FUSION-001 — extend AOSP, do not replace its foundations
- Base: Android 14 AOSP, pinned to an exact manifest revision before build.
- Preserve Linux kernel, ART, Binder, Framework, Package Manager, UID/GID app sandbox, SELinux enforcing, seccomp, Verified Boot, HAL/VINTF and vendor interfaces.
- NEXORA additions: policy decision, consent/audit, operation gateway adapters, diagnostics, repair planner, agent coordinator and UI client.
- No NEXORA agent receives unrestricted root or direct device-node access.
- Android native denial always wins. NEXORA may further restrict access, never override platform security.

## Layers
1. Hardware/boot/vendor: device-specific firmware, kernel, HAL and VINTF.
2. AOSP platform: Framework, ART, Binder, SystemServer, services and app sandbox.
3. NEXORA system layer: Binder service, policy/consent/audit contracts and scoped adapters.
4. NEXORA application: existing Kotlin/WebView client, adapted later.
5. Intelligence: non-privileged planner/agents; agents submit typed requests and cannot approve themselves.

## Request lifecycle
`client → Binder caller identity → Android signature permission → NEXORA policy decision → resource-owning adapter → verification → audit`

This milestone only evaluates a narrow read-only status request. It does not execute the requested operation. Missing fields, invalid expiry, unknown capability/resource, write/execute/admin access or missing permission must deny.

## AIDL contract
Package: `com.nexora.system`; service: `nexora_system`; protocol: `1`.
Access levels: READ=1, WRITE=2, EXECUTE=3, ADMIN=4.
Decision codes: ALLOW_READ_ONLY=0, DENY_POLICY=1, INVALID_REQUEST=2.
Only allowlisted pair: capability `system.status.read`, resource `android.system.status`, READ access.

## SystemServer integration point
The service must be instantiated from the Android 14 SystemServer lifecycle after required core services are ready. Verify exact ordering against the pinned source; do not blindly apply a context-free patch.

Illustrative registration:
```java
NexoraSystemService nexora = new NexoraSystemService(context);
ServiceManager.addService("nexora_system", nexora);
```
The module must be included in the appropriate platform target. No public app API is promised until permission, caller identity and SELinux integration are complete.

## Permission declaration
Declare in a trusted platform/system manifest:
```xml
<permission
    android:name="com.nexora.permission.ACCESS_SYSTEM_SERVICE"
    android:protectionLevel="signature" />
```
Do not use normal, dangerous or unrestricted privileged protection. Production must bind callers to package identity and signing certificate and verify Binder UID at each entry point.

## SELinux
Keep SELinux enforcing. Add only the service-manager label and allow rules required by the actual service placement. Never add broad `allow system_app *`, `setenforce 0` or weaken vendor policy. Candidate service context:
```
nexora_system u:object_r:system_server_service:s0
```
This is a review candidate, not a complete policy patch. Confirm registration path, neverallow constraints and policy tests. A separate process/domain requires a dedicated domain and minimal binder/service-manager rules.

## Versioning
AIDL changes are append-only and reviewed for compatibility. System/vendor IPC is out of scope for this first milestone; if later needed, use stable AIDL with VINTF stability and manifest/matrix entries. Do not edit upstream Android interfaces; use NEXORA-owned packages and extension points.

## Product separation
- `app/`: existing NEXORA app, unchanged.
- `ninja-shobu/`: independent game, unchanged.
- `nexora-fusion-aosp/`: AOSP prototype only.
- `nexora-os/`: prior Buildroot/QEMU Linux experiment; not Android and not a substitute for AOSP.
