extends SceneTree
## Smoke tests para os novos contratos de arquitetura e cena de benchmark.

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var session_script := load("res://scripts/core/game_session.gd") as Script
	assert(session_script != null, "GameSession não pôde ser carregado")
	var save_path := "user://ninja_shobu_architecture_test_save.json"
	_remove_test_save(save_path)
	var session: Variant = session_script.new()
	session.configure_save_path(save_path)
	root.add_child(session)
	session.add_experience(100)
	assert(session.level == 2, "XP não promoveu o personagem")
	assert(session.attribute_points == 5, "Pontos de atributo incorretos")
	assert(session.allocate_attribute("strength", 2), "Alocação de atributo falhou")
	assert(int(session.attributes["strength"]) == 3, "Atributo não foi atualizado")
	assert(FileAccess.file_exists(save_path), "Mudança de progresso não foi salva em disco")
	var snapshot: Dictionary = session.make_snapshot()
	assert(session.restore_snapshot(snapshot), "Snapshot válido foi rejeitado")
	assert(not session.restore_snapshot({"schema_version": 999}), "Versão de save incompatível foi aceita")

	var reloaded_session: Variant = session_script.new()
	reloaded_session.configure_save_path(save_path)
	root.add_child(reloaded_session)
	assert(reloaded_session.level == 2, "Nível não foi restaurado após recriar a sessão")
	assert(reloaded_session.attribute_points == 5, "Pontos de atributo não foram restaurados")
	assert(int(reloaded_session.attributes["strength"]) == 3, "Atributos não foram restaurados")
	_remove_test_save(save_path)

	var performance := root.get_node_or_null("PerformanceManager")
	assert(performance != null, "PerformanceManager não foi carregado")
	performance.set_quality_preset(0)
	var graphics_metrics: Dictionary = performance.get_telemetry()
	assert(is_equal_approx(float(graphics_metrics["resolution_scale_applied"]), float(graphics_metrics["resolution_scale"])), "Escala de resolução 3D não foi aplicada ao viewport")

	var packed := load("res://scenes/benchmark/benchmark_arena.tscn") as PackedScene
	assert(packed != null, "Cena de benchmark não pôde ser carregada")
	var arena := packed.instantiate()
	root.add_child(arena)
	await process_frame
	assert(arena.get_active_enemy_count() == 4, "Perfil inicial deveria criar quatro inimigos")
	arena.set_enemy_count(16)
	await process_frame
	assert(arena.get_active_enemy_count() == 16, "Escala para 16 inimigos falhou")
	arena.set_enemy_count(32)
	await process_frame
	assert(arena.get_active_enemy_count() == 32, "Escala para 32 inimigos falhou")
	print("NINJA_SHOBU_ARCHITECTURE_TEST: PASS")
	quit(0)

func _remove_test_save(base_path: String) -> void:
	for suffix in ["", ".bak", ".tmp"]:
		var path: String = base_path + suffix
		if FileAccess.file_exists(path):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
