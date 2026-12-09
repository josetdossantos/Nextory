extends Node
class_name EquipmentManager
## Gerencia peças independentes presas aos ossos do Skeleton3D.
## Cada PackedScene é instanciada/removida sem recriar o personagem ou seu controlador.

signal equipment_changed(slot: StringName, equipped: bool)

@export var skeleton_path: NodePath = NodePath("../Skeleton3D")

const SLOT_BONES := {
	&"helmet": "Head",
	&"chest": "Chest",
	&"shoulder_l": "Shoulder_L",
	&"shoulder_r": "Shoulder_R",
	&"glove_l": "Hand_L",
	&"glove_r": "Hand_R",
	&"leg_l": "Leg_L",
	&"leg_r": "Leg_R",
	&"boot_l": "Foot_L",
	&"boot_r": "Foot_R",
	&"weapon": "Hand_R",
	&"back": "Chest"
}

var skeleton: Skeleton3D
var _mounts: Dictionary = {}
var _equipped: Dictionary = {}

func _ready() -> void:
	skeleton = get_node_or_null(skeleton_path) as Skeleton3D
	if skeleton == null:
		push_error("EquipmentManager: Skeleton3D não encontrado em %s." % skeleton_path)
		return
	for slot in SLOT_BONES:
		_create_mount(slot, SLOT_BONES[slot])

func _create_mount(slot: StringName, bone_name: String) -> BoneAttachment3D:
	var bone_index := skeleton.find_bone(bone_name)
	if bone_index < 0:
		push_warning("EquipmentManager: osso '%s' ausente; slot '%s' indisponível." % [bone_name, slot])
		return null
	var mount := BoneAttachment3D.new()
	mount.name = "EquipmentMount_%s" % String(slot)
	mount.bone_name = bone_name
	skeleton.add_child(mount)
	_mounts[slot] = mount
	return mount

func equip(slot: StringName, equipment_scene: PackedScene) -> bool:
	if skeleton == null or not SLOT_BONES.has(slot) or equipment_scene == null:
		return false
	var mount := _mounts.get(slot) as BoneAttachment3D
	if mount == null or not is_instance_valid(mount):
		return false
	var instance := equipment_scene.instantiate()
	if not (instance is Node3D):
		instance.free()
		push_warning("EquipmentManager: equipamento '%s' precisa ter raiz Node3D." % slot)
		return false
	_remove_current(slot)
	mount.add_child(instance)
	_equipped[slot] = instance
	equipment_changed.emit(slot, true)
	return true

func unequip(slot: StringName) -> bool:
	if not _equipped.has(slot):
		return false
	_remove_current(slot)
	equipment_changed.emit(slot, false)
	return true

func unequip_all() -> void:
	for slot in _equipped.keys():
		_remove_current(slot)
		equipment_changed.emit(slot, false)

func is_equipped(slot: StringName) -> bool:
	return _equipped.has(slot)

func get_equipped_slots() -> Array[StringName]:
	var slots: Array[StringName] = []
	for slot in _equipped.keys():
		slots.append(slot)
	return slots

func _remove_current(slot: StringName) -> void:
	var current := _equipped.get(slot) as Node3D
	if current != null and is_instance_valid(current):
		current.queue_free()
	_equipped.erase(slot)
