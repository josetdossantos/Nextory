extends Node
class_name NinjaCameraTargetManager
## Seleção manual e assistida de inimigos com verificação de distância e linha de visão.

signal target_changed(target: Node3D)

@export var player: Node3D
@export var camera_controller: Node3D
@export var max_distance := 20.0
@export_range(10.0, 180.0, 1.0) var max_angle_degrees := 100.0

var current_target: Node3D = null
var candidates: Array[Node3D] = []

func _ready() -> void:
	refresh_targets()

func refresh_targets() -> void:
	candidates.clear()
	for node in get_tree().get_nodes_in_group("combat_targets"):
		if node is Node3D and is_instance_valid(node):
			candidates.append(node)

func select_best_target() -> Node3D:
	refresh_targets()
	var best: Node3D = null
	var best_score := INF
	if not is_instance_valid(player):
		return null
	var forward := -player.global_basis.z
	for candidate in candidates:
		if not _is_valid_target(candidate):
			continue
		var offset := candidate.global_position - player.global_position
		var distance := offset.length()
		var angle := rad_to_deg(acos(clampf(forward.dot(offset.normalized()), -1.0, 1.0)))
		if angle > max_angle_degrees or not _has_line_of_sight(candidate):
			continue
		var score := distance + angle * 0.045
		if candidate == current_target:
			score -= 1.5
		if score < best_score:
			best_score = score
			best = candidate
	set_target(best)
	return current_target

func cycle_target(direction: int = 1) -> Node3D:
	refresh_targets()
	var valid: Array[Node3D] = []
	for candidate in candidates:
		if _is_valid_target(candidate) and _has_line_of_sight(candidate):
			valid.append(candidate)
	if valid.is_empty():
		set_target(null)
		return null
	valid.sort_custom(func(a: Node3D, b: Node3D) -> bool:
		return player.global_position.distance_squared_to(a.global_position) < player.global_position.distance_squared_to(b.global_position)
	)
	var index := valid.find(current_target)
	if index < 0:
		index = 0 if direction >= 0 else valid.size() - 1
	else:
		index = posmod(index + (1 if direction >= 0 else -1), valid.size())
	set_target(valid[index])
	return current_target

func set_target(target: Node3D) -> void:
	if target == current_target:
		return
	current_target = target if _is_valid_target(target) else null
	target_changed.emit(current_target)
	if is_instance_valid(camera_controller):
		camera_controller.set_combat_mode(current_target != null)

func clear_target() -> void:
	set_target(null)

func _is_valid_target(target: Node3D) -> bool:
	return is_instance_valid(target) and not target.is_queued_for_deletion() and target.is_in_group("combat_targets")

func _has_line_of_sight(target: Node3D) -> bool:
	var world := get_viewport().get_world_3d()
	if world == null:
		return true
	var query := PhysicsRayQueryParameters3D.create(player.global_position + Vector3.UP, target.global_position + Vector3.UP)
	query.exclude = [player.get_rid()]
	query.collide_with_areas = false
	var hit := world.direct_space_state.intersect_ray(query)
	return hit.is_empty() or hit.get("collider") == target
