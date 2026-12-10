extends Node
## Política gráfica central. Os limites iniciais são conservadores e devem ser
## calibrados com medições reais no dispositivo, nunca presumidos como benchmark aprovado.

signal quality_changed(preset_name: String, resolution_scale: float, max_active_enemies: int)

enum QualityPreset { LOW, MEDIUM, HIGH }

var adaptive_enabled: bool = true
var current_preset: QualityPreset = QualityPreset.LOW
var resolution_scale: float = 0.70
var max_active_enemies: int = 8
var _below_target_seconds: float = 0.0
var _above_target_seconds: float = 0.0
var _sample_seconds: float = 0.0

func _ready() -> void:
	if OS.has_feature("mobile"):
		set_quality_preset(QualityPreset.LOW)
	else:
		set_quality_preset(QualityPreset.MEDIUM)

func set_quality_preset(preset: int) -> void:
	if preset < QualityPreset.LOW or preset > QualityPreset.HIGH:
		return
	current_preset = preset
	match current_preset:
		QualityPreset.LOW:
			resolution_scale = 0.70
			max_active_enemies = 8
		QualityPreset.MEDIUM:
			resolution_scale = 0.85
			max_active_enemies = 16
		QualityPreset.HIGH:
			resolution_scale = 1.0
			max_active_enemies = 32
	_apply_graphics_settings()
	quality_changed.emit(get_preset_name(), resolution_scale, max_active_enemies)

func _apply_graphics_settings() -> void:
	# This changes the actual 3D render target scale, not just a displayed preference.
	var viewport := get_viewport()
	if viewport != null:
		viewport.scaling_3d_scale = resolution_scale

func set_adaptive_enabled(enabled: bool) -> void:
	adaptive_enabled = enabled
	_below_target_seconds = 0.0
	_above_target_seconds = 0.0

func _process(delta: float) -> void:
	if not adaptive_enabled:
		return
	_sample_seconds += delta
	if _sample_seconds < 2.0:
		return
	_sample_seconds = 0.0
	var fps := Engine.get_frames_per_second()
	if fps > 0 and fps < 27:
		_below_target_seconds += 2.0
		_above_target_seconds = 0.0
	elif fps >= 48:
		_above_target_seconds += 2.0
		_below_target_seconds = 0.0
	else:
		_below_target_seconds = 0.0
		_above_target_seconds = 0.0
	if _below_target_seconds >= 6.0 and current_preset > QualityPreset.LOW:
		set_quality_preset(current_preset - 1)
		_below_target_seconds = 0.0
	elif _above_target_seconds >= 12.0 and current_preset < QualityPreset.HIGH:
		set_quality_preset(current_preset + 1)
		_above_target_seconds = 0.0

func get_preset_name() -> String:
	match current_preset:
		QualityPreset.LOW:
			return "Baixo"
		QualityPreset.MEDIUM:
			return "Médio"
		QualityPreset.HIGH:
			return "Alto"
	return "Desconhecido"

func get_telemetry() -> Dictionary:
	var process_time := float(Performance.get_monitor(Performance.TIME_PROCESS)) * 1000.0
	var memory_mb := float(Performance.get_monitor(Performance.MEMORY_STATIC)) / 1048576.0
	return {
		"fps": Engine.get_frames_per_second(),
		"frame_time_ms": process_time,
		"static_memory_mb": memory_mb,
		"node_count": int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)),
		"preset": get_preset_name(),
		"resolution_scale": resolution_scale,
		"resolution_scale_applied": get_viewport().scaling_3d_scale if get_viewport() != null else 0.0,
		"max_active_enemies": max_active_enemies,
	}
