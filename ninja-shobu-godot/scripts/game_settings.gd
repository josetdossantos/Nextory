extends Node
## Configurações gráficas reais do Ninja Shobu, persistidas por usuário.
## O modo automático recomenda um perfil; escolhas manuais nunca são sobrescritas.

signal settings_changed(snapshot: Dictionary)

const SAVE_PATH := "user://ninja_shobu_settings.cfg"
const QUALITY_PRESETS := {
	"low": {"render_scale": 0.60, "shadows_enabled": false, "fog_enabled": false, "details_enabled": false, "camera_far": 38.0},
	"medium": {"render_scale": 0.75, "shadows_enabled": false, "fog_enabled": true, "details_enabled": true, "camera_far": 55.0},
	"high": {"render_scale": 0.90, "shadows_enabled": true, "fog_enabled": true, "details_enabled": true, "camera_far": 75.0},
	"ultra": {"render_scale": 1.00, "shadows_enabled": true, "fog_enabled": true, "details_enabled": true, "camera_far": 100.0}
}

var storage_path := SAVE_PATH
var mode := "auto"
var quality_preset := "medium"
var render_scale := 0.75
var shadows_enabled := false
var fog_enabled := true
var details_enabled := true
var camera_far := 55.0
var recommended_preset := "medium"

func _ready() -> void:
	load_settings()
	if mode == "auto":
		recommended_preset = detect_recommended_quality()
		_apply_preset_values(recommended_preset)
		save_settings()
	call_deferred("apply_to_scene", get_tree())

func detect_recommended_quality() -> String:
	var processor_count := maxi(1, OS.get_processor_count())
	var is_mobile := OS.get_name() == "Android" or OS.has_feature("mobile")
	var screen_size := DisplayServer.screen_get_size()
	var pixel_count := screen_size.x * screen_size.y
	if is_mobile:
		if processor_count <= 4 or pixel_count >= 2560 * 1440:
			return "low"
		if processor_count <= 6:
			return "medium"
		return "medium"
	if processor_count <= 4:
		return "medium"
	if processor_count <= 8:
		return "high"
	return "ultra"

func set_auto_mode(enabled: bool) -> void:
	if enabled:
		mode = "auto"
		recommended_preset = detect_recommended_quality()
		_apply_preset_values(recommended_preset)
	else:
		mode = "manual"
	save_settings()
	apply_to_scene(get_tree())
	_emit_changed()

func set_quality_preset(preset: String) -> bool:
	if not QUALITY_PRESETS.has(preset):
		return false
	mode = "manual"
	quality_preset = preset
	_apply_preset_values(preset)
	save_settings()
	apply_to_scene(get_tree())
	_emit_changed()
	return true

func set_render_scale(value: float) -> void:
	mode = "manual"
	render_scale = clampf(value, 0.50, 1.0)
	save_settings()
	apply_to_scene(get_tree())
	_emit_changed()

func set_feature_enabled(feature: String, enabled: bool) -> bool:
	if not ["shadows_enabled", "fog_enabled", "details_enabled"].has(feature):
		return false
	mode = "manual"
	set(feature, enabled)
	save_settings()
	apply_to_scene(get_tree())
	_emit_changed()
	return true

func load_settings() -> Error:
	var config := ConfigFile.new()
	var error := config.load(storage_path)
	if error != OK:
		if error == ERR_FILE_NOT_FOUND:
			mode = "auto"
			recommended_preset = detect_recommended_quality()
			_apply_preset_values(recommended_preset)
			return OK
		return error
	mode = str(config.get_value("graphics", "mode", "auto"))
	if mode not in ["auto", "manual"]:
		mode = "auto"
	quality_preset = str(config.get_value("graphics", "quality_preset", "medium"))
	if not QUALITY_PRESETS.has(quality_preset):
		quality_preset = "medium"
	var defaults: Dictionary = QUALITY_PRESETS[quality_preset]
	render_scale = clampf(float(config.get_value("graphics", "render_scale", defaults.render_scale)), 0.50, 1.0)
	shadows_enabled = bool(config.get_value("graphics", "shadows_enabled", defaults.shadows_enabled))
	fog_enabled = bool(config.get_value("graphics", "fog_enabled", defaults.fog_enabled))
	details_enabled = bool(config.get_value("graphics", "details_enabled", defaults.details_enabled))
	camera_far = clampf(float(config.get_value("graphics", "camera_far", defaults.camera_far)), 25.0, 150.0)
	return OK

func save_settings() -> Error:
	var config := ConfigFile.new()
	config.set_value("graphics", "mode", mode)
	config.set_value("graphics", "quality_preset", quality_preset)
	config.set_value("graphics", "render_scale", render_scale)
	config.set_value("graphics", "shadows_enabled", shadows_enabled)
	config.set_value("graphics", "fog_enabled", fog_enabled)
	config.set_value("graphics", "details_enabled", details_enabled)
	config.set_value("graphics", "camera_far", camera_far)
	return config.save(storage_path)

func apply_to_scene(scene_tree: SceneTree) -> void:
	if scene_tree == null or scene_tree.root == null:
		return
	var viewport := scene_tree.root
	viewport.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	viewport.scaling_3d_scale = render_scale
	for node in scene_tree.get_nodes_in_group("quality_shadow_lights"):
		if node is DirectionalLight3D:
			node.shadow_enabled = shadows_enabled
	for node in scene_tree.get_nodes_in_group("quality_environment"):
		if node is WorldEnvironment and node.environment != null:
			node.environment.fog_enabled = fog_enabled
	for node in scene_tree.get_nodes_in_group("quality_far_cameras"):
		if node is Camera3D:
			node.far = camera_far
	for node in scene_tree.get_nodes_in_group("quality_detail_nodes"):
		if is_instance_valid(node):
			node.visible = details_enabled

func get_settings_snapshot() -> Dictionary:
	return {
		"mode": mode,
		"quality_preset": quality_preset,
		"recommended_preset": recommended_preset,
		"render_scale": render_scale,
		"shadows_enabled": shadows_enabled,
		"fog_enabled": fog_enabled,
		"details_enabled": details_enabled,
		"camera_far": camera_far
	}

func _apply_preset_values(preset: String) -> void:
	var values: Dictionary = QUALITY_PRESETS[preset]
	quality_preset = preset
	render_scale = values.render_scale
	shadows_enabled = values.shadows_enabled
	fog_enabled = values.fog_enabled
	details_enabled = values.details_enabled
	camera_far = values.camera_far

func _emit_changed() -> void:
	settings_changed.emit(get_settings_snapshot())
