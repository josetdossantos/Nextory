extends SceneTree

const TEST_SETTINGS_PATH := "user://ninja_shobu_settings_test.cfg"

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var settings_script := load("res://scripts/game_settings.gd") as Script
	assert(settings_script != null, "GameSettings script não carregou")
	var settings = settings_script.new()
	settings.storage_path = TEST_SETTINGS_PATH
	assert(settings.load_settings() == OK, "Falha ao carregar configuração inicial")
	assert(settings.set_quality_preset("low"), "Perfil baixo não foi aceito")
	settings.set_render_scale(0.70)
	assert(settings.set_feature_enabled("fog_enabled", true), "Configuração de neblina não foi aceita")
	assert(not settings.set_feature_enabled("unknown_feature", true), "Recurso desconhecido foi aceito")
	assert(settings.save_settings() == OK, "Falha ao persistir configurações")

	var restored = settings_script.new()
	restored.storage_path = TEST_SETTINGS_PATH
	assert(restored.load_settings() == OK, "Falha ao restaurar configurações")
	assert(restored.mode == "manual", "Modo manual não persistiu")
	assert(restored.quality_preset == "low", "Perfil gráfico não persistiu")
	assert(is_equal_approx(restored.render_scale, 0.70), "Escala de renderização não persistiu")
	assert(restored.fog_enabled, "Opção de neblina não persistiu")
	assert(not restored.shadows_enabled, "Perfil baixo deveria manter sombras desativadas")

	var recommendation := restored.detect_recommended_quality()
	assert(recommendation in ["low", "medium", "high", "ultra"], "Detecção retornou perfil inválido")

	var light := DirectionalLight3D.new()
	light.add_to_group("quality_shadow_lights")
	root.add_child(light)
	var environment_node := WorldEnvironment.new()
	environment_node.environment = Environment.new()
	environment_node.add_to_group("quality_environment")
	root.add_child(environment_node)
	var camera := Camera3D.new()
	camera.add_to_group("quality_far_cameras")
	root.add_child(camera)
	var detail := MeshInstance3D.new()
	detail.add_to_group("quality_detail_nodes")
	root.add_child(detail)

	restored.apply_to_scene(self)
	assert(is_equal_approx(root.scaling_3d_scale, 0.70), "Escala real do Viewport não foi aplicada")
	assert(not light.shadow_enabled, "Sombras não foram desativadas no renderizador")
	assert(environment_node.environment.fog_enabled, "Neblina não foi aplicada ao ambiente")
	assert(is_equal_approx(camera.far, 38.0), "Distância de renderização não foi aplicada")
	assert(not detail.visible, "Detalhes não foram ocultados no perfil baixo")

	light.free()
	environment_node.free()
	camera.free()
	detail.free()
	settings.free()
	restored.free()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(TEST_SETTINGS_PATH))
	print("GAME_SETTINGS_TESTS: PASS (persistência, recomendação, escala 3D e parâmetros gráficos)")
	quit(0)
