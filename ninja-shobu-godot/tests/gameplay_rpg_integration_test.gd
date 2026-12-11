extends SceneTree
## Teste de integração do ciclo RPG com a cena jogável principal.

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	# Keep the autoload session save isolated from the player's normal save.
	GameSession.configure_save_path("user://ninja_shobu_game_session_integration_test.json")
	var packed := load("res://scenes/main.tscn") as PackedScene
	assert(packed != null, "Cena principal do Ninja Shobu ausente")
	var game := packed.instantiate()
	game.rpg_save_path = "user://ninja_shobu_gameplay_integration_test.json"
	root.add_child(game)
	await process_frame
	await physics_frame

	assert(game.equipment_manager != null, "EquipmentManager não foi integrado")
	assert(game.boss_reward_manager != null, "BossRewardManager não foi integrado")
	var weapon: Dictionary = game.equipment_manager.equipped.get("weapon", {})
	assert(str(weapon.get("active_skill", "")) == "tornado", "Arma inicial não possui habilidade ativa")

	game.game_started = true
	game.enemy.global_position = game.player.global_position + Vector3(0, 0, -2)
	game.enemy_health = 30
	var mana_cost := int(weapon.get("mana_cost", 0))
	game.current_mana = maxi(60, mana_cost)
	var mana_before := int(game.current_mana)
	var gold_before := int(game.gold)
	var level_before := int(GameSession.level)
	var xp_before := int(GameSession.experience)
	var inventory_before := game.equipment_manager.inventory.size()
	game._cast_weapon_skill()
	assert(int(game.current_mana) == mana_before - mana_cost, "Uso da habilidade não consumiu a mana esperada")
	assert(game.enemy == null, "Habilidade letal não concluiu o fluxo de derrota")
	assert(GameSession.level > level_before or (GameSession.level == level_before and GameSession.experience > xp_before), "Derrotar inimigo não concedeu XP")
	assert(int(game.gold) > gold_before, "Derrotar inimigo não concedeu ouro")
	assert(game.equipment_manager.inventory.size() > inventory_before, "Derrotar inimigo não concedeu loot ao inventário")

	var saved_payload: Dictionary = game.rpg_save_manager.call("load_game")
	assert(not saved_payload.is_empty(), "Save RPG não pôde ser lido após a recompensa")
	assert(saved_payload.get("equipment", {}) is Dictionary, "Save não contém snapshot do equipamento")
	assert(saved_payload.get("boss_rewards", {}) is Dictionary, "Save não contém snapshot das recompensas")
	assert(saved_payload.get("character_progression", {}) is Dictionary, "Save não contém progressão do personagem")
	assert(saved_payload.get("game_session", {}) is Dictionary, "Save não contém snapshot da sessão")
	assert(int(saved_payload["game_session"].get("level", 0)) == GameSession.level, "Save não persistiu o nível")
	assert(int(saved_payload["game_session"].get("experience", -1)) == GameSession.experience, "Save não persistiu a experiência")
	assert(saved_payload["game_session"].get("attributes", {}) == GameSession.attributes, "Save não persistiu os atributos")
	assert(int(saved_payload.get("gold", -1)) == int(game.gold), "Save não persistiu o ouro atualizado")
	assert(int(saved_payload.get("current_mana", -1)) == int(game.current_mana), "Save não persistiu a mana atual")

	var equipment_script := load("res://scripts/inventory/equipment_manager.gd")
	var restored_equipment = equipment_script.new()
	root.add_child(restored_equipment)
	assert(restored_equipment.restore_snapshot(saved_payload["equipment"]), "Snapshot salvo do equipamento não restaurou")
	assert(restored_equipment.inventory.size() == game.equipment_manager.inventory.size(), "Inventário restaurado diverge do inventário salvo")
	assert(restored_equipment.equipped == game.equipment_manager.equipped, "Equipamento equipado não foi restaurado")
	restored_equipment.queue_free()

	# Exercise a save above the old base mana cap to catch load-order regressions.
	GameSession.attributes["intelligence"] = 3
	GameSession.add_experience(45)
	GameSession.save_now()
	game._refresh_derived_stats()
	var expected_session: Dictionary = GameSession.make_snapshot()
	assert(game.max_mana >= 88, "Atributos não aumentaram o limite de mana")
	game.current_mana = 75
	game._save_rpg_state()
	var game_equipment_snapshot: Dictionary = game.equipment_manager.make_snapshot()
	var expected_gold := int(game.gold)
	var expected_inventory_size := game.equipment_manager.inventory.size()
	game.queue_free()
	await process_frame
	GameSession.reset_session()

	var restored_game := packed.instantiate()
	restored_game.rpg_save_path = "user://ninja_shobu_gameplay_integration_test.json"
	root.add_child(restored_game)
	await process_frame
	await physics_frame
	assert(restored_game.max_mana >= 88, "Limite de mana não foi recalculado ao carregar")
	assert(restored_game.current_mana == 75, "Mana salva acima do limite inicial foi truncada durante a restauração")
	assert(restored_game.gold == expected_gold, "Ouro não sobreviveu ao ciclo salvar/carregar")
	assert(GameSession.make_snapshot() == expected_session, "Nível, XP, pontos e atributos não sobreviveram ao ciclo salvar/carregar")
	assert(restored_game.equipment_manager.inventory.size() == expected_inventory_size, "Inventário não sobreviveu ao ciclo salvar/carregar")
	assert(restored_game.equipment_manager.make_snapshot() == game_equipment_snapshot, "Equipamento/inventário não sobreviveram ao ciclo salvar/carregar")
	restored_game.queue_free()
	await process_frame
	print("NINJA_SHOBU_GAMEPLAY_RPG_INTEGRATION_TEST: PASS")
	quit(0)
