extends Node2D

@export var move_speed: float = 320.0
@onready var player: CharacterBody2D = $Player

func _process(delta: float) -> void:
    var direction := Vector2.ZERO
    direction.x = Input.get_action_strength("ui_right") - Input.get_action_strength("ui_left")
    direction.y = Input.get_action_strength("ui_down") - Input.get_action_strength("ui_up")
    if direction.length_squared() > 1.0:
        direction = direction.normalized()
    player.position += direction * move_speed * delta
    var viewport_size := get_viewport_rect().size
    player.position = player.position.clamp(Vector2.ZERO, viewport_size)
