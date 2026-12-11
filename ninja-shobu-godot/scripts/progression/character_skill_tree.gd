extends RefCounted
class_name NinjaCharacterSkillTree
## Árvore independente de habilidades do personagem. Não pertence às armas.

const SKILLS := {
	"blade_mastery": {"branch":"combat", "name":"Maestria da Lâmina", "max_rank":5, "requires":[], "classes":["assassin","mage","ninja"], "alignment":"neutral"},
	"combo_flow": {"branch":"combat", "name":"Fluxo de Combate", "max_rank":5, "requires":["blade_mastery"], "classes":["assassin","mage","ninja"], "alignment":"neutral"},
	"precision": {"branch":"combat", "name":"Precisão", "max_rank":5, "requires":["blade_mastery"], "classes":["assassin","ninja"], "alignment":"neutral"},
	"vitality": {"branch":"survival", "name":"Vitalidade", "max_rank":5, "requires":[], "classes":["assassin","mage","ninja"], "alignment":"neutral"},
	"evasion": {"branch":"survival", "name":"Passo Fantasma", "max_rank":5, "requires":["vitality"], "classes":["assassin","ninja"], "alignment":"neutral"},
	"mana_control": {"branch":"arcane", "name":"Controle de Energia", "max_rank":5, "requires":[], "classes":["mage","ninja"], "alignment":"neutral"},
	"light_resonance": {"branch":"light", "name":"Ressonância da Luz", "max_rank":5, "requires":["mana_control"], "classes":["mage","ninja"], "alignment":"light"},
	"dark_resonance": {"branch":"dark", "name":"Ressonância das Trevas", "max_rank":5, "requires":["mana_control"], "classes":["assassin","ninja"], "alignment":"dark"}
}

static func get_skill_catalog() -> Dictionary:
	return SKILLS.duplicate(true)

static func unlock_or_upgrade(state: Dictionary, skill_id: String, points: int = 1) -> Dictionary:
	var definition: Dictionary = SKILLS.get(skill_id, {})
	if definition.is_empty() or points <= 0:
		return {}
	var result := state.duplicate(true)
	var class_id := str(result.get("class_id", ""))
	var alignment := str(result.get("alignment", "neutral"))
	if not definition["classes"].has(class_id):
		return {}
	if str(definition["alignment"]) != "neutral" and str(definition["alignment"]) != alignment:
		return {}
	var learned: Dictionary = result.get("learned_skills", {}).duplicate(true)
	var current := maxi(0, int(learned.get(skill_id, 0)))
	var available := maxi(0, int(result.get("skill_points", 0)))
	if available < points or current + points > int(definition["max_rank"]):
		return {}
	for prerequisite in definition["requires"]:
		if int(learned.get(prerequisite, 0)) < 1:
			return {}
	learned[skill_id] = current + points
	result["learned_skills"] = learned
	result["skill_points"] = available - points
	return result

static func get_rank(state: Dictionary, skill_id: String) -> int:
	return maxi(0, int(state.get("learned_skills", {}).get(skill_id, 0)))
