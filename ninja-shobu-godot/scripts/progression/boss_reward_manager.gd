extends Node
class_name NinjaBossRewardManager
## Garante escolha única de um presente por chefe de capítulo e recompensa
## exclusiva de evento. O estado deve ser incluído no save da campanha.

signal chapter_reward_claimed(chapter: int, reward: Dictionary)
signal event_reward_granted(event_id: String, reward: Dictionary)

var claimed_chapters: Dictionary = {}
var completed_events: Dictionary = {}

func get_chapter_choices(chapter: int) -> Array[Dictionary]:
	if chapter < 1 or claimed_chapters.has(str(chapter)):
		return []
	return NinjaRpgRules.make_chapter_boss_choices(chapter)

func claim_chapter_reward(chapter: int, reward_id: String) -> Dictionary:
	var key := str(chapter)
	if chapter < 1 or claimed_chapters.has(key):
		return {}
	for reward in NinjaRpgRules.make_chapter_boss_choices(chapter):
		if str(reward.get("id", "")) == reward_id:
			claimed_chapters[key] = reward_id
			chapter_reward_claimed.emit(chapter, reward.duplicate(true))
			return reward.duplicate(true)
	return {}

func grant_event_reward(event_id: String, boss_grade: int) -> Dictionary:
	if event_id.is_empty() or completed_events.has(event_id):
		return {}
	var reward := NinjaRpgRules.make_event_boss_reward(event_id, boss_grade)
	completed_events[event_id] = true
	event_reward_granted.emit(event_id, reward.duplicate(true))
	return reward

func make_snapshot() -> Dictionary:
	return {
		"claimed_chapters": claimed_chapters.duplicate(true),
		"completed_events": completed_events.duplicate(true)
	}

func restore_snapshot(snapshot: Dictionary) -> bool:
	var chapters: Variant = snapshot.get("claimed_chapters", null)
	var events: Variant = snapshot.get("completed_events", null)
	if not chapters is Dictionary or not events is Dictionary:
		return false
	claimed_chapters = chapters.duplicate(true)
	completed_events = events.duplicate(true)
	return true
