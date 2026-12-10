extends Node3D
## Arena isolada de benchmark. As cápsulas são proxies de carga, não modelos finais.

const ENEMY_LEVELS := [4, 8, 16, 24, 32]
const ENEMY_RADIUS := 5.0

var _enemy_root: Node3D
var _enemy_nodes: Array[Node3D] = []
var _metrics_label: Label
var _elapsed := 0.0

func _ready() -> void:
	_build_world()
	_build_ui()
	set_enemy_count(4)

func _process(delta: float) -> void:
	_elapsed += delta
	for index in _enemy_nodes.size():
		var actor := _enemy_nodes[index]
		if is_instance_valid(actor):
			actor.rotation.y += delta * (0.35 + float(index % 5) * 0.08)
	if _elapsed >= 0.5:
		_elapsed = 0.0
		_update_metrics()

func set_enemy_count(requested_count: int) -> void:
	var selected_count := ENEMY_LEVELS[0]
	for option in ENEMY_LEVELS:
		if option <= requested_count:
			selected_count = option
	for actor in _enemy_nodes:
		if is_instance_valid(actor):
			actor.queue_free()
	_enemy_nodes.clear()
	for index in selected_count:
		var angle := TAU * float(index) / float(selected_count)
		var actor := _create_proxy_enemy(index)
		actor.position = Vector3(cos(angle) * ENEMY_RADIUS, 0.0, sin(angle) * ENEMY_RADIUS)
		_enemy_root.add_child(actor)
		_enemy_nodes.append(actor)
	_update_metrics()

func get_active_enemy_count() -> int:
	return _enemy_nodes.size()

func _build_world() -> void:
	var environment := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.025, 0.035, 0.055)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.58, 0.62, 0.72)
	env.ambient_light_energy = 0.8
	environment.environment = env
	add_child(environment)

	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-52.0, -28.0, 0.0)
	light.shadow_enabled = false
	add_child(light)

	var floor := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(22.0, 22.0)
	floor.mesh = plane
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color(0.12, 0.15, 0.18)
	floor_material.roughness = 0.95
	floor.material_override = floor_material
	add_child(floor)

	var player := _create_proxy_actor(Color(0.16, 0.28, 0.42))
	player.position = Vector3.ZERO
	add_child(player)

	_enemy_root = Node3D.new()
	_enemy_root.name = "BenchmarkEnemies"
	add_child(_enemy_root)

	var camera := Camera3D.new()
	camera.position = Vector3(0.0, 10.0, 13.0)
	camera.current = true
	camera.fov = 55.0
	add_child(camera)
	camera.look_at(Vector3.ZERO, Vector3.UP)

func _create_proxy_actor(tint: Color) -> Node3D:
	var actor := Node3D.new()
	var body := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = 0.32
	mesh.height = 1.65
	body.mesh = mesh
	body.position.y = 0.83
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.78
	body.material_override = material
	actor.add_child(body)
	return actor

func _create_proxy_enemy(index: int) -> Node3D:
	var tint := Color(0.42, 0.13 + float(index % 4) * 0.035, 0.11)
	var actor := _create_proxy_actor(tint)
	actor.name = "ProxyEnemy_%02d" % index
	return actor

func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(16.0, 16.0)
	panel.custom_minimum_size = Vector2(320.0, 0.0)
	layer.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 7)
	panel.add_child(column)
	var heading := Label.new()
	heading.text = "NINJA SHOBU — BENCHMARK"
	heading.add_theme_font_size_override("font_size", 17)
	column.add_child(heading)
	var note := Label.new()
	note.text = "Proxies de carga • não representam arte final"
	note.add_theme_font_size_override("font_size", 11)
	column.add_child(note)
	_metrics_label = Label.new()
	_metrics_label.text = "Preparando métricas..."
	column.add_child(_metrics_label)
	var buttons := HBoxContainer.new()
	column.add_child(buttons)
	for count in ENEMY_LEVELS:
		var button := Button.new()
		button.text = str(count)
		button.pressed.connect(set_enemy_count.bind(count))
		buttons.add_child(button)

func _update_metrics() -> void:
	if _metrics_label == null:
		return
	var telemetry: Dictionary = {}
	var manager := get_node_or_null("/root/PerformanceManager")
	if manager != null:
		telemetry = manager.get_telemetry()
	else:
		telemetry = {
			"fps": Engine.get_frames_per_second(),
			"frame_time_ms": float(Performance.get_monitor(Performance.TIME_PROCESS)) * 1000.0,
			"static_memory_mb": float(Performance.get_monitor(Performance.MEMORY_STATIC)) / 1048576.0,
			"preset": "indisponível",
		}
	_metrics_label.text = "Inimigos: %d\nFPS: %d  |  Quadro: %.2f ms\nMemória estática: %.1f MB\nPerfil: %s" % [
		get_active_enemy_count(),
		int(telemetry.get("fps", 0)),
		float(telemetry.get("frame_time_ms", 0.0)),
		float(telemetry.get("static_memory_mb", 0.0)),
		str(telemetry.get("preset", "—")),
	]
