extends RefCounted
class_name NinjaWeaponSkillTree
## A habilidade ativa e a árvore passiva pertencem à arma, não ao personagem.

static func upgrade_passive(weapon: Dictionary, points: int = 1) -> Dictionary:
	var result := weapon.duplicate(true)
	var current := maxi(0, int(result.get("passive_level", 0)))
	var available := maxi(0, int(result.get("skill_points", 0)))
	if points <= 0 or available < points:
		return {}
	result["passive_level"] = current + points
	result["skill_points"] = available - points
	result["passive_bonus"] = float(result.get("passive_bonus", 0.0)) + 0.05 * points
	return result

static func can_cast(weapon: Dictionary, current_mana: int, cooldown_remaining: float) -> bool:
	return not str(weapon.get("active_skill", "")).is_empty() and current_mana >= int(weapon.get("mana_cost", 0)) and cooldown_remaining <= 0.0

static func cast_result(weapon: Dictionary, current_mana: int) -> Dictionary:
	if not can_cast(weapon, current_mana, 0.0):
		return {}
	return {
		"skill": str(weapon["active_skill"]),
		"mana_after": current_mana - maxi(0, int(weapon.get("mana_cost", 0))),
		"cooldown": maxf(0.1, float(weapon.get("cooldown", 1.0))),
		"duration": maxf(0.0, float(weapon.get("duration", 0.0)))
	}
