# Nexus Shobu — Platform Architecture

## 1. High-level structure

Nexus Shobu is a game-production workspace, not a runtime that silently installs or replaces games.

- **Catalog and project registry:** project IDs, engine, version, status, target devices and acceptance criteria.
- **Project generator:** creates isolated projects from versioned templates.
- **Reusable component library:** documented modules with explicit engine/version compatibility.
- **Asset pipeline:** import, validate, optimize, attribute, package and fingerprint assets.
- **Build orchestrator:** invokes pinned engine/export dependencies and Gradle where needed.
- **Quality system:** unit, integration, content, package, signature and device smoke tests.
- **Artifact registry:** APK/AAB, checksums, build logs, test reports and provenance.
- **Content package manager:** validates data-only add-ons and compatibility before installation.

## 2. Project isolation

Each game has its own source tree, package/application ID, assets, save namespace, version, workflow and release artifacts. Shared modules are consumed by explicit version or commit reference. A change in a shared module must not silently alter released games.

## 3. Reusable component families

### 2D
Input abstraction, character movement, collision helpers, camera, tilemap conventions, dialogue, inventory, quest flags, audio, UI, save/load and level transitions.

### 3D
Third-person controller, camera rig, animation state machine, interaction system, combat hitboxes, health/damage, enemy behavior, navigation, equipment, effects, audio and scene streaming.

### Cross-project
Settings, localization, accessibility, input remapping, telemetry opt-in, save migrations, asset manifests, build metadata and crash-report formatting.

Components must declare engine version, API, dependencies, license, tests and sample project.

## 4. Character, environment and level pipeline

1. Define style guide, scale, polygon/texture budgets and target frame rate.
2. Create original concept art and approved source assets.
3. Model/paint/rig/animate using documented source formats.
4. Import with deterministic presets and naming conventions.
5. Validate missing textures, skeletons, materials, collisions, file size and licenses.
6. Build modular environments and levels with reusable scenes.
7. Test readability, touch-camera comfort, memory and thermal behavior on target devices.

Prefer original or openly licensed assets. Store attribution and license metadata with every third-party asset.

## 5. Android build factory

1. Check repository state and project metadata.
2. Pin engine, export templates, Android SDK/NDK and Gradle versions.
3. Run static validation and automated tests.
4. Export a debug APK for installation and feedback.
5. Inspect package ID, min/target SDK, archive integrity and permissions.
6. Verify debug signature and compute SHA-256.
7. Upload APK, checksum, logs and test reports as versioned artifacts.
8. Run emulator smoke tests; then request real-device testing.
9. Release builds use a protected signing process. Private release keys must never be stored in the repository or ordinary build logs.

A successful CI job is not proof of real-device performance. Record device model, Android version, test scenario and result separately.

## 6. Secure add-ons and mods

Add-ons are data-only packages. Reject executable scripts, native libraries, APK/DEX/JAR files, shell commands, and dynamic code modules. Validate:
- schema and package version;
- game ID and compatible game version range;
- unique asset paths and normalized paths (no traversal);
- file count and uncompressed size limits;
- SHA-256 for every payload;
- publisher signature against a trusted key;
- declared licenses and provenance;
- migration and rollback behavior.

Install into an app-private content directory. Never overwrite the base APK or application executable. Unknown publishers remain untrusted. A signature proves publisher identity/integrity, not that content is safe or appropriate.

## 7. Security and permissions

Any privileged operation in NEXORA integration must pass through Permission Manager and Operation Gateway, enforce least privilege, validate inputs, obtain user consent where required, and create an audit record without secrets. Nexus Shobu build jobs use scoped credentials and do not receive unrelated account or device data.

## 8. Versioning and preservation

Use Git branches and reviewable pull requests. Tag stable releases. Keep source, generated artifacts, checksums, build environment versions, test reports and dependency/license inventories. Never rewrite or delete legacy project history as a shortcut.

## 9. Initial performance targets

Targets are provisional until measured on real devices:
- 2D sample: stable gameplay with low memory use and responsive touch input.
- 3D sample: scalable quality presets, bounded texture memory and a stable frame pacing target appropriate to the device.
- All games: no crash on launch, pause/resume, scene transition or save/load test.
