# NEXORA Fusion acceptance tests

## Static contract checks
- [ ] AIDL package/interface matches Java service.
- [ ] Protocol version is explicit.
- [ ] No shell, root, exec, file-write or package-install API.
- [ ] Unknown capability/resource is denied.
- [ ] WRITE, EXECUTE and ADMIN are denied.
- [ ] Empty/oversized request ID is invalid.
- [ ] Expired or excessively long-lived request is invalid.
- [ ] Signature permission is enforced before policy evaluation.
- [ ] No SELinux permissive configuration is introduced.
- [ ] Existing app/ and ninja-shobu/ paths remain unchanged.

## AOSP/Cuttlefish (not yet run)
- [ ] Build with pinned Android 14 manifest.
- [ ] Register service in SystemServer and confirm service-manager lookup.
- [ ] Boot matching Cuttlefish image with SELinux enforcing.
- [ ] Authorized signed client can call getProtocolVersion().
- [ ] Unauthorized app is denied.
- [ ] Allowlisted read-only request returns ALLOW_READ_ONLY.
- [ ] Write/execute/admin, unknown and expired requests are denied.
- [ ] Service crash/restart cannot fail open.
- [ ] Audit path records caller identity without secrets.
- [ ] Run relevant CTS/VTS and SELinux policy checks.

## Physical-device gate (separate approval required)
- [ ] Confirm exact device product/codename, SoC, partition layout, boot chain and vendor API.
- [ ] Confirm bootloader unlock state independently; OEM unlocking toggle is not proof of unlock.
- [ ] Identify maintained device tree, kernel and matching vendor blobs.
- [ ] Build and boot exact image in Cuttlefish first.
- [ ] Verify stock firmware and recovery path, backups, data-loss implications and rollback.
- [ ] Review image signature and hashes.
- [ ] Obtain separate explicit confirmation immediately before any reboot, flash, unlock, wipe, recovery or partition change.

Static tests are not proof of fusion. Positive result requires AOSP compile, Cuttlefish boot, service registration, authorized/denied Binder tests and SELinux enforcing.
