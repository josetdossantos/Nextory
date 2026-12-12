# NEXORA Fusion — AOSP Android 14 prototype

**Status:** isolated engineering prototype; not a flashable ROM, not installed on a phone, and not yet built against an AOSP checkout.

This directory is separate from `app/` (the existing NEXORA Android application), `ninja-shobu/`, and the Buildroot Linux experiment under `nexora-os/`.

## Objective
Demonstrate a safe, additive integration of NEXORA capabilities into an AOSP-derived Android system while retaining Android's native security controls and app compatibility.

## Included
- AIDL contract for a NEXORA system service.
- Java Binder service skeleton with signature-permission enforcement and fail-closed decisions.
- AOSP build-module starter.
- SystemServer and SELinux integration notes.
- Threat model, device-readiness checklist, acceptance tests and roadmap.
- Static contract validation for CI.

## Not included / not yet proven
- No changes to the Moto G04s, bootloader, firmware, partitions or recovery.
- No root access or privileged repair execution.
- No complete production PDP, signed consent, durable audit or rollback engine.
- No AOSP compilation or Cuttlefish boot has been completed for this prototype.

## Integration strategy
1. Keep the existing NEXORA app unchanged as a client.
2. Add NEXORA services to an AOSP-derived platform/system_ext layer.
3. Use Binder/AIDL for the system-service boundary.
4. Enforce Android permission checks and caller identity in the service; keep SELinux enforcing.
5. Route future operations through NEXORA PDP + Operation Gateway and the Android service that owns the resource.
6. Start read-only. Add mutation only after policy, consent, rollback and tests exist.

## Build strategy
Use a pinned Android 14 manifest/revision in a Linux x86_64 worker. Build the service in AOSP, register it in the matching SystemServer lifecycle, boot the matching Cuttlefish target and run the acceptance suite. Cuttlefish acceleration depends on host virtualization/KVM. Any host reboot needed to configure KVM is a separate host operation and never implies rebooting the user's phone.

A positive fusion result requires AOSP compile success, Cuttlefish boot, service registration, Binder permission tests, SELinux enforcing, negative/bypass tests and a client-to-service round trip.
