extends CharacterBody3D
class_name NinjaTestEnemy

@export var move_speed := 1.6
@export var health := 100
var player: Node3D
var attack_cooldown := 0.0

func _ready() -> void:
	add_to_group("combat_targets")

func _physics_process(delta: float) -> void:
	if not is_instance_valid(player):
		return
	attack_cooldown = maxf(0.0, attack_cooldown - delta)
	var offset := player.global_position - global_position
	offset.y = 0.0
	if offset.length() > 2.0:
		var direction := offset.normalized()
		velocity.x = direction.x * move_speed
		velocity.z = direction.z * move_speed
		rotation.y = lerp_angle(rotation.y, atan2(-direction.x, -direction.z), 5.0 * delta)
	else:
		velocity.x = move_toward(velocity.x, 0.0, 8.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 8.0 * delta)
	if not is_on_floor():
		velocity.y -= 22.0 * delta
	else:
		velocity.y = 0.0
	move_and_slide()

func take_damage(amount: int) -> void:
	health = maxi(0, health - amount)
	if health == 0:
		remove_from_group("combat_targets")
		queue_free()
