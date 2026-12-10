extends Node3D
class_name NinjaCameraController
## Controla exploração, combate e entrega temporária da câmera à cinematografia.

enum CameraMode { EXPLORATION, COMBAT, CINEMATIC }

@export var follow_target: Node3D
@export var spring_arm: SpringArm3D
@export var camera: Camera3D
@export var target_manager: Node
@export_range(0.1, 20.0, 0.1) var follow_speed := 9.0
@export_range(0.001, 0.02, 0.001) var touch_sensitivity := 0.0045
@export_range(2.0, 10.0, 0.1) var exploration_distance := 4.5
@export_range(-80.0, -5.0, 1.0) var default_pitch_degrees := -17.0

var mode: CameraMode = CameraMode.EXPLORATION
var yaw := 0.0
var pitch := deg_to_rad(-17.0)
var input_enabled := true
var cinematic_owner: Node = null

func _ready() -> void:
	pitch = deg_to_rad(default_pitch_degrees)
	if spring_arm:
		spring_arm.spring_length = exploration_distance
	if camera:
		camera.current = true

func _process(delta: float) -> void:
	if not is_instance_valid(follow_target) or mode == CameraMode.CINEMATIC:
		return
	var desired_position := follow_target.global_position + Vector3(0.0, 1.25, 0.0)
	global_position = global_position.lerp(desired_position, 1.0 - exp(-follow_speed * delta))
	var active_target: Node3D = null
	if is_instance_valid(target_manager):
		active_target = target_manager.get("current_target") as Node3D
	if mode == CameraMode.COMBAT and is_instance_valid(active_target):
		var focus := (follow_target.global_position + active_target.global_position) * 0.5
		var direction := focus - global_position
		if direction.length_squared() > 0.001:
			var desired_yaw := atan2(-direction.x, -direction.z)
			yaw = lerp_angle(yaw, desired_yaw, 1.0 - exp(-4.0 * delta))
	rotation = Vector3(pitch, yaw, 0.0)

func add_look_delta(delta_pixels: Vector2) -> void:
	if not input_enabled or mode == CameraMode.CINEMATIC:
		return
	yaw -= delta_pixels.x * touch_sensitivity
	pitch = clampf(pitch - delta_pixels.y * touch_sensitivity, deg_to_rad(-55.0), deg_to_rad(25.0))

func set_combat_mode(enabled: bool) -> void:
	if mode == CameraMode.CINEMATIC:
		return
	mode = CameraMode.COMBAT if enabled else CameraMode.EXPLORATION

func begin_cinematic(owner: Node) -> void:
	cinematic_owner = owner
	mode = CameraMode.CINEMATIC
	input_enabled = false

func end_cinematic(owner: Node) -> void:
	if cinematic_owner != owner:
		return
	cinematic_owner = null
	mode = CameraMode.EXPLORATION
	input_enabled = true
	if camera:
		camera.make_current()

func set_distance(value: float) -> void:
	if spring_arm:
		spring_arm.spring_length = clampf(value, 2.0, 10.0)

func reset_view() -> void:
	yaw = follow_target.rotation.y if is_instance_valid(follow_target) else 0.0
	pitch = deg_to_rad(default_pitch_degrees)
