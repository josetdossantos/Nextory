# Research notes — merging operating-system layers

Research date: 10 December 2026. This document records architectural patterns, not a recommendation to flash a phone.

## 1. AOSP-native extension (chosen for NEXORA Fusion)

AOSP is a layered platform. Framework/system services communicate through Binder; hardware-specific functions remain behind HAL contracts. A NEXORA feature that manages Android system behavior belongs first in a platform service with a narrow Binder/AIDL contract, not in a replacement kernel or a generic Linux root filesystem.

Sources:
- AOSP architecture: https://source.android.com/docs/core/architecture
- AOSP HAL overview: https://source.android.com/docs/core/architecture/hal
- AIDL for HALs and stable system/vendor IPC: https://source.android.com/docs/core/architecture/aidl/aidl-hals
- SELinux policy build and platform/vendor split: https://source.android.com/docs/security/features/selinux/build

Key constraints:
- Do not edit upstream AIDL/HAL contracts for local NEXORA features; create NEXORA-owned interfaces.
- System/vendor AIDL requires VINTF stability, manifest declarations and VTS validation.
- Keep platform and vendor SELinux policy separated; add least-privilege rules only.
- Use service-manager/Binder identity and Android permission checks; a UI-level permission check is not an enforcement boundary.

## 2. Cuttlefish-first integration

Cuttlefish is the AOSP virtual-device environment for building and booting Android images before hardware-specific validation. It requires a suitable Linux host and virtualization/KVM for accelerated operation. The official setup flow may request a host reboot when installing host packages/kernel modules; that is not a reason to reboot the user's phone.

Sources:
- AOSP Cuttlefish getting started: https://source.android.com/docs/devices/cuttlefish/get-started
- AOSP development setup: https://source.android.com/docs/setup/start
- Google Cuttlefish host tools: https://github.com/google/android-cuttlefish/blob/main/docs/GettingStarted.md

## 3. Alternative OS-merging patterns studied

### Maru OS
Maru is based on AOSP and adds lightweight Linux virtualization/containers, connecting a Debian environment to Android I/O. This is a useful model for coexistence and shared workflows, but Maru is firmware rather than a normal app; its documented supported device list is limited and its installation replaces Android and requires factory reset. It is not a ready-made Moto G04s solution.

Sources:
- https://github.com/maruos/maruos
- https://maruos.com/docs/developer/
- https://maruos.com/docs/faq/

### Halium / Ubuntu Touch / Linux mobile distributions
Halium standardizes reuse of Android device hardware support for GNU/Linux mobile distributions. Its stack includes the device kernel, required Android services, and libhybris compatibility layers; it deliberately does not define the distribution's UI or applications. This demonstrates why a phone port requires device-specific kernel, firmware, HAL and vendor components.

Sources:
- https://halium.org/
- https://docs.halium.org/en/latest/project/Scope.html
- https://docs.halium.org/en/latest/Distribution.html
- https://docs.halium.org/en/latest/porting/first-steps.html

### Sailfish OS / libhybris
Sailfish hardware adaptation similarly relies on a device-specific Android kernel/base, vendor binary drivers and compatibility middleware. It is another example of reuse across layers rather than merging two generic source trees.

Source:
- https://sailfishos.org/content/uploads/2022/02/SailfishOS-HardwareAdaptationDevelopmentKit-4.3.0.15.pdf

## 4. Decision for this project

Use AOSP as the operating-system base and integrate NEXORA as a set of native, permission-governed services. Do not use Buildroot as an Android replacement; the existing Buildroot QEMU experiment remains a separate Linux learning/pipeline track. Do not begin with Halium/libhybris because the goal is Android + NEXORA, not replacing Android userspace with another mobile Linux distribution.

## 5. Device-specific reality

No generic AOSP, Maru, Halium or LineageOS image can be assumed compatible with a phone merely because OEM unlocking is enabled. A device port requires exact product/codename, SoC, boot chain, partition layout, kernel/device tree, firmware and vendor blobs. OEM unlocking being enabled does not prove the bootloader is unlocked. The Moto G04s remains a no-touch target until support and recovery are demonstrated.
