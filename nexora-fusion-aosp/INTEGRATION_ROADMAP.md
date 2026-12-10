# Integration roadmap

## F0 — source scaffold
- [x] Isolated AOSP prototype directory.
- [x] AIDL service boundary and fail-closed Java skeleton.
- [x] Permission/SELinux notes and acceptance plan.
- [ ] Static CI run observed green.

## F1 — AOSP build
- [ ] Provision isolated Linux x86_64 AOSP worker and storage.
- [ ] Pin Android 14 manifest and source revision.
- [ ] Integrate module into product makefiles and SystemServer registration.
- [ ] Build Cuttlefish x86_64 userdebug image.
- [ ] Boot and capture logs/artifact hashes.

## F2 — policy and audit
- [ ] Authenticated caller/package/certificate binding.
- [ ] Durable append-only audit with integrity protection.
- [ ] Signed consent, expiry, replay protection and revocation.
- [ ] Resource-owning adapters; no direct bypass path.
- [ ] Negative/bypass/race/failure-injection tests.

## F3 — app client
- [ ] Add versioned client adapter to existing NEXORA app only after service API stabilizes.
- [ ] Detect service absence and fall back to existing app-only capabilities.
- [ ] Never silently escalate privileges or request root.

## F4 — device-specific feasibility
- [ ] Identify Moto G04s platform and support evidence.
- [ ] Locate maintained device tree/kernel/vendor sources.
- [ ] Produce a device-specific build only if compatibility is demonstrated.
- [ ] Physical installation remains a separate approval gate.

## Completion definition
Fusion works only when a matching AOSP image boots, NEXORA service is registered, trusted client succeeds, untrusted clients and disallowed requests are denied, SELinux remains enforcing and tests are reproducible. An APK, static code or generic Linux boot is insufficient.
