# Nexus Shobu

**Nexus Shobu** is the Android-first game-development initiative for building, testing, packaging, and maintaining independent mobile games from small 2D prototypes to advanced 3D action RPGs.

## Product goals

1. Maintain a searchable catalog of game ideas and projects.
2. Provide starter templates for 2D and 3D games.
3. Build reusable, engine-independent design contracts and engine-specific modules.
4. Organize character, environment, level, animation, and audio pipelines.
5. Automate validation, Android export, APK inspection, and artifact retention.
6. Run automated tests and produce actionable failure reports.
7. Preserve source history with versioned, reviewable changes.
8. Support safe add-on content and mods without executing arbitrary downloaded code.

## Repository layout

- `catalog/`: ideas, project briefs, status and priorities.
- `architecture/`: platform architecture and security rules.
- `templates/godot-2d/`: minimal Godot 4 2D starter.
- `templates/godot-3d/`: minimal Godot 4 3D starter.
- `schemas/`: machine-readable content package contract.
- `docs/`: production, art, testing and release guides.
- `tools/`: future project generators, validators and asset pipeline tools.

## First milestones

- **NS-01 — Foundation:** catalog, architecture, templates, content schema and CI validation.
- **NS-02 — 2D playable sample:** touch input, pause, scoring, save data and Android export.
- **NS-03 — 3D arena sample:** third-person camera, movement, combat sandbox and performance profile.
- **NS-04 — Reusable kit:** character controller, camera, UI, audio, save/load and level components.
- **NS-05 — Build factory:** reproducible APK/AAB pipeline, signing separation, artifact checksums and reports.
- **NS-06 — Safe content:** signed manifests, hashes, compatibility checks and data-only add-ons.

## Principles

- Keep Nexus Shobu independent from the NEXORA Android application.
- Keep Ninja Shobu as a separate game project and use it as a reference/validation candidate; do not overwrite its source.
- Prefer Godot 4 for the first prototypes; evaluate Unity and Unreal separately for projects whose requirements justify them.
- Use the Gradle/Godot export toolchain in pinned, reproducible CI environments.
- Never commit release signing keys, passwords, tokens, or personal data.
- Never load downloaded add-ons as scripts, native libraries, APKs, or executable plugins.
- Require review and explicit approval before public releases or destructive changes.

## Current status

Foundation files only. No playable game, APK, Android device test, or production build is claimed by this milestone.
