extends Control
## Overlay de toque multitoque para Android: movimento, câmera e ações.
signal move_changed(value: Vector2)
signal look_dragged(delta: Vector2)
signal attack_pressed
signal dodge_pressed
signal jump_pressed
signal block_changed(pressed: bool)

const JOYSTICK_RADIUS := 78.0
const JOYSTICK_CENTER := Vector2(0.18, 0.78)
const BUTTONS := {
	"attack": Vector2(0.84, 0.70),
	"block": Vector2(0.66, 0.70),
	"dodge": Vector2(0.68, 0.88),
	"jump": Vector2(0.91, 0.88),
}
const BUTTON_RADIUS := 38.0

var active_touches: Dictionary = {}
var joystick_index := -1
var joystick_value := Vector2.ZERO
var pressed_buttons: Dictionary = {}

func _ready() -> void:
	set_process_input(true)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	queue_redraw()

func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		queue_redraw()

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			_begin_touch(event.index, event.position)
		else:
			_end_touch(event.index)
	elif event is InputEventScreenDrag:
		_move_touch(event.index, event.position, event.relative)

func _begin_touch(index: int, position: Vector2) -> void:
	var size := get_viewport_rect().size
	var normalized := position / size
	if normalized.x < 0.44 and normalized.y > 0.48 and joystick_index == -1:
		joystick_index = index
		active_touches[index] = "move"
		_update_joystick(position)
	elif normalized.x > 0.48 and normalized.y > 0.58:
		var button := _button_at(normalized)
		if button != "":
			active_touches[index] = button
			_set_button(button, true)
		else:
			active_touches[index] = "look"
	else:
		active_touches[index] = "look"
	queue_redraw()

func _move_touch(index: int, position: Vector2, relative: Vector2) -> void:
	if not active_touches.has(index):
		return
	match active_touches[index]:
		"move":
			_update_joystick(position)
		"look":
			look_dragged.emit(relative)
	queue_redraw()

func _end_touch(index: int) -> void:
	if not active_touches.has(index):
		return
	var kind: String = active_touches[index]
	if kind == "move":
		joystick_index = -1
		joystick_value = Vector2.ZERO
		move_changed.emit(Vector2.ZERO)
	elif kind == "block":
		_set_button("block", false)
	active_touches.erase(index)
	queue_redraw()

func _update_joystick(position: Vector2) -> void:
	var center := get_viewport_rect().size * JOYSTICK_CENTER
	var delta := position - center
	joystick_value = (delta / JOYSTICK_RADIUS).limit_length(1.0)
	if joystick_value.length() < 0.14:
		joystick_value = Vector2.ZERO
	move_changed.emit(joystick_value)

func _button_at(normalized: Vector2) -> String:
	for key in BUTTONS:
		if normalized.distance_to(BUTTONS[key]) < 0.105:
			return key
	return ""

func _set_button(button: String, pressed: bool) -> void:
	pressed_buttons[button] = pressed
	match button:
		"attack":
			if pressed:
				attack_pressed.emit()
		"block":
			block_changed.emit(pressed)
		"dodge":
			if pressed:
				dodge_pressed.emit()
		"jump":
			if pressed:
				jump_pressed.emit()

func _draw() -> void:
	var size := get_viewport_rect().size
	var center := size * JOYSTICK_CENTER
	draw_circle(center, JOYSTICK_RADIUS + 8.0, Color(0.02, 0.025, 0.04, 0.24))
	draw_arc(center, JOYSTICK_RADIUS, 0.0, TAU, 48, Color(0.82, 0.84, 0.9, 0.58), 3.0)
	draw_circle(center + joystick_value * JOYSTICK_RADIUS, 31.0, Color(0.72, 0.76, 0.84, 0.55))
	for key in BUTTONS:
		var point: Vector2 = size * BUTTONS[key]
		var active: bool = pressed_buttons.get(key, false)
		var fill := Color(0.55, 0.17, 0.12, 0.72) if key == "attack" else Color(0.08, 0.12, 0.2, 0.68)
		if active:
			fill = Color(0.88, 0.48, 0.16, 0.9)
		draw_circle(point, BUTTON_RADIUS, fill)
		draw_arc(point, BUTTON_RADIUS, 0.0, TAU, 40, Color(0.9, 0.9, 0.94, 0.78), 2.5)
		var labels := {"attack": "ATQ", "block": "DEF", "dodge": "ESQ", "jump": "PULO"}
		var font := ThemeDB.fallback_font
		if font:
			draw_string(font, point + Vector2(-22, 7), labels[key], HORIZONTAL_ALIGNMENT_CENTER, 44.0, 16, Color.WHITE)
