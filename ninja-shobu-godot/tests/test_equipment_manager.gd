extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var character_scene := load("res://scenes/humanoid_character.tscn") as PackedScene
	assert(character_scene != null, "Cena humanoide não carregou")
	var equipment_scene := load("res://tests/equipment_probe.tscn") as PackedScene
	assert(equipment_scene != null, "Cena de equipamento de teste não carregou")
	var character := character_scene.instantiate()
	root.add_child(character)
	await process_frame
	var slots: Array[StringName] = [
		&"helmet", &"chest", &"shoulder_l", &"shoulder_r",
		&"glove_l", &"glove_r", &"leg_l", &"leg_r",
		&"boot_l", &"boot_r", &"weapon", &"back"
	]
	for slot in slots:
		assert(character.call("equip_item", slot, equipment_scene), "Falha ao equipar slot: %s" % slot)
		assert(character.call("is_item_equipped", slot), "Slot não reportou equipamento: %s" % slot)
		assert(character.call("unequip_item", slot), "Falha ao remover slot: %s" % slot)
		assert(not character.is_item_equipped(slot), "Slot permaneceu equipado: %s" % slot)
	assert(not character.call("equip_item", &"invalid_slot", equipment_scene), "Slot inválido foi aceito")
	character.queue_free()
	await process_frame
	print("EQUIPMENT_MANAGER_TESTS: PASS (12 slots equip/unequip)")
	quit(0)
