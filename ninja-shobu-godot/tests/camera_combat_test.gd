extends SceneTree
## Smoke tests estruturais da cena isolada de câmera e combate.

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var packed := load("res://scenes/camera_combat_test.tscn") as PackedScene
	assert(packed != null, "Cena de teste não pôde ser carregada")
	var scene := packed.instantiate()
	root.add_child(scene)
	await process_frame
	await physics_frame
	assert(scene.get_node_or_null("CameraController") != null, "CameraController ausente")
	assert(scene.get_node_or_null("CameraTargetManager") != null, "CameraTargetManager ausente")
	assert(scene.get_node_or_null("CinematicController") != null, "CinematicController ausente")
	assert(scene.get_node_or_null("AnimationPlayer") != null, "AnimationPlayer ausente")
	assert(scene.get_node_or_null("CameraController/SpringArm3D") != null, "SpringArm3D ausente")
	assert(scene.get_node_or_null("CameraController/SpringArm3D/Camera3D") != null, "Camera3D ausente")
	var manager: NinjaCameraTargetManager = scene.get_node("CameraTargetManager") as NinjaCameraTargetManager
	manager.refresh_targets()
	assert(manager.candidates.size() == 2, "A arena deve conter exatamente dois alvos")
	var chosen: Node3D = manager.select_best_target()
	assert(is_instance_valid(chosen), "Seleção automática não encontrou alvo")
	manager.cycle_target(1)
	assert(manager.current_target != null, "Alternância não selecionou alvo")
	var cinematic: NinjaCinematicController = scene.get_node("CinematicController") as NinjaCinematicController
	assert(cinematic.play_intro(), "A introdução não iniciou")
	assert(cinematic.active_animation == &"intro", "Estado cinematográfico incorreto")
	cinematic.skip()
	assert(cinematic.active_animation == &"", "Cinemática não encerrou")
	assert((scene.get_node("CameraController") as NinjaCameraController).mode == NinjaCameraController.CameraMode.EXPLORATION, "Câmera não retornou à exploração")
	print("CAMERA_COMBAT_TEST: PASS")
	quit(0)
