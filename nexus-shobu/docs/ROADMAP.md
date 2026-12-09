# Nexus Shobu — Roadmap

## Phase 0: foundation (current)
- [x] Create isolated development branch.
- [x] Establish catalog and architecture.
- [x] Add minimal Godot 4 2D and 3D starter scenes.
- [x] Define a data-only content-pack schema.
- [ ] Add automated validation workflow and validate Godot templates with pinned engine.
- [ ] Add character/environment/level production guides.

## Phase 1: 2D vertical slice
Deliver one complete, small Android game: title screen, playable loop, pause/resume, score, local save, audio, touch UI, debug APK and test report.

Acceptance: project imports, automated tests pass, APK archive and signature verify, emulator launches, and real-device test checklist is completed.

## Phase 2: 3D arena
Deliver a small 3D combat test: player movement, camera, one enemy, health/damage, one attack, one dodge, pause/settings and quality presets.

Acceptance: no launch or scene-transition crash; controls are usable on touch; performance and memory are profiled on target devices.

## Phase 3: reusable components and creator tools
Build versioned modules and editor utilities for project creation, character setup, environment assembly, level validation and asset import.

## Phase 4: build factory
Reproducible Android exports, debug/release separation, protected release signing, artifact checksums, test logs and failure summaries.

## Phase 5: safe add-on system
Data-only packages, manifest validation, hashes, trusted publisher signatures, compatibility rules, private storage, rollback and uninstall.

## Phase 6: advanced games
Scale toward action RPGs, larger worlds and online play only after profiling, save migration, content pipeline and single-player architecture are reliable.
