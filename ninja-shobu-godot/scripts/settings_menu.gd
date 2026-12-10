extends Control
## Menu funcional de gráficos. Todas as alterações passam pelo autoload GameSettings.

var quality_select: OptionButton
var scale_slider: HSlider
var scale_value_label: Label
var auto_toggle: CheckButton
var shadows_toggle: CheckButton
var fog_toggle: CheckButton
var details_toggle: CheckButton
var status_label: Label

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_ui()
	GameSettings.settings_changed.connect(_refresh)
	_refresh(GameSettings.get_settings_snapshot())

func show_menu() -> void:
	visible = true
	_refresh(GameSettings.get_settings_snapshot())

func _build_ui() -> void:
	var backdrop := ColorRect.new()
	backdrop.color = Color(0.008, 0.012, 0.022, 0.94)
	backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(backdrop)

	var panel := PanelContainer.new()
	panel.anchor_left = 0.5
	panel.anchor_right = 0.5
	panel.anchor_top = 0.5
	panel.anchor_bottom = 0.5
	panel.offset_left = -180
	panel.offset_right = 180
	panel.offset_top = -250
	panel.offset_bottom = 250
	add_child(panel)

	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 10)
	panel.add_child(column)

	var title := Label.new()
	title.text = "CONFIGURAÇÕES GRÁFICAS"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 20)
	column.add_child(title)

	auto_toggle = CheckButton.new()
	auto_toggle.text = "Detectar e recomendar automaticamente"
	auto_toggle.toggled.connect(_on_auto_toggled)
	column.add_child(auto_toggle)

	_add_separator(column, "Qualidade")
	quality_select = OptionButton.new()
	quality_select.add_item("Baixa")
	quality_select.set_item_metadata(0, "low")
	quality_select.add_item("Média")
	quality_select.set_item_metadata(1, "medium")
	quality_select.add_item("Alta")
	quality_select.set_item_metadata(2, "high")
	quality_select.add_item("Ultra")
	quality_select.set_item_metadata(3, "ultra")
	quality_select.item_selected.connect(_on_quality_selected)
	column.add_child(quality_select)

	_add_separator(column, "Resolução de renderização 3D")
	scale_slider = HSlider.new()
	scale_slider.min_value = 0.50
	scale_slider.max_value = 1.0
	scale_slider.step = 0.05
	scale_slider.value = 0.75
	scale_slider.value_changed.connect(_on_scale_changed)
	column.add_child(scale_slider)
	scale_value_label = Label.new()
	scale_value_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	column.add_child(scale_value_label)

	shadows_toggle = CheckButton.new()
	shadows_toggle.text = "Sombras dinâmicas"
	shadows_toggle.toggled.connect(func(value: bool): GameSettings.set_feature_enabled("shadows_enabled", value))
	column.add_child(shadows_toggle)

	fog_toggle = CheckButton.new()
	fog_toggle.text = "Neblina ambiental"
	fog_toggle.toggled.connect(func(value: bool): GameSettings.set_feature_enabled("fog_enabled", value))
	column.add_child(fog_toggle)

	details_toggle = CheckButton.new()
	details_toggle.text = "Detalhes do cenário"
	details_toggle.toggled.connect(func(value: bool): GameSettings.set_feature_enabled("details_enabled", value))
	column.add_child(details_toggle)

	status_label = Label.new()
	status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_label.add_theme_font_size_override("font_size", 12)
	column.add_child(status_label)

	var close_button := Button.new()
	close_button.text = "VOLTAR AO MENU"
	close_button.custom_minimum_size.y = 44
	close_button.pressed.connect(func(): visible = false)
	column.add_child(close_button)

func _add_separator(parent: VBoxContainer, caption: String) -> void:
	var label := Label.new()
	label.text = caption
	label.add_theme_font_size_override("font_size", 14)
	parent.add_child(label)

func _on_auto_toggled(enabled: bool) -> void:
	GameSettings.set_auto_mode(enabled)
	_refresh(GameSettings.get_settings_snapshot())

func _on_quality_selected(index: int) -> void:
	var preset := str(quality_select.get_item_metadata(index))
	GameSettings.set_quality_preset(preset)
	_refresh(GameSettings.get_settings_snapshot())

func _on_scale_changed(value: float) -> void:
	GameSettings.set_render_scale(value)
	_refresh(GameSettings.get_settings_snapshot())

func _refresh(snapshot: Dictionary) -> void:
	if quality_select == null:
		return
	var automatic := snapshot.mode == "auto"
	auto_toggle.set_pressed_no_signal(automatic)
	quality_select.disabled = automatic
	scale_slider.editable = not automatic
	shadows_toggle.disabled = automatic
	fog_toggle.disabled = automatic
	details_toggle.disabled = automatic
	for index in range(quality_select.item_count):
		if str(quality_select.get_item_metadata(index)) == snapshot.quality_preset:
			quality_select.select(index)
			break
	scale_slider.set_value_no_signal(float(snapshot.render_scale))
	scale_value_label.text = "%d%% da resolução 3D nativa" % roundi(float(snapshot.render_scale) * 100.0)
	shadows_toggle.set_pressed_no_signal(bool(snapshot.shadows_enabled))
	fog_toggle.set_pressed_no_signal(bool(snapshot.fog_enabled))
	details_toggle.set_pressed_no_signal(bool(snapshot.details_enabled))
	if automatic:
		status_label.text = "Perfil recomendado: %s. A detecção usa plataforma, núcleos de CPU e resolução da tela; a recomendação será refinada com testes em aparelhos reais." % str(snapshot.recommended_preset).to_upper()
	else:
		status_label.text = "Modo manual. Suas escolhas são salvas neste dispositivo."
