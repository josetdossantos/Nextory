extends Node3D
## Protótipo de ação 3D: movimentação, câmera, combate e controles multitoque.
const MOVE_SPEED := 5.2
const TURN_SPEED := 10.0
const CAMERA_DISTANCE := 7.5
const CAMERA_HEIGHT := 4.2
const PLAYER_MAX_HEALTH := 100
const ENEMY_MAX_HEALTH := 100

var player: CharacterBody3D
var enemy: CharacterBody3D
var camera_pivot: Node3D
var camera: Camera3D
var mobile_controls: Control
var status_label: Label
var mobile_move := Vector2.ZERO
var yaw := 0.0
var player_health := PLAYER_MAX_HEALTH
var enemy_health := ENEMY_MAX_HEALTH
var attack_cooldown := 0.0
var enemy_attack_cooldown := 0.0
var dodge_timer := 0.0
var dodge_direction := Vector3.ZERO
var is_blocking := false
var mobile_blocking := false

func _ready() -> void:
	_setup_input()
	_build_environment()
	_build_player()
	_build_enemy()
	_build_camera()
	_build_hud()

func _physics_process(delta: float) -> void:
	if player == null:
		return
	attack_cooldown = maxf(0.0, attack_cooldown - delta)
	enemy_attack_cooldown = maxf(0.0, enemy_attack_cooldown - delta)
	dodge_timer = maxf(0.0, dodge_timer - delta)
	is_blocking = mobile_blocking or Input.is_action_pressed("block")
	if Input.is_action_just_pressed("dodge"):
		_start_dodge()

	var input_2d := mobile_move if mobile_move.length() > 0.05 else Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var direction := Vector3(input_2d.x, 0.0, input_2d.y).rotated(Vector3.UP, yaw)
	if direction.length_squared() > 0.001:
		direction = direction.normalized()
		player.rotation.y = lerp_angle(player.rotation.y, atan2(-direction.x, -direction.z), TURN_SPEED * delta)
	player.velocity.x = direction.x * MOVE_SPEED
	player.velocity.z = direction.z * MOVE_SPEED
	if dodge_timer > 0.0:
		player.velocity.x = dodge_direction.x * MOVE_SPEED * 2.25
		player.velocity.z = dodge_direction.z * MOVE_SPEED * 2.25
	if not player.is_on_floor():
		player.velocity.y -= 22.0 * delta
	elif Input.is_action_just_pressed("jump"):
		_jump()
	player.move_and_slide()
	camera_pivot.global_position = player.global_position + Vector3(0, 1.0, 0)

	if Input.is_action_just_pressed("attack"):
		_try_attack()
	if enemy != null and is_instance_valid(enemy):
		_update_enemy(delta)
	_update_hud_text()

func _update_enemy(delta: float) -> void:
	var to_player := player.global_position - enemy.global_position
	to_player.y = 0.0
	var distance := to_player.length()
	if distance > 1.55:
		var direction := to_player.normalized()
		enemy.velocity.x = direction.x * 2.15
		enemy.velocity.z = direction.z * 2.15
		enemy.rotation.y = lerp_angle(enemy.rotation.y, atan2(-direction.x, -direction.z), 7.0 * delta)
	else:
		enemy.velocity.x = move_toward(enemy.velocity.x, 0.0, 12.0 * delta)
		enemy.velocity.z = move_toward(enemy.velocity.z, 0.0, 12.0 * delta)
		if enemy_attack_cooldown <= 0.0:
			enemy_attack_cooldown = 1.35
			if dodge_timer <= 0.0:
				player_health = maxi(0, player_health - (5 if is_blocking else 14))
	if not enemy.is_on_floor():
		enemy.velocity.y -= 22.0 * delta
	else:
		enemy.velocity.y = 0.0
	enemy.move_and_slide()

func _setup_input() -> void:
	_add_key_action("move_forward", KEY_W)
	_add_key_action("move_back", KEY_S)
	_add_key_action("move_left", KEY_A)
	_add_key_action("move_right", KEY_D)
	_add_key_action("jump", KEY_SPACE)
	_add_key_action("attack", KEY_J)
	_add_key_action("block", KEY_K)
	_add_key_action("dodge", KEY_L)

func _add_key_action(action: StringName, key: Key) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var event := InputEventKey.new()
	event.physical_keycode = key
	InputMap.action_add_event(action, event)

