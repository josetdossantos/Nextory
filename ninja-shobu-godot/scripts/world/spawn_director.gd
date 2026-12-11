extends Node
class_name NinjaSpawnDirector
## Respawn por área: monstros comuns em 30 s, elites/chefes de área em 5 min.
## Chefes de capítulo são únicos e não entram na fila de respawn.

signal respawn_due(area_id: String, monster_id: String, monster_data: Dictionary)
signal respawn_scheduled(area_id: String, monster_id: String, seconds: float)

enum MonsterKind { NORMAL, MINI_BOSS, AREA_BOSS, CHAPTER_BOSS, EVENT_BOSS }

const NORMAL_RESPAWN_SECONDS := 30.0
const BOSS_RESPAWN_SECONDS := 300.0

var _pending: Dictionary = {}

func _process(_delta: float) -> void:
	process_respawns()

func schedule_respawn(area_id: String, monster_id: String, kind: MonsterKind, monster_data: Dictionary, now_seconds: float = -1.0) -> bool:
	if area_id.is_empty() or monster_id.is_empty() or kind == MonsterKind.CHAPTER_BOSS:
		return false
	var delay := NORMAL_RESPAWN_SECONDS if kind == MonsterKind.NORMAL else BOSS_RESPAWN_SECONDS
	var now := _clock_seconds() if now_seconds < 0.0 else now_seconds
	var key := _key(area_id, monster_id)
	_pending[key] = {
		"area_id": area_id,
		"monster_id": monster_id,
		"kind": kind,
		"due_at": now + delay,
		"data": monster_data.duplicate(true)
	}
	respawn_scheduled.emit(area_id, monster_id, delay)
	return true

func process_respawns(now_seconds: float = -1.0) -> int:
	var now := _clock_seconds() if now_seconds < 0.0 else now_seconds
	var due_keys: Array[String] = []
	for key in _pending:
		if float(_pending[key].get("due_at", INF)) <= now:
			due_keys.append(str(key))
	due_keys.sort()
	for key in due_keys:
		var entry: Dictionary = _pending[key]
		_pending.erase(key)
		respawn_due.emit(str(entry["area_id"]), str(entry["monster_id"]), entry["data"].duplicate(true))
	return due_keys.size()

func cancel_area(area_id: String) -> void:
	for key in _pending.keys():
		if str(_pending[key].get("area_id", "")) == area_id:
			_pending.erase(key)

func get_pending_count() -> int:
	return _pending.size()

func get_seconds_remaining(area_id: String, monster_id: String, now_seconds: float = -1.0) -> float:
	var entry: Dictionary = _pending.get(_key(area_id, monster_id), {})
	if entry.is_empty():
		return 0.0
	var now := _clock_seconds() if now_seconds < 0.0 else now_seconds
	return maxf(0.0, float(entry["due_at"]) - now)

func _key(area_id: String, monster_id: String) -> String:
	return area_id + "::" + monster_id

func _clock_seconds() -> float:
	return float(Time.get_ticks_msec()) / 1000.0
