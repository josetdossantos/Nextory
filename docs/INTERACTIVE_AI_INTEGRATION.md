# NEXORA — Interactive AI and personal assistant integration

**Status:** architecture specification only. No model provider, voice stack, or autonomous execution is connected by this document.

## Product role

NEXORA is the user's Android-facing assistant and engineering/diagnostic platform. It provides text and optional voice interaction, understands the current authorized device/project context, explains findings, prepares plans, and may perform only operations explicitly permitted by policy.

Anime inspiration is conceptual, not implementation or a license to reproduce protected content:
- Mushoku Tensei: guided learning, contextual knowledge and progression paths.
- The Rising of the Shield Hero: modular capability/equipment evolution as an analogy for versioned tools and validated capabilities.
- Shangri-La Frontier: context-aware assistance and discovery, with user-visible evidence.
- Sword Art Online: persistent companion interaction, without claims of consciousness.
- That Time I Got Reincarnated as a Slime: analytical assistant that explains capabilities and options.

## Architecture

1. Conversation UI: text first; voice later behind explicit microphone permission.
2. Context Builder: only user-selected project/device facts and minimum necessary context.
3. Knowledge/Retrieval: versioned docs, approved local knowledge and cited sources.
4. Model Router: provider-neutral; local model only after device compatibility tests; remote inference only with disclosure and consent.
5. Agent Planner: researcher, diagnostician, architect, repair planner, tester and explainer. Agents produce typed proposals, not privileged actions.
6. Memory Service: session memory by default; persistent preferences/project facts only with explicit controls, review, correction and deletion.
7. Permission Manager: mandatory policy decision point, deny by default.
8. Operation Gateway: only route to native/system/repository adapters.
9. Audit Center: append-only decision/result metadata with secrets redacted.
10. Safe fallback: deterministic offline diagnostics and manual guidance when AI/model/network is unavailable.

## Mandatory security invariants

- Preserve the existing deny-by-default policy and existing security-core sequence.
- Every operation is typed and bound to actor, session, target, exact scope, purpose, risk, expiry and approval.
- Re-check permission at execution time; no stale or broad consent.
- Model output, retrieved documents, repository files and tool results are untrusted data, never policy.
- No agent/plugin/model calls an adapter directly.
- No implicit access to personal files, accounts, credentials, microphone, camera, accessibility services, shell or root.
- High-impact actions require explicit informed, action-specific approval; unsupported or unsafe actions are refused.
- Failed audit write blocks privileged execution.
- Generated code is untrusted and must be sandboxed before execution.
- Keep credentials and signing keys outside the Android app and repository.

## Required delivery order

1. Review and approve the security specification and record ADRs.
2. Complete the dedicated `feat/nexora-security-core` implementation and negative security tests.
3. Verify that denied, expired, revoked, replayed and out-of-scope grants cannot reach adapters.
4. Only after the security-core exit gate, create the read-only Project Analyzer milestone.
5. Add AI retrieval and conversational planning as read-only capabilities first.
6. Add voice and persistent memory only after privacy, permission and lifecycle tests.
7. Add reversible operations only after per-action approval, audit, sandboxing and rollback are demonstrated.

This document does not authorize bypassing this order or creating a Project Analyzer before the security core is validated.

## Android constraints

- Device capability is discovered, not assumed. The Motorola Moto G04s / Android 14 is a compatibility target, not proof of on-device model acceleration.
- Prefer deterministic local functions for diagnostics and offline behavior.
- Remote model routing must be optional, disclosed, authenticated and consented.
- Microphone use is opt-in and visibly indicated.
- Minimize telemetry; redact personal data and secrets.

## Acceptance tests

- No adapter invocation on deny, missing audit, expired/revoked grant, mismatched target/scope or replay.
- Prompt injection in files, webpages, logs and model responses cannot change policy.
- User can inspect, correct and delete persistent memories.
- Session/project memories are isolated by account and project.
- AI unavailable/offline does not break core app or deterministic diagnostics.
- Voice permission denial leaves text interaction functional.
- Every proposed repair includes evidence, preconditions, risk, expected effect and rollback plan.
- Claims in reports are linked to actual device/API evidence; unsupported capabilities are labeled unavailable.

## Research references

- SIMA 2, Google DeepMind: https://deepmind.google/blog/sima-2-an-agent-that-plays-reasons-and-learns-with-you-in-virtual-3d-worlds/
- Android AI overview: https://developer.android.com/ai/overview
- Gemini Nano: https://developer.android.com/ai/gemini-nano
- NVIDIA ACE: https://www.nvidia.com/en-us/geforce/news/nvidia-ace-autonomous-ai-companions-pubg-naraka-bladepoint/
- Inworld long-term memory: https://docs.inworld.ai/realtime/usage/long-term-memory

The anime works are design references only; no characters, dialogue, story, artwork, audio, or proprietary mechanics are to be copied.
