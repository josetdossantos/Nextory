extends RefCounted
class_name NinjaWeaponSkillTree
## Progressão da habilidade ATIVA vinculada a cada arma.
## A árvore geral de habilidades do personagem é independente.

static func upgrade_active(weapon: Dictionary, points: int = 1) -> Dictionary:
	var result := weapon.duplicate(true)
	var current := maxi(0, int(result.get("active_skill_level", 1)))
	var available := maxi(0, int(result.get("skill_points", 0)))
	var maximum := maxi(1, int(result.get("active_skill_max_level", 10)))
	if points <= 0 or available < points or current + points > maximum:
		return {}
	if str(result.get("active_skill", "")).is_empty():
		return {}
	result["active_skill_level"] = current + points
	result["skill_points"] = available - points
	result["active_skill_power"] = float(result.get("active_skill_power", 1.0)) + 0.15 * points
	result["cooldown"] = maxf(1.0, float(result.get("cooldown", 1.0)) * pow(0.98, points))
	result["duration"] = float(result.get("duration", 0.0)) + 0.05 * points
	return result

static func can_cast(weapon: Dictionary, current_mana: int, cooldown_remaining: float) -> bool:
	return not str(weapon.get("active_skill", "")).is_empty() and current_mana >= int(weapon.get("mana_cost", 0)) and cooldown_remaining <= 0.0

static func cast_result(weapon: Dictionary, current_mana: int, cooldown_remaining: float = 0.0) -> Dictionary:
	if not can_cast(weapon, current_mana, cooldown_remaining):
		return {}
	return {
		"skill": str(weapon["active_skill"]),
		"skill_level": maxi(1, int(weapon.get("active_skill_level", 1))),
		"power_multiplier": maxf(0.1, float(weapon.get("active_skill_power", 1.0))),
		"mana_after": current_mana - maxi(0, int(weapon.get("mana_cost", 0))),
		"cooldown": maxf(1.0, float(weapon.get("cooldown", 1.0))),
		"duration": maxf(0.0, float(weapon.get("duration", 0.0)))
	}
