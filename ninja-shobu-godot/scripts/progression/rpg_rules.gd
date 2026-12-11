extends RefCounted
class_name NinjaRpgRules
## Regras de progressão, classes, atributos, raridade e recompensas.
## Mantém os cálculos fora da apresentação para permitir testes determinísticos.

const RARITIES := [
	"common", "green", "blue", "yellow", "red", "gold", "divine", "dark"
]
const RARITY_LABELS := {
	"common": "Branco", "green": "Verde", "blue": "Azul",
	"yellow": "Amarelo", "red": "Vermelho", "gold": "Dourado",
	"divine": "Branco Divino", "dark": "Negro das Trevas"
}
const BASE_WEIGHTS := [55.0, 22.0, 12.0, 6.0, 3.0, 1.5, 0.4, 0.1]
const CLASS_DEFINITIONS := {
	"assassin": {"name": "Assassino", "strength": 0.85, "dexterity": 1.35, "intelligence": 0.75, "vitality": 0.9, "mastery_xp": 100},
	"mage": {"name": "Mago", "strength": 0.7, "dexterity": 0.85, "intelligence": 1.4, "vitality": 0.85, "mastery_xp": 100},
	"ninja": {"name": "Ninja", "strength": 1.0, "dexterity": 1.0, "intelligence": 1.0, "vitality": 1.0, "mastery_xp": 250}
}

static func calculate_attributes(attributes: Dictionary, equipment_bonus: Dictionary = {}) -> Dictionary:
	var strength := maxi(1, int(attributes.get("strength", 1)))
	var dexterity := maxi(1, int(attributes.get("dexterity", 1)))
	var intelligence := maxi(1, int(attributes.get("intelligence", 1)))
	var vitality := maxi(1, int(attributes.get("vitality", 1)))
	return {
		"max_health": 100 + vitality * 18 + int(equipment_bonus.get("health", 0)),
		"max_mana": 40 + intelligence * 16 + int(equipment_bonus.get("mana", 0)),
		"physical_attack": 8 + strength * 3 + int(equipment_bonus.get("attack", 0)),
		"spell_power": 5 + intelligence * 4 + int(equipment_bonus.get("spell_power", 0)),
		"critical_chance": clampf(0.02 + dexterity * 0.003, 0.0, 0.5),
		"attack_speed": 1.0 + dexterity * 0.012,
		"defense": vitality * 2 + int(equipment_bonus.get("defense", 0)),
		"luck": maxi(0, int(attributes.get("luck", 0)) + int(equipment_bonus.get("luck", 0)))
	}

static func get_class_profile(class_id: String) -> Dictionary:
	return CLASS_DEFINITIONS.get(class_id, {}).duplicate(true)

static func calculate_class_attributes(class_id: String, attributes: Dictionary, equipment_bonus: Dictionary = {}) -> Dictionary:
	var result := calculate_attributes(attributes, equipment_bonus)
	var profile := get_class_profile(class_id)
	if profile.is_empty():
		return {}
	result["physical_attack"] = roundi(float(result["physical_attack"]) * float(profile["strength"]))
	result["attack_speed"] = float(result["attack_speed"]) * float(profile["dexterity"])
	result["spell_power"] = roundi(float(result["spell_power"]) * float(profile["intelligence"]))
	result["max_health"] = roundi(float(result["max_health"]) * float(profile["vitality"]))
	return result

static func can_switch_class(class_id: String, mastery_xp: int) -> bool:
	var profile := get_class_profile(class_id)
	return not profile.is_empty() and mastery_xp >= int(profile.get("mastery_xp", 0))

static func resolve_alignment(light_points: int, dark_points: int) -> String:
	if light_points == dark_points:
		return "neutral"
	return "light" if light_points > dark_points else "dark"

static func can_use_alignment_skill(alignment: String, skill_alignment: String) -> bool:
	return skill_alignment == "neutral" or alignment == skill_alignment

static func roll_rarity(luck: int, boss_grade: int, rng: RandomNumberGenerator) -> String:
	var weights := BASE_WEIGHTS.duplicate()
	var luck_factor := clampf(float(luck), 0.0, 100.0) / 100.0
	var grade_factor := clampf(float(boss_grade), 0.0, 5.0)
	for index in range(1, weights.size()):
		weights[index] *= 1.0 + luck_factor * float(index) * 0.55 + grade_factor * float(index) * 0.12
	var total := 0.0
	for weight in weights:
		total += weight
	var roll := rng.randf() * total
	for index in range(weights.size()):
		roll -= weights[index]
		if roll <= 0.0:
			return RARITIES[index]
	return "common"

static func calculate_reward(base_xp: int, base_gold: int, player_level: int, monster_level: int, boss_grade: int, monster_stats: Dictionary) -> Dictionary:
	var level_factor := clampf(1.0 + float(monster_level - player_level) * 0.08, 0.5, 2.5)
	var grade_factor := 1.0 + float(maxi(0, boss_grade)) * 0.65
	var stat_factor := 1.0 + float(monster_stats.get("power", 0)) / 200.0 + float(monster_stats.get("elite", 0)) * 0.1
	return {
		"xp": maxi(1, roundi(float(base_xp) * level_factor * grade_factor * stat_factor)),
		"gold": maxi(1, roundi(float(base_gold) * level_factor * grade_factor))
	}

static func make_event_boss_reward(event_id: String, boss_grade: int) -> Dictionary:
	return {
		"id": "event_%s_exclusive" % event_id.validate_filename(),
		"type": "event_exclusive",
		"name": "Relíquia do Evento %s" % event_id,
		"rarity": "gold" if boss_grade < 4 else "divine",
		"exclusive": true,
		"boss_grade": maxi(0, boss_grade)
	}

static func make_chapter_boss_choices(chapter: int) -> Array[Dictionary]:
	var safe_chapter := maxi(1, chapter)
	return [
		{"id": "chapter_%d_weapon" % safe_chapter, "type": "weapon", "name": "Lâmina do Capítulo %d" % safe_chapter, "chapter": safe_chapter, "exclusive": true},
		{"id": "chapter_%d_armor" % safe_chapter, "type": "armor", "name": "Armadura do Capítulo %d" % safe_chapter, "chapter": safe_chapter, "exclusive": true},
		{"id": "chapter_%d_power" % safe_chapter, "type": "power", "name": "Poder do Capítulo %d" % safe_chapter, "chapter": safe_chapter, "exclusive": true}
	]

static func weapon_skill_data(weapon: Dictionary) -> Dictionary:
	return {
		"weapon_id": str(weapon.get("id", "")),
		"active_skill": str(weapon.get("active_skill", "")),
		"mana_cost": maxi(0, int(weapon.get("mana_cost", 0))),
		"cooldown": maxf(0.1, float(weapon.get("cooldown", 1.0))),
		"duration": maxf(0.0, float(weapon.get("duration", 0.0))),
		"passive_skill": str(weapon.get("passive_skill", "")),
		"passive_level": maxi(0, int(weapon.get("passive_level", 0)))
	}
