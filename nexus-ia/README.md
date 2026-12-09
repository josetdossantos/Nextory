# NEXUS IA — Foundation 0.1.0

Standalone Android application foundation for the NEXORA SUPER IA platform.

## Principles
- Free and open-source-first development.
- Independent Android identity: `com.nexus.ia`.
- Default-deny app-level permission gate.
- No network permission or remote data transfer in Foundation 0.1.0.
- Local-only activity history.
- Algorithm research and engineering as a first-class capability.

## Current prototype
- Portuguese Android interface.
- Home, tools, algorithms and knowledge sections.
- Local merge-sort and binary-search demonstrations.
- Unit tests for algorithms and permission policy.

## Build
Requires JDK 17, Android SDK 35 and Gradle 8.9.

```bash
gradle testDebugUnitTest
gradle assembleDebug
```

APK: `app/build/outputs/apk/debug/app-debug.apk`

## Security limitation
PermissionManager is an application-level policy gate. It does not replace Android OS permissions, process isolation, cryptographic grants or a production security review. No AI inference backend is connected yet.
