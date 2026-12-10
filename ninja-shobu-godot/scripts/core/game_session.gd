extends Node
## Estado persistente em memória da sessão. A serialização em disco será adicionada
## com migração versionada antes de ser usada por uma campanha real.

signal state_changed(snapshot: Dictionary)
signal level_up(new_level: int)

const SAVE_SCHEMA_VERSION := 1
const BASE_XP_TO_LEVEL := 100
const XP_STEP_PER_LEVEL := 50

var level: int = 1
var experience: int = 0
var attribute_points: int = 0
var attributes: Dictionary = {
	"strength": 1,
	"dexterity": 1,
	"intelligence": 1,
	"vitality": 1,
}

func experience_to_next_level() -> int:
	return BASE_XP_TO_LEVEL + (level - 1) * XP_STEP_PER_LEVEL

func add_experience(amount: int) -> void:
	if amount <= 0:
		return
	experience += amount
	while experience >= experience_to_next_level():
		experience -= experience_to_next_level()
		level += 1
		attribute_points += 5
		level_up.emit(level)
	_emit_state()

func allocate_attribute(attribute: String, points: int = 1) -> bool:
	if points <= 0 or not attributes.has(attribute) or attribute_points < points:
		return false
	attributes[attribute] = int(attributes[attribute]) + points
	attribute_points -= points
	_emit_state()
	return true

func make_snapshot() -> Dictionary:
	return {
		"schema_version": SAVE_SCHEMA_VERSION,
		"level": level,
		"experience": experience,
		"attribute_points": attribute_points,
		"attributes": attributes.duplicate(true),
	}

func restore_snapshot(snapshot: Dictionary) -> bool:
	if int(snapshot.get("schema_version", -1)) != SAVE_SCHEMA_VERSION:
		return false
	var incoming_attributes: Variant = snapshot.get("attributes", null)
	if not incoming_attributes is Dictionary:
		return false
	for key in attributes:
		if not incoming_attributes.has(key) or int(incoming_attributes[key]) < 1:
			return false
	var incoming_level := int(snapshot.get("level", 0))
	var incoming_xp := int(snapshot.get("experience", -1))
	var incoming_points := int(snapshot.get("attribute_points", -1))
	if incoming_level < 1 or incoming_xp < 0 or incoming_points < 0:
		return false
	level = incoming_level
	experience = incoming_xp
	attribute_points = incoming_points
	attributes = incoming_attributes.duplicate(true)
	_emit_state()
	return true

func reset_session() -> void:
	level = 1
	experience = 0
	attribute_points = 0
	attributes = {"strength": 1, "dexterity": 1, "intelligence": 1, "vitality": 1}
	_emit_state()

func _emit_state() -> void:
	state_changed.emit(make_snapshot())
