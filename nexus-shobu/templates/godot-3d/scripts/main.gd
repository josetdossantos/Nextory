extends Node3D

@export var move_speed: float = 4.0
@onready var player: CharacterBody3D = $Player

func _physics_process(_delta: float) -> void:
    var input_2d := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
    var direction := Vector3(input_2d.x, 0.0, input_2d.y)
    player.velocity.x = direction.x * move_speed
    player.velocity.z = direction.z * move_speed
    if not player.is_on_floor():
        player.velocity.y -= 9.8 * get_physics_process_delta_time()
    else:
        player.velocity.y = 0.0
    player.move_and_slide()
