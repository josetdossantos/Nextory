# NEXUS IA — modular intelligence, agents and project orchestration

**Status:** architecture and roadmap proposal for the Android Foundation 0.1.0 line. Existing Foundation behavior remains local-only; this document does not add network permission, model inference, remote execution or privileged device access.

## Product role

NEXUS is the research, reasoning and orchestration workbench shared conceptually by the product family. The current NEXUS IA Android application remains an independent app/package (`com.nexus.ia`) and a local-first foundation. It must not be conflated with NEXORA's Android security/diagnostic role or Ninja Shobu's in-world companion.

Fictional design inspirations, translated into original features:
- Mushoku Tensei: structured knowledge, learning paths, research quests and mastery.
- Shield Hero: modular tools/capabilities with explicit prerequisites and versioned upgrades.
- Shangri-La Frontier: discovery workflows, hidden dependencies and testable objectives.
- Sword Art Online: persistent project companion, not a claim of consciousness.
- Slime: analyst that synthesizes facts, skills and constraints into explainable recommendations.

## Agent roles

- Researcher: gathers sources, provenance, dates and confidence.
- Architect: maps requirements, interfaces, dependencies and ADRs.
- Developer: proposes patches only within authorized repository/branch scope.
- QA: runs approved tests and reports raw evidence.
- Security reviewer: analyzes permissions, threat models, dependencies and supply chain.
- Librarian/documenter: maintains knowledge, decisions and project maps.
- Coordinator: decomposes work, assigns agents and checks completion criteria.

Agents share project-scoped context through explicit references; they do not share credentials or unrestricted account access. One agent cannot approve its own high-impact operation.

## Core modules

1. Task Orchestrator: typed plans, dependencies, state transitions and cancellation.
2. Agent Registry: role, version, capabilities, input/output schemas and trust level.
3. Knowledge Registry: source URI, author/publisher, publication date, retrieval date, claims, citations and license.
4. Project Memory: approved decisions, constraints, progress and evidence; isolated per project.
5. Model Adapter: provider-neutral interface, disabled in Foundation 0.1.0 until separately approved.
6. Tool Registry: allowlisted, versioned, typed tools; read-only first.
7. Permission/Approval interface: delegates enforcement to the appropriate product security boundary; NEXUS itself does not grant Android or repository privileges.
8. Evidence Ledger: source references, commit IDs, test results, artifacts and verification outcomes.
9. Evaluation Harness: deterministic tests, benchmark datasets, model quality, prompt-injection tests and regression checks.

## Execution model

- Foundation 0.1.0 remains offline/local-only and network permission remains absent.
- 0.2 adds curated sources, citation tracking, algorithm specifications, differential tests and reproducible benchmarks.
- 0.3 adds isolated build/test workers and reviewed module manifests.
- 0.4 may add provider-neutral AI adapters only after explicit privacy, permission, cost and device policy decisions.
- 0.5 may add read-only diagnostics through documented APIs.
- Any repository write, build dispatch, installation, publication or deployment must go through a product-specific Permission Manager and Operation Gateway with action-specific approval.
- NEXUS agents can plan and prepare changes; they cannot silently merge, release, publish or alter credentials.

## Memory and knowledge rules

Separate ephemeral task context, project memory and curated shared knowledge. Persistent memory must be inspectable, correctable, exportable and deletable. Never move personal data or secrets into shared project memory. Retrieved content and agent outputs are untrusted input until validated.

## Acceptance tests

- Foundation 0.1.0 still builds and works without network permission or inference backend.
- Agent plans are deterministic for fixed fixtures and expose dependencies/failures.
- Every research claim carries provenance; stale/unsupported facts are marked.
- Cross-project memory isolation is tested.
- Tool calls outside the allowlist are rejected.
- No agent can approve its own privileged operation.
- Build and benchmark results include reproducible inputs and evidence.
- Model-provider outage does not block deterministic workbench features.

## Research references

- SIMA 2: https://deepmind.google/blog/sima-2-an-agent-that-plays-reasons-and-learns-with-you-in-virtual-3d-worlds/
- NVIDIA ACE: https://www.nvidia.com/en-us/geforce/news/nvidia-ace-autonomous-ai-companions-pubg-naraka-bladepoint/
- Android AI overview: https://developer.android.com/ai/overview
- Inworld memory: https://docs.inworld.ai/realtime/usage/long-term-memory

The five anime are conceptual references only. Do not copy their protected characters, worldbuilding, dialogue, art, music or proprietary systems.