func _build_environment() -> void:
	var world_environment := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color(0.035, 0.045, 0.07)
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.48, 0.54, 0.68)
	environment.ambient_light_energy = 0.7
	world_environment.environment = environment
	add_child(world_environment)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.2
	sun.shadow_enabled = false
	add_child(sun)

	var floor_body := StaticBody3D.new()
	floor_body.name = "ArenaFloor"
	var floor_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(48, 48)
	floor_mesh.mesh = plane
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color(0.105, 0.13, 0.17)
	floor_material.roughness = 0.92
	floor_mesh.material_override = floor_material
	floor_body.add_child(floor_mesh)
	var floor_collision := CollisionShape3D.new()
	var floor_shape := BoxShape3D.new()
	floor_shape.size = Vector3(48, 0.2, 48)
	floor_collision.shape = floor_shape
	floor_collision.position.y = -0.1
	floor_body.add_child(floor_collision)
	add_child(floor_body)

	for index in range(12):
		var angle := TAU * float(index) / 12.0
		var marker := MeshInstance3D.new()
		var ring := CylinderMesh.new()
		ring.top_radius = 0.09
		ring.bottom_radius = 0.09
		ring.height = 0.035
		marker.mesh = ring
		marker.position = Vector3(cos(angle) * 7.0, 0.02, sin(angle) * 7.0)
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(0.58, 0.31, 0.12)
		marker.material_override = material
		add_child(marker)

func _build_player() -> void:
	player = CharacterBody3D.new()
	player.name = "Player"
	player.position = Vector3(0, 0.08, 0)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.38
	capsule.height = 1.75
	collision.shape = capsule
	collision.position.y = 0.88
	player.add_child(collision)
	var rig := Node3D.new()
	rig.name = "HumanoidPrototype"
	player.add_child(rig)
	_add_capsule_part(rig, "Torso", Vector3(0, 1.02, 0), Vector3(0.48, 0.72, 0.3), Color(0.12, 0.16, 0.23))
	_add_sphere_part(rig, "Head", Vector3(0, 1.62, 0), 0.22, Color(0.72, 0.57, 0.43))
	_add_capsule_part(rig, "LeftArm", Vector3(-0.34, 1.02, 0), Vector3(0.17, 0.58, 0.17), Color(0.17, 0.21, 0.29), Vector3(0, 0, -0.18))
	_add_capsule_part(rig, "RightArm", Vector3(0.34, 1.02, 0), Vector3(0.17, 0.58, 0.17), Color(0.17, 0.21, 0.29), Vector3(0, 0, 0.18))
	_add_capsule_part(rig, "LeftLeg", Vector3(-0.14, 0.43, 0), Vector3(0.19, 0.64, 0.2), Color(0.09, 0.11, 0.16))
	_add_capsule_part(rig, "RightLeg", Vector3(0.14, 0.43, 0), Vector3(0.19, 0.64, 0.2), Color(0.09, 0.11, 0.16))
	add_child(player)

func _build_enemy() -> void:
	enemy = CharacterBody3D.new()
	enemy.name = "TrainingRival"
	enemy.position = Vector3(0, 0.08, -4.0)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.4
	capsule.height = 1.75
	collision.shape = capsule
	collision.position.y = 0.88
	enemy.add_child(collision)
	var rig := Node3D.new()
	rig.name = "RivalHumanoid"
	enemy.add_child(rig)
	_add_capsule_part(rig, "Torso", Vector3(0, 1.02, 0), Vector3(0.49, 0.74, 0.31), Color(0.34, 0.09, 0.08))
	_add_sphere_part(rig, "Head", Vector3(0, 1.62, 0), 0.22, Color(0.65, 0.48, 0.37))
	_add_capsule_part(rig, "LeftArm", Vector3(-0.34, 1.02, 0), Vector3(0.17, 0.58, 0.17), Color(0.22, 0.1, 0.1))
	_add_capsule_part(rig, "RightArm", Vector3(0.34, 1.02, 0), Vector3(0.17, 0.58, 0.17), Color(0.22, 0.1, 0.1))
	_add_capsule_part(rig, "LeftLeg", Vector3(-0.14, 0.43, 0), Vector3(0.19, 0.64, 0.2), Color(0.12, 0.08, 0.09))
	_add_capsule_part(rig, "RightLeg", Vector3(0.14, 0.43, 0), Vector3(0.19, 0.64, 0.2), Color(0.12, 0.08, 0.09))
	add_child(enemy)

