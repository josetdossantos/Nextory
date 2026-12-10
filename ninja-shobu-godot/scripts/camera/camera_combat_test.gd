extends Node3D
## Cena isolada de validação da câmera, seleção de alvos e cinematografia.

const CAMERA_SCRIPT = preload("res://scripts/camera/camera_controller.gd")
const TARGET_SCRIPT = preload("res://scripts/camera/camera_target_manager.gd")
const CINEMATIC_SCRIPT = preload("res://scripts/camera/cinematic_controller.gd")
const ENEMY_SCRIPT = preload("res://scripts/camera/test_enemy.gd")
const MOBILE_CONTROLS_SCRIPT = preload("res://scripts/mobile_controls.gd")

var player: CharacterBody3D
var camera_pivot: Node3D
var spring_arm: SpringArm3D
var camera: Camera3D
var camera_controller: NinjaCameraController
var target_manager: NinjaCameraTargetManager
var cinematic_controller: NinjaCinematicController
var animation_player: AnimationPlayer
var enemies: Array[CharacterBody3D] = []
var status_label: Label
var look_touch_id := -1
var mobile_controls: Control
var mobile_move := Vector2.ZERO

func _ready() -> void:
	_build_arena()
	_build_player()
	_build_camera_system()
	_build_enemies()
	_build_cinematic_system()
	_build_interface()
	set_process_unhandled_input(true)

func _physics_process(delta: float) -> void:
	if not is_instance_valid(player) or cinematic_controller.active_animation != &"":
		return
	var keyboard := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	var movement := mobile_move if mobile_move.length() > 0.05 else keyboard
	var direction := Vector3(movement.x, 0.0, movement.y).rotated(Vector3.UP, camera_controller.yaw)
	if direction.length_squared() > 0.001:
		direction = direction.normalized()
		player.rotation.y = lerp_angle(player.rotation.y, atan2(-direction.x, -direction.z), 10.0 * delta)
	player.velocity.x = direction.x * 4.2
	player.velocity.z = direction.z * 4.2
	if not player.is_on_floor():
		player.velocity.y -= 22.0 * delta
	else:
		player.velocity.y = 0.0
	player.move_and_slide()

func _process(_delta: float) -> void:
	if is_instance_valid(target_manager) and is_instance_valid(target_manager.current_target):
		status_label.text = "COMBATE • Alvo: %s  |  [T] alternar  [ESC] liberar" % target_manager.current_target.name
	else:
		status_label.text = "EXPLORAÇÃO • [B] selecionar alvo  [C] introdução"

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_B:
				target_manager.select_best_target()
			KEY_T:
				target_manager.cycle_target(1)
			KEY_ESCAPE:
				if cinematic_controller.active_animation != &"":
					cinematic_controller.skip()
				else:
					target_manager.clear_target()
			KEY_C:
				cinematic_controller.play_intro()
			KEY_R:
				camera_controller.reset_view()
	elif event is InputEventScreenDrag:
		camera_controller.add_look_delta(event.relative)

func _build_arena() -> void:
	var environment := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.025, 0.035, 0.06)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.65, 0.68, 0.78)
	env.ambient_light_energy = 0.8
	environment.environment = env
	add_child(environment)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -25, 0)
	sun.light_energy = 1.1
	add_child(sun)
	_add_box("ArenaFloor", Vector3(0, -0.15, 0), Vector3(18, 0.3, 18), Color(0.16, 0.18, 0.21), true)
	_add_box("NorthWall", Vector3(0, 1.5, -9), Vector3(18, 3, 0.35), Color(0.25, 0.22, 0.2), true)
	_add_box("SouthWall", Vector3(0, 1.5, 9), Vector3(18, 3, 0.35), Color(0.25, 0.22, 0.2), true)
	_add_box("EastWall", Vector3(9, 1.5, 0), Vector3(0.35, 3, 18), Color(0.25, 0.22, 0.2), true)
	_add_box("WestWall", Vector3(-9, 1.5, 0), Vector3(0.35, 3, 18), Color(0.25, 0.22, 0.2), true)
	_add_box("Obstacle", Vector3(3.2, 0.65, -1.0), Vector3(1.3, 1.3, 1.0), Color(0.34, 0.22, 0.14), true)

