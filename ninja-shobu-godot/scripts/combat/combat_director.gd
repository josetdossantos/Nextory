extends Node
class_name NinjaCombatDirector
## Serviço de combate independente de apresentação. Personagens registram sua
## equipe e vida; animações e hitboxes chamam apply_damage após validar o acerto.

signal combatant_registered(combatant: Node, team_id: int)
signal damage_applied(attacker: Node, target: Node, amount: int, remaining_health: int)
signal combatant_defeated(combatant: Node, defeated_by: Node)

var _combatants: Dictionary = {}

func register_combatant(combatant: Node, max_health: int, team_id: int) -> bool:
	if not is_instance_valid(combatant) or max_health <= 0:
		return false
	var key := combatant.get_instance_id()
	_combatants[key] = {
		"node": weakref(combatant),
		"team": team_id,
		"health": max_health,
		"max_health": max_health,
	}
	combatant.tree_exiting.connect(_on_combatant_exiting.bind(key), CONNECT_ONE_SHOT)
	combatant_registered.emit(combatant, team_id)
	return true

func apply_damage(attacker: Node, target: Node, amount: int) -> bool:
	if amount <= 0 or not is_instance_valid(attacker) or not is_instance_valid(target):
		return false
	var attacker_key := attacker.get_instance_id()
	var target_key := target.get_instance_id()
	if not _combatants.has(attacker_key) or not _combatants.has(target_key):
		return false
	var source: Dictionary = _combatants[attacker_key]
	var victim: Dictionary = _combatants[target_key]
	if int(source["team"]) == int(victim["team"]) or int(victim["health"]) <= 0:
		return false
	var remaining := maxi(0, int(victim["health"]) - amount)
	victim["health"] = remaining
	_combatants[target_key] = victim
	damage_applied.emit(attacker, target, amount, remaining)
	if remaining == 0:
		combatant_defeated.emit(target, attacker)
	return true

func get_health(combatant: Node) -> int:
	if not is_instance_valid(combatant):
		return 0
	var entry: Dictionary = _combatants.get(combatant.get_instance_id(), {})
	return int(entry.get("health", 0))

func unregister_combatant(combatant: Node) -> void:
	if is_instance_valid(combatant):
		_combatants.erase(combatant.get_instance_id())

func _on_combatant_exiting(instance_id: int) -> void:
	_combatants.erase(instance_id)
