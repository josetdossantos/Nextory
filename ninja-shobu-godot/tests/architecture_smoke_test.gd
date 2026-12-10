extends SceneTree
## Smoke tests para os novos contratos de arquitetura e cena de benchmark.

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var session_script := load("res://scripts/core/game_session.gd") as Script
	assert(session_script != null, "GameSession não pôde ser carregado")
	var session := session_script.new()
	root.add_child(session)
	session.add_experience(100)
	assert(session.level == 2, "XP não promoveu o personagem")
	assert(session.attribute_points == 5, "Pontos de atributo incorretos")
	assert(session.allocate_attribute("strength", 2), "Alocação de atributo falhou")
	assert(int(session.attributes["strength"]) == 3, "Atributo não foi atualizado")
	var snapshot: Dictionary = session.make_snapshot()
	assert(session.restore_snapshot(snapshot), "Snapshot válido foi rejeitado")
	assert(not session.restore_snapshot({"schema_version": 999}), "Versão de save incompatível foi aceita")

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