func _add_box(node_name: String, at: Vector3, dimensions: Vector3, tint: Color, collision: bool) -> void:
	var root: Node3D = StaticBody3D.new() if collision else Node3D.new()
	root.name = node_name
	root.position = at
	if collision:
		root.collision_layer = 2
	var mesh_instance := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = dimensions
	mesh_instance.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.85
	mesh_instance.material_override = material
	root.add_child(mesh_instance)
	if collision:
		var shape_node := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = dimensions
		shape_node.shape = shape
		root.add_child(shape_node)
	add_child(root)

func _build_player() -> void:
	player = CharacterBody3D.new()
	player.name = "TestPlayer"
	player.collision_mask = 3
	player.position = Vector3(0, 0.1, 3.0)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.35
	capsule.height = 1.8
	collision.shape = capsule
	collision.position.y = 0.9
	player.add_child(collision)
	_add_character_visual(player, Color(0.12, 0.2, 0.32), Color(0.72, 0.16, 0.09))
	add_child(player)

func _add_character_visual(parent: Node3D, body_color: Color, accent_color: Color) -> void:
	var body := MeshInstance3D.new()
	var body_mesh := CapsuleMesh.new()
	body_mesh.radius = 0.34
	body_mesh.height = 1.3
	body.mesh = body_mesh
	body.position.y = 1.0
	var material := StandardMaterial3D.new()
	material.albedo_color = body_color
	body.material_override = material
	parent.add_child(body)
	var head := MeshInstance3D.new()
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.22
	head_mesh.height = 0.44
	head.mesh = head_mesh
	head.position.y = 1.82
	var head_material := StandardMaterial3D.new()
	head_material.albedo_color = Color(0.68, 0.52, 0.42)
	head.material_override = head_material
	parent.add_child(head)
	var sash := MeshInstance3D.new()
	var sash_mesh := BoxMesh.new()
	sash_mesh.size = Vector3(0.62, 0.18, 0.4)
	sash.mesh = sash_mesh
	sash.position = Vector3(0, 1.15, -0.12)
	var sash_material := StandardMaterial3D.new()
	sash_material.albedo_color = accent_color
	sash.material_override = sash_material
	parent.add_child(sash)

func _build_camera_system() -> void:
	camera_pivot = Node3D.new()
	camera_pivot.name = "CameraPivot"
	camera_pivot.position = player.global_position + Vector3.UP * 1.25
	add_child(camera_pivot)
	spring_arm = SpringArm3D.new()
	spring_arm.name = "SpringArm3D"
	spring_arm.spring_length = 4.5
	spring_arm.margin = 0.18
	spring_arm.collision_mask = 2
	var arm_shape := SphereShape3D.new()
	arm_shape.radius = 0.22
	spring_arm.shape = arm_shape
	camera_pivot.add_child(spring_arm)
	camera = Camera3D.new()
	camera.name = "Camera3D"
	camera.fov = 70.0
	camera.far = 100.0
	spring_arm.add_child(camera)
	camera_controller = CAMERA_SCRIPT.new() as NinjaCameraController
	camera_controller.name = "CameraController"
	camera_controller.set("follow_target", player)
	camera_controller.set("spring_arm", spring_arm)
	camera_controller.set("camera", camera)
	camera_controller.set("follow_speed", 9.0)
	camera_controller.set("touch_sensitivity", 0.0045)
	camera_controller.set("exploration_distance", 4.5)
	camera_controller.yaw = 0.0
	camera_controller.pitch = deg_to_rad(-15.0)
	camera_pivot.add_child(camera_controller)
	# O controlador é o pivô: o braço e a câmera são filhos dele.
	camera_pivot.remove_child(spring_arm)
	camera_pivot.remove_child(camera_controller)
	camera_controller.add_child(spring_arm)
	camera_controller.set("spring_arm", spring_arm)
	camera_controller.set("camera", camera)
	add_child(camera_controller)
	camera_controller.global_position = player.global_position + Vector3.UP * 1.25
	camera_controller.set("follow_target", player)

	target_manager = TARGET_SCRIPT.new() as NinjaCameraTargetManager
	target_manager.name = "CameraTargetManager"
	target_manager.set("player", player)
	target_manager.set("camera_controller", camera_controller)
	add_child(target_manager)
	camera_controller.set("target_manager", target_manager)

