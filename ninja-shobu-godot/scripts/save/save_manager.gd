extends Node
class_name NinjaSaveManager
## Save local versionado em JSON. Usa arquivo temporário e backup anterior para
## reduzir o risco de perder progresso quando o processo é interrompido.

const SAVE_SCHEMA_VERSION := 1
@export var save_path := "user://ninja_shobu_save.json"

func save_game(payload: Dictionary) -> bool:
	var envelope := {"schema_version": SAVE_SCHEMA_VERSION, "payload": payload.duplicate(true)}
	var temp_path := save_path + ".tmp"
	var backup_path := save_path + ".bak"
	var file := FileAccess.open(temp_path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(envelope))
	file.flush()
	file.close()
	var target := ProjectSettings.globalize_path(save_path)
	var temp := ProjectSettings.globalize_path(temp_path)
	var backup := ProjectSettings.globalize_path(backup_path)
	if FileAccess.file_exists(save_path):
		if FileAccess.file_exists(backup_path):
			DirAccess.remove_absolute(backup)
		if DirAccess.rename_absolute(target, backup) != OK:
			DirAccess.remove_absolute(temp)
			return false
	if DirAccess.rename_absolute(temp, target) != OK:
		if FileAccess.file_exists(backup_path):
			DirAccess.rename_absolute(backup, target)
		return false
	return true

func load_game() -> Dictionary:
	var result := _read_save(save_path)
	if not result.is_empty():
		return result
	return _read_save(save_path + ".bak")

func _read_save(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		return {}
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	if not parsed is Dictionary or int(parsed.get("schema_version", -1)) != SAVE_SCHEMA_VERSION:
		return {}
	var payload: Variant = parsed.get("payload", null)
	if not payload is Dictionary:
		return {}
	return payload.duplicate(true)
