# Moto G04s readiness — no-touch assessment

Reference device: Motorola Moto G04s XT2421-6, Android 14, build ULAS34.89-208-4. User reports the OEM unlocking toggle is currently enabled.

## Research findings
- Community firmware indexes identify XT2421-6 as codename `lion`; treat this as a working hypothesis until confirmed from the running device.
- Motorola's official `kernel-sprd` repository contains a published kernel source release for Moto G04s build ULAS34.89-208-3. This is useful evidence that the platform is in Motorola's Spreadtrum/Unisoc kernel source track, but it is not proof that the exact 208-4 kernel/config matches, and it is not a device tree or complete ROM port.
- No verified maintained AOSP/LineageOS device tree, matching vendor blob set, product makefiles, recovery image or tested Cuttlefish-to-device port has been established for XT2421-6 in this task.
- The exact SoC and device codename must still be read from the running device before selecting kernel/device repositories.

## Important distinctions
OEM unlocking enabled only permits a bootloader-unlock procedure when device/manufacturer/carrier conditions allow it. It does not prove the bootloader is already unlocked, nor does it prove root access. It does not establish AOSP compatibility.

## Access state
No ADB/fastboot device session is available to this task. The phone has not been queried, modified, rebooted, unlocked, rooted, flashed or fused.

Physical investigation must be read-only first. Never run unlock, flash, erase, sideload, slot-switch, recovery, reboot or factory-reset commands without separate explicit confirmation immediately before the operation. If a required step causes a reboot, stop and ask first.

## Sources
- Motorola kernel source request marked published for ULAS34.89-208-3: https://github.com/MotorolaMobilityLLC/kernel-sprd/issues/15
- Published Motorola kernel source repository: https://github.com/MotorolaMobilityLLC/kernel-sprd
- Community firmware index for XT2421-6 / Lion / ULAS34.89-208-4: https://www.stockrom.net/2026/05/xt2421-6-retbr-os14-ulas34-89-208-4.html