func _build_enemies() -> void:
	var positions := [Vector3(-2.5, 0.1, -3.0), Vector3(3.0, 0.1, -4.0)]
	for index in range(2):
		var enemy := CharacterBody3D.new()
		enemy.name = "Enemy_%02d" % (index + 1)
		enemy.collision_mask = 3
		enemy.position = positions[index]
		var collision := CollisionShape3D.new()
		var capsule := CapsuleShape3D.new()
		capsule.radius = 0.36
		capsule.height = 1.8
		collision.shape = capsule
		collision.position.y = 0.9
		enemy.add_child(collision)
		_add_character_visual(enemy, Color(0.28, 0.1, 0.12), Color(0.12, 0.28, 0.34))
		enemy.set_script(ENEMY_SCRIPT)
		enemy.set("player", player)
		add_child(enemy)
		enemies.append(enemy)

func _build_cinematic_system() -> void:
	animation_player = AnimationPlayer.new()
	animation_player.name = "AnimationPlayer"
	add_child(animation_player)
	var library := AnimationLibrary.new()
	var intro := Animation.new()
	intro.length = 3.5
	intro.loop_mode = Animation.LOOP_NONE
	var position_track := intro.add_track(Animation.TYPE_VALUE)
	intro.track_set_path(position_track, NodePath("../CameraController:position"))
	intro.track_insert_key(position_track, 0.0, camera_controller.position + Vector3(0, 2.0, 7.0))
	intro.track_insert_key(position_track, 1.7, camera_controller.position + Vector3(0, 1.0, 3.0))
	intro.track_insert_key(position_track, 3.5, camera_controller.position)
	intro.track_set_interpolation_type(position_track, Animation.INTERPOLATION_CUBIC)
	var rotation_track := intro.add_track(Animation.TYPE_VALUE)
	intro.track_set_path(rotation_track, NodePath("../CameraController:rotation"))
	intro.track_insert_key(rotation_track, 0.0, Vector3(deg_to_rad(-12), deg_to_rad(12), 0))
	intro.track_insert_key(rotation_track, 1.7, Vector3(deg_to_rad(-18), deg_to_rad(-8), 0))
	intro.track_insert_key(rotation_track, 3.5, Vector3(deg_to_rad(-15), 0, 0))
	intro.track_set_interpolation_type(rotation_track, Animation.INTERPOLATION_CUBIC)
	library.add_animation(&"intro", intro)
	animation_player.add_animation_library(&"", library)
	cinematic_controller = CINEMATIC_SCRIPT.new() as NinjaCinematicController
	cinematic_controller.name = "CinematicController"
	cinematic_controller.set("animation_player", animation_player)
	cinematic_controller.set("camera_controller", camera_controller)
	cinematic_controller.set("gameplay_root", self)
	add_child(cinematic_controller)
	animation_player.animation_finished.connect(cinematic_controller._on_animation_finished)

func _build_interface() -> void:
	var layer := CanvasLayer.new()
	layer.name = "TestInterface"
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(14, 14)
	panel.custom_minimum_size = Vector2(450, 76)
	layer.add_child(panel)
	var column := VBoxContainer.new()
	panel.add_child(column)
	status_label = Label.new()
	status_label.text = "EXPLORAÇÃO"
	column.add_child(status_label)
	var help := Label.new()
	help.text = "B: selecionar • T: alternar • C: cinemática • ESC: liberar/pular • R: recentralizar"
	column.add_child(help)
	var intro_button := Button.new()
	intro_button.text = "Reproduzir introdução"
	intro_button.pressed.connect(func(): cinematic_controller.play_intro())
	column.add_child(intro_button)

	var target_button := Button.new()
	target_button.text = "Selecionar alvo"
	target_button.pressed.connect(func(): target_manager.select_best_target())
	column.add_child(target_button)
	var cycle_button := Button.new()
	cycle_button.text = "Alternar inimigo"
	cycle_button.pressed.connect(func(): target_manager.cycle_target(1))
	column.add_child(cycle_button)

	mobile_controls = Control.new()
	mobile_controls.name = "MobileControls"
	mobile_controls.set_script(MOBILE_CONTROLS_SCRIPT)
	mobile_controls.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mobile_controls.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(mobile_controls)
	mobile_controls.move_changed.connect(_on_mobile_move_changed)
	mobile_controls.look_dragged.connect(_on_mobile_look_dragged)
	mobile_controls.attack_pressed.connect(_on_mobile_attack)

func _on_mobile_move_changed(value: Vector2) -> void:
	mobile_move = value

func _on_mobile_look_dragged(delta_pixels: Vector2) -> void:
	camera_controller.add_look_delta(delta_pixels)

func _on_mobile_attack() -> void:
	if is_instance_valid(target_manager.current_target):
		target_manager.current_target.call("take_damage", 25)
