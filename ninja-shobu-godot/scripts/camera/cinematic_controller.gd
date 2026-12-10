extends Node
class_name NinjaCinematicController
## Executa uma sequência curta e devolve a autoridade ao controlador de câmera.

signal cinematic_started(animation_name: StringName)
signal cinematic_finished(animation_name: StringName)

@export var animation_player: AnimationPlayer
@export var camera_controller: Node3D
@export var gameplay_root: Node
var active_animation: StringName = &""

func play_intro(animation_name: StringName = &"intro") -> bool:
	if not animation_player or not animation_player.has_animation(animation_name):
		push_warning("Sequência cinematográfica ausente: %s" % animation_name)
		return false
	if active_animation != &"":
		return false
	active_animation = animation_name
	if is_instance_valid(camera_controller):
		camera_controller.begin_cinematic(self)
	if is_instance_valid(gameplay_root):
		gameplay_root.set_meta("cinematic_input_locked", true)
	animation_player.play(animation_name)
	cinematic_started.emit(animation_name)
	return true

func finish_cinematic() -> void:
	if active_animation == &"":
		return
	var finished := active_animation
	active_animation = &""
	if is_instance_valid(camera_controller):
		camera_controller.end_cinematic(self)
	if is_instance_valid(gameplay_root):
		gameplay_root.set_meta("cinematic_input_locked", false)
	cinematic_finished.emit(finished)

func _on_animation_finished(animation_name: StringName) -> void:
	if animation_name == active_animation:
		finish_cinematic()

func skip() -> void:
	if active_animation == &"":
		return
	animation_player.stop()
	finish_cinematic()
