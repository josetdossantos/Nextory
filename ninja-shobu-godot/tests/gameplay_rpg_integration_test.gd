extends SceneTree
## Teste de integração do ciclo RPG com a cena jogável principal.

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	assert(packed != null, "Cena principal do Ninja Shobu ausente")
	var game := packed.instantiate()
	root.add_child(game)
	await process_frame
	await physics_frame

	assert(game.equipment_manager != null, "EquipmentManager não foi integrado")
	assert(game.boss_reward_manager != null, "BossRewardManager não foi integrado")
	var weapon: Dictionary = game.equipment_manager.equipped.get("weapon", {})
	assert(str(weapon.get("active_skill", "")) == "tornado", "Arma inicial não possui habilidade ativa")

	game.game_started = true
	game.enemy.global_position = game.player.global_position + Vector3(0, 0, -2)
	var health_before := int(game.enemy_health)
	game._cast_weapon_skill()
	assert(int(game.current_mana) == 40, "Uso da habilidade não consumiu mana")
	assert(int(game.enemy_health) < health_before, "Habilidade da arma não causou dano")

	var xp_before := int(GameSession.experience)
	game._defeat_enemy()
	assert(game.enemy == null, "Inimigo derrotado não foi removido")
	assert(int(GameSession.experience) > xp_before, "Derrotar inimigo não concedeu XP")
	assert(int(game.gold) > 0, "Derrotar inimigo não concedeu ouro")
	assert(not game.equipment_manager.make_snapshot().is_empty(), "Snapshot do equipamento está vazio")

	game.queue_free()
	await process_frame
	print("NINJA_SHOBU_GAMEPLAY_RPG_INTEGRATION_TEST: PASS")
	quit(0)
