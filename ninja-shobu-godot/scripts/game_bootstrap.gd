extends Node3D
## Primeiro protótipo 3D do Ninja Shobu.
## Geometria provisória gerada por código; será substituída por modelos humanoides originais.
const MOVE_SPEED := 5.2
const TURN_SPEED := 10.0
const CAMERA_DISTANCE := 7.5
const CAMERA_HEIGHT := 4.2
var player: CharacterBody3D
var camera_pivot: Node3D
var camera: Camera3D
var yaw := 0.0

func _ready() -> void:
	_build_environment()
	_build_player()
	_build_camera()
	_build_hud()
	_setup_input()

func _physics_process(delta: float) -> void:
	if player == null:
		return
	var input_2d := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var direction := Vector3(input_2d.x, 0.0, input_2d.y).rotated(Vector3.UP, yaw)
	if direction.length_squared() > 0.001:
		direction = direction.normalized()
		player.rotation.y = lerp_angle(player.rotation.y, atan2(-direction.x, -direction.z), TURN_SPEED * delta)
	player.velocity.x = direction.x * MOVE_SPEED
	player.velocity.z = direction.z * MOVE_SPEED
	if not player.is_on_floor():
		player.velocity.y -= 22.0 * delta
	elif Input.is_action_just_pressed("jump"):
		player.velocity.y = 7.0
	player.move_and_slide()
	camera_pivot.global_position = player.global_position + Vector3(0, 1.0, 0)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		yaw -= event.relative.x * 0.004
		camera_pivot.rotation.y = yaw

func _setup_input() -> void:
	_add_key_action("move_forward", KEY_W)
	_add_key_action("move_back", KEY_S)
	_add_key_action("move_left", KEY_A)
	_add_key_action("move_right", KEY_D)
	_add_key_action("jump", KEY_SPACE)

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
	sun.light_energy = 1.35
	sun.shadow_enabled = true
	add_child(sun)
	var floor_body := StaticBody3D.new()
	floor_body.name = "ArenaFloor"
	var floor_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(80, 80)
	floor_mesh.mesh = plane
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color(0.105, 0.13, 0.17)
	floor_material.roughness = 0.92
	floor_mesh.material_override = floor_material
	floor_body.add_child(floor_mesh)
	var floor_collision := CollisionShape3D.new()
	var floor_shape := BoxShape3D.new()
	floor_shape.size = Vector3(80, 0.2, 80)
	floor_collision.shape = floor_shape
	floor_collision.position.y = -0.1
	floor_body.add_child(floor_collision)
	add_child(floor_body)
	for index in range(16):
		var angle := TAU * float(index) / 16.0
		var marker := MeshInstance3D.new()
		var ring := CylinderMesh.new()
		ring.top_radius = 0.09
		ring.bottom_radius = 0.09
		ring.height = 0.035
		marker.mesh = ring
		marker.position = Vector3(cos(angle) * 8.0, 0.02, sin(angle) * 8.0)
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(0.58, 0.31, 0.12)
		material.emission_enabled = true
		material.emission = Color(0.18, 0.055, 0.012)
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
	rig.name = "HumanoidPlaceholder"
	player.add_child(rig)
	_add_capsule_part(rig, "Torso", Vector3(0, 1.02, 0), Vector3(0.48, 0.72, 0.3), Color(0.12, 0.16, 0.23))
	_add_sphere_part(rig, "Head", Vector3(0, 1.62, 0), 0.22, Color(0.72, 0.57, 0.43))
	_add_capsule_part(rig, "LeftArm", Vector3(-0.34, 1.02, 0), Vector3(0.17, 0.58, 0.17), Color(0.17, 0.21, 0.29), Vector3(0, 0, -0.18))
	_add_capsule_part(rig, "RightArm", Vector3(0.34, 1.02, 0), Vector3(0.17, 0.58, 0.17), Color(0.17, 0.21, 0.29), Vector3(0, 0, 0.18))
	_add_capsule_part(rig, "LeftLeg", Vector3(-0.14, 0.43, 0), Vector3(0.19, 0.64, 0.2), Color(0.09, 0.11, 0.16))
	_add_capsule_part(rig, "RightLeg", Vector3(0.14, 0.43, 0), Vector3(0.19, 0.64, 0.2), Color(0.09, 0.11, 0.16))
	add_child(player)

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
	camera_pivot.add_child(camera)
	camera.look_at(Vector3(0, 1, 0), Vector3.UP)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(20, 20)
	panel.custom_minimum_size = Vector2(390, 72)
	layer.add_child(panel)
	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 14)
	margin.add_theme_constant_override("margin_top", 10)
	margin.add_theme_constant_override("margin_right", 14)
	margin.add_theme_constant_override("margin_bottom", 10)
	panel.add_child(margin)
	var status_label := Label.new()
	status_label.text = "NINJA SHOBU  |  PROTÓTIPO 3D\nWASD: mover  •  Espaço: salto  •  Botão direito + mouse: câmera"
	status_label.add_theme_color_override("font_color", Color(0.92, 0.91, 0.86))
	margin.add_child(status_label)