func _add_capsule_part(parent: Node3D, part_name: String, at: Vector3, dimensions: Vector3, tint: Color, tilt := Vector3.ZERO) -> void:
	var part := MeshInstance3D.new()
	part.name = part_name
	var mesh := CapsuleMesh.new()
	mesh.radius = dimensions.x
	mesh.height = dimensions.y
	part.mesh = mesh
	part.position = at
	part.rotation = tilt
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.78
	part.material_override = material
	parent.add_child(part)

func _add_sphere_part(parent: Node3D, part_name: String, at: Vector3, radius: float, tint: Color) -> void:
	var part := MeshInstance3D.new()
	part.name = part_name
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	part.mesh = mesh
	part.position = at
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.82
	part.material_override = material
	parent.add_child(part)

func _build_camera() -> void:
	camera_pivot = Node3D.new()
	camera_pivot.name = "CameraPivot"
	add_child(camera_pivot)
	camera = Camera3D.new()
	camera.position = Vector3(0, CAMERA_HEIGHT, CAMERA_DISTANCE)
	camera.current = true
	camera.fov = 62.0
	camera.far = 55.0
	camera_pivot.add_child(camera)
	camera.look_at(Vector3(0, 1, 0), Vector3.UP)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(16, 16)
	panel.custom_minimum_size = Vector2(360, 66)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(panel)
	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 12)
	margin.add_theme_constant_override("margin_top", 8)
	margin.add_theme_constant_override("margin_right", 12)
	margin.add_theme_constant_override("margin_bottom", 8)
	panel.add_child(margin)
	status_label = Label.new()
	status_label.add_theme_color_override("font_color", Color(0.94, 0.93, 0.88))
	status_label.add_theme_font_size_override("font_size", 16)
	margin.add_child(status_label)
	mobile_controls = Control.new()
	mobile_controls.set_script(preload("res://scripts/mobile_controls.gd"))
	mobile_controls.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(mobile_controls)
	mobile_controls.move_changed.connect(_on_mobile_move_changed)
	mobile_controls.look_dragged.connect(_on_mobile_look_dragged)
	mobile_controls.attack_pressed.connect(_try_attack)
	mobile_controls.dodge_pressed.connect(_start_dodge)
	mobile_controls.jump_pressed.connect(_jump)
	mobile_controls.block_changed.connect(_on_block_changed)

func _on_mobile_move_changed(value: Vector2) -> void:
	mobile_move = value

func _on_mobile_look_dragged(delta: Vector2) -> void:
	yaw -= delta.x * 0.0045
	camera_pivot.rotation.y = yaw

func _on_block_changed(pressed: bool) -> void:
	mobile_blocking = pressed

func _jump() -> void:
	if player != null and player.is_on_floor():
		player.velocity.y = 7.0

func _start_dodge() -> void:
	if player == null:
		return
	var direction := Vector3(mobile_move.x, 0.0, mobile_move.y).rotated(Vector3.UP, yaw)
	if direction.length_squared() < 0.01:
		direction = -player.global_transform.basis.z
	dodge_direction = direction.normalized()
	dodge_timer = 0.32

func _try_attack() -> void:
	if attack_cooldown > 0.0 or enemy == null or not is_instance_valid(enemy):
		return
	attack_cooldown = 0.48
	var distance := player.global_position.distance_to(enemy.global_position)
	var facing := -player.global_transform.basis.z
	var to_enemy := (enemy.global_position - player.global_position).normalized()
	if distance <= 2.35 and facing.dot(to_enemy) > -0.1:
		enemy_health = maxi(0, enemy_health - 34)
		if enemy_health == 0:
			enemy.queue_free()
			enemy = null

func _update_hud_text() -> void:
	if status_label == null:
		return
	var rival_text := "DERROTADO" if enemy == null or not is_instance_valid(enemy) else str(enemy_health) + "%"
	status_label.text = "NINJA SHOBU  |  VIDA " + str(player_health) + "%  |  RIVAL " + rival_text + "\nToque: mover / câmera / ATQ / DEF / ESQ / PULO"

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		yaw -= event.relative.x * 0.004
		camera_pivot.rotation.y = yaw
