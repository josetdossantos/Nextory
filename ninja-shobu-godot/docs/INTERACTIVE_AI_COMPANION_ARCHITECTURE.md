# Ninja Shobu — in-world AI companion, reactive NPCs and living world

**Status:** design specification. The existing game remains playable without an AI service. This document does not claim that voice, LLMs, persistent NPC memory or autonomous agents are implemented.

## Creative and product direction

Ninja Shobu is an original mobile 3D action RPG. Use anime and real-world technology as inspiration, never copy protected characters, names, dialogue, storylines, artwork, music, maps or proprietary mechanics.

- Mushoku Tensei: regions with cultures, learning, training, guilds, quests and exploration.
- The Rising of the Shield Hero: individual weapon evolution, unlockable forms and meaningful defensive/support builds.
- Shangri-La Frontier: memorable companions, discovery conditions, unique bosses and secret quests.
- Sword Art Online: an in-world AI companion with voice/text interaction and contextual help.
- That Time I Got Reincarnated as a Slime: an analytical companion, evolving abilities, knowledge synthesis and a hub/community that grows with the campaign.

## Companion experience

An original configurable companion can provide:
- Contextual conversation by text first, voice later.
- Lore/codex explanation and region-aware guidance.
- Quest journal, discovery log and campaign recap.
- Build analyst for attributes, character skill tree, weapon active skills, armor sets, rarity and durability.
- Combat coach using aggregate combat events to explain timing, dodge, combos and boss patterns.
- Exploration assistant that offers hints without revealing every secret by default.
- Accessibility controls for voice, captions, verbosity and companion presence.

The companion should be helpful, not omniscient. It must distinguish known game facts from hypotheses and may say it does not know.

## Reactive NPC architecture

NPC behavior is deterministic and authored at the gameplay layer:
- Profile: identity, role, voice style, approved lore, knowledge scope and dialogue boundaries.
- State: location, schedule, quest flags, relationship score and campaign events.
- Memory: campaign-scoped facts only, derived from validated game events.
- Dialogue: AI may paraphrase or generate lines grounded in approved lore and current NPC state; fallback dialogue remains authored.
- Quest generation: AI may suggest variants from approved templates; the quest validator and game engine decide whether a quest is valid.
- Unique bosses: authored attack patterns and telegraphs remain authoritative; AI may select among balanced patterns only through a deterministic director.

## Game-engine authority boundary

Godot remains the sole authority for:
- HP, mana, damage, hitboxes, invulnerability, cooldowns and status effects.
- XP, level, base/derived attributes and skill points.
- Character skill tree and class/alignment restrictions.
- Per-weapon active-skill progression, weapon evolution, durability and repair.
- Inventory, loot rarity, drop tables, reward choice and economy.
- Quest flags, chapter completion, New Game Plus, difficulty and ascension unlocks.
- NPC state transitions, boss phases, respawn and save/load.

The AI receives a limited, typed snapshot of relevant game state. It can return advice or request one of a small set of allowlisted intents. Godot validates every intent against current state and rules. The model never edits save files, grants items, changes stats, spends currency or executes combat directly.

## Shared progression context

The companion can read a read-only profile containing:
- Class and alignment.
- Base attributes and derived statistics.
- Character-wide skill tree.
- Equipped gear and per-weapon skill levels.
- Weapon evolution and armor set bonuses.
- Difficulty tier: Iniciante, Amador, Intermediário, Difícil or Nível Hashirama.
- Ascension form: Oni Superior or Modo Espiritual.
- Chapter, quests, discovered locations and known enemy/boss records.

The companion explains trade-offs; the player chooses. The existing rule remains: weapon active skill progression belongs to each individual weapon, while the character skill tree is independent.

## AI service interfaces

- `GameContextProvider`: exposes a minimal, read-only snapshot.
- `CompanionConversation`: text/voice conversation and interruption.
- `LoreRetriever`: retrieves approved, versioned game lore.
- `MemoryStore`: campaign-scoped, bounded memory derived from game events.
- `IntentValidator`: validates typed intents and rejects invalid/unsafe requests.
- `ModelProvider`: replaceable remote/local inference adapter.
- `FallbackDialogue`: deterministic authored responses when AI is unavailable.
- `TelemetryBudget`: opt-in, privacy-minimized performance and quality metrics.

## Memory boundaries

- Session memory: current conversation; expires.
- Campaign memory: validated quests, NPC interactions and discoveries; isolated per save/campaign.
- Character memory: progression and preferences stored by the game, not inferred by the model.
- World lore: authored, versioned canonical facts shared by all players.

Player must be able to disable companion memory, clear campaign conversation history and configure voice/text. Do not infer sensitive real-world traits.

## Performance and mobile constraints

- Combat, movement, animation and saving must never wait on a model response.
- Use asynchronous requests, strict timeouts, cancellation and response-size limits.
- Cache lore and deterministic help locally.
- Remote inference is optional and requires clear disclosure; local inference is only used after actual device capability checks.
- Test frame time, RAM, battery, network loss and thermal behavior on supported devices, including the Moto G04s target.
- If AI is unavailable, core RPG systems and campaign progression continue unchanged.

## Phased delivery

1. **Phase A — deterministic companion:** codex, authored dialogue, campaign recap and read-only build explanation.
2. **Phase B — text AI:** provider-neutral adapter grounded in approved lore and typed game snapshots; no game-changing tools.
3. **Phase C — campaign memory:** validated event log, isolated per save, review and clear controls.
4. **Phase D — voice:** explicit microphone permission, speech-to-text/text-to-speech, captions and interruption.
5. **Phase E — reactive NPC dialogue:** generated dialogue grounded in NPC profile/state; authored fallback.
6. **Phase F — analyst and coach:** build comparison, combat coaching and boss preparation from verified data.
7. **Phase G — bounded dynamic content:** quest variants and boss pattern selection from prevalidated templates, with engine validation.

## Acceptance tests

- AI outage, timeout or airplane mode does not break combat, saving, inventory or quests.
- Model output cannot change HP, mana, stats, loot, economy, skill ranks or save data.
- Prompt injection in player names, item names, NPC dialogue, quest text or lore cannot alter tool policy.
- Companion cannot reveal undiscovered secrets unless the player requests hints at the configured level.
- Memory never leaks across save slots or campaigns.
- Invalid quest variants and boss patterns are rejected by deterministic validators.
- Companion recommendations match the current class, alignment, weapon, difficulty and progression snapshot.
- Voice denial leaves text and authored dialogue usable.
- Performance budgets are measured on physical devices; no unsupported local model assumptions.

## Research references

- Mushoku Tensei official: https://mushokutensei.jp/introduction/
- Mushoku Tensei: Quest of Memories: https://mushokutensei-qom.bushiroad.com/en/
- Shield Hero official: https://shieldhero-anime.jp/en/1st/
- Shangri-La Frontier official: https://anime.shangrilafrontier.com/1st2nd/en/
- Sword Art Online official: https://www.swordart-online.net/
- Sword Art Online Alicization: https://sao-alicization.com/1st/character/
- Tensura / Kodansha: https://licensing.kodansha.com/title/that-time-i-got-reincarnated-as-a-slime/
- SIMA 2: https://deepmind.google/blog/sima-2-an-agent-that-plays-reasons-and-learns-with-you-in-virtual-3d-worlds/
- NVIDIA ACE: https://www.nvidia.com/en-us/geforce/news/nvidia-ace-autonomous-ai-companions-pubg-naraka-bladepoint/
- Inworld memory: https://docs.inworld.ai/realtime/usage/long-term-memory
