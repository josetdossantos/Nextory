extends CanvasLayer

const Companion = preload("res://scripts/companion/deterministic_companion.gd")

var companion := Companion.new()
var response_label: Label
var query_input: LineEdit
var panel: PanelContainer

func _ready() -> void:
	layer = 20
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(root)

	var toggle := Button.new()
	toggle.text = "COMPANHEIRO"
	toggle.anchor_left = 1.0
	toggle.anchor_right = 1.0
	toggle.offset_left = -190.0
	toggle.offset_right = -18.0
	toggle.offset_top = 18.0
	toggle.offset_bottom = 62.0
	toggle.pressed.connect(_toggle_panel)
	root.add_child(toggle)

	panel = PanelContainer.new()
	panel.anchor_left = 1.0
	panel.anchor_right = 1.0
	panel.offset_left = -350.0
	panel.offset_right = -18.0
	panel.offset_top = 70.0
	panel.offset_bottom = 310.0
	panel.visible = false
	root.add_child(panel)

	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 8)
	panel.add_child(column)

	var heading := Label.new()
	heading.text = "Conselheiro Shinobi"
	heading.add_theme_font_size_override("font_size", 18)
	column.add_child(heading)

	response_label = Label.new()
	response_label.text = "Saudações, shinobi. Sou seu companheiro determinístico."
	response_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	response_label.custom_minimum_size = Vector2(290.0, 112.0)
	column.add_child(response_label)

	query_input = LineEdit.new()
	query_input.placeholder_text = "Pergunte sobre progresso, atributos..."
	query_input.text_submitted.connect(_submit_query)
	column.add_child(query_input)

	var send := Button.new()
	send.text = "Consultar"
	send.pressed.connect(func(): _submit_query(query_input.text))
	column.add_child(send)

func _toggle_panel() -> void:
	panel.visible = not panel.visible

func _submit_query(query: String) -> void:
	var snapshot: Dictionary = GameSession.make_snapshot()
	var result: Dictionary = companion.respond(query, snapshot)
	response_label.text = str(result.get("text", "Não há resposta disponível."))
	query_input.clear()
