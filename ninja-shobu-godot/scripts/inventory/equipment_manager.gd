extends Node
class_name NinjaEquipmentManager
## Inventário inicial com coleta automática filtrável, equipamento e reparo total.
## Dados de itens são declarativos; apresentação visual pode ser substituída depois.

signal inventory_changed(items: Array)
signal equipment_changed(slot: String, item: Dictionary)
signal item_collected(item: Dictionary)

const AUTO_LOOT_RARITIES := ["common", "green", "blue", "yellow", "red", "gold", "divine", "dark"]
var auto_loot_enabled := true
var auto_loot_filter: Dictionary = {
	"common": false, "green": true, "blue": true, "yellow": true,
	"red": true, "gold": true, "divine": true, "dark": true
}
var inventory: Array[Dictionary] = []
var equipped: Dictionary = {}

func set_auto_loot_filter(rarity: String, enabled: bool) -> bool:
	if not AUTO_LOOT_RARITIES.has(rarity):
		return false
	auto_loot_filter[rarity] = enabled
	return true

func collect_drop(item: Dictionary) -> bool:
	var rarity := str(item.get("rarity", "common"))
	if not AUTO_LOOT_RARITIES.has(rarity):
		return false
	if not auto_loot_enabled or not bool(auto_loot_filter.get(rarity, false)):
		return false
	var safe_item := item.duplicate(true)
	safe_item["durability"] = clampi(int(safe_item.get("durability", 100)), 0, 100)
	safe_item["max_durability"] = maxi(1, int(safe_item.get("max_durability", 100)))
	inventory.append(safe_item)
	item_collected.emit(safe_item)
	inventory_changed.emit(inventory.duplicate(true))
	return true

func equip_item(item_id: String) -> bool:
	for item in inventory:
		if str(item.get("id", "")) == item_id:
			var slot := str(item.get("slot", ""))
			if slot.is_empty():
				return false
			equipped[slot] = item.duplicate(true)
			equipment_changed.emit(slot, equipped[slot])
			return true
	return false

func damage_durability(slot: String, amount: int) -> bool:
	if amount <= 0 or not equipped.has(slot):
		return false
	var item: Dictionary = equipped[slot]
	item["durability"] = maxi(0, int(item.get("durability", 100)) - amount)
	equipped[slot] = item
	equipment_changed.emit(slot, item.duplicate(true))
	return true

func repair_all() -> int:
	var repaired := 0
	for index in range(inventory.size()):
		var item: Dictionary = inventory[index]
		var maximum := maxi(1, int(item.get("max_durability", 100)))
		if int(item.get("durability", maximum)) < maximum:
			item["durability"] = maximum
			inventory[index] = item
			repaired += 1
	for slot in equipped:
		var item: Dictionary = equipped[slot]
		var maximum := maxi(1, int(item.get("max_durability", 100)))
		if int(item.get("durability", maximum)) < maximum:
			item["durability"] = maximum
			equipped[slot] = item
			repaired += 1
	inventory_changed.emit(inventory.duplicate(true))
	return repaired

func get_equipped_weapon_skill() -> Dictionary:
	var weapon: Dictionary = equipped.get("weapon", {})
	if weapon.is_empty():
		return {}
	return NinjaRpgRules.weapon_skill_data(weapon)
