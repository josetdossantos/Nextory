extends CharacterBody3D
## Personagem humanoide provisório com esqueleto real e animações dirigidas pelo AnimationTree.
## A malha procedural é uma base técnica; será substituída pelo GLB artístico final.

const BONE_DEFS := [
	{"name":"Root","parent":-1,"position":Vector3.ZERO},
	{"name":"Hips","parent":0,"position":Vector3(0,0.88,0)},
	{"name":"Spine","parent":1,"position":Vector3(0,0.10,0)},
	{"name":"Chest","parent":2,"position":Vector3(0,0.25,0)},
	{"name":"Neck","parent":3,"position":Vector3(0,0.25,0)},
	{"name":"Head","parent":4,"position":Vector3(0,0.12,0)},
	{"name":"Shoulder_L","parent":3,"position":Vector3(-0.22,0.17,0)},
	{"name":"Arm_L","parent":6,"position":Vector3(-0.02,-0.23,0)},
	{"name":"Hand_L","parent":7,"position":Vector3(0,-0.23,0)},
	{"name":"Shoulder_R","parent":3,"position":Vector3(0.22,0.17,0)},
	{"name":"Arm_R","parent":9,"position":Vector3(0.02,-0.23,0)},
	{"name":"Hand_R","parent":10,"position":Vector3(0,-0.23,0)},
	{"name":"Leg_L","parent":1,"position":Vector3(-0.13,-0.08,0)},
	{"name":"Shin_L","parent":12,"position":Vector3(0,-0.34,0)},
	{"name":"Foot_L","parent":13,"position":Vector3(0,-0.30,-0.05)},
	{"name":"Leg_R","parent":1,"position":Vector3(0.13,-0.08,0)},
	{"name":"Shin_R","parent":15,"position":Vector3(0,-0.34,0)},
	{"name":"Foot_R","parent":16,"position":Vector3(0,-0.30,-0.05)}
]

var skeleton: Skeleton3D
var animation_player: AnimationPlayer
var animation_tree: AnimationTree
var state_playback: AnimationNodeStateMachinePlayback
var equipment_manager: EquipmentManager
var _action_locked := false
var _faction := "player"

func _ready() -> void:
	_build_collision()
	_build_skeleton()
	_build_animation_system()
	play_state("idle")

func _build_collision() -> void:
	var collision := CollisionShape3D.new()
	collision.name = "BodyCollision"
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.32
	capsule.height = 1.78
	collision.shape = capsule
	collision.position.y = 0.89
	add_child(collision)

func _build_skeleton() -> void:
	skeleton = Skeleton3D.new()
	skeleton.name = "Skeleton3D"
	add_child(skeleton)
	for definition in BONE_DEFS:
		skeleton.add_bone(definition.name)
	for index in BONE_DEFS.size():
		var definition: Dictionary = BONE_DEFS[index]
		skeleton.set_bone_parent(index, int(definition.parent))
		skeleton.set_bone_rest(index, Transform3D(Basis.IDENTITY, definition.position))
	_build_visual_attachments()
	equipment_manager = EquipmentManager.new()
	equipment_manager.name = "EquipmentManager"
	equipment_manager.skeleton_path = NodePath("../Skeleton3D")
	add_child(equipment_manager)

func _material(color: Color, metallic := 0.0, roughness := 0.78) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.metallic = metallic
	material.roughness = roughness
	return material

func _attachment(bone: String, node_name: String) -> BoneAttachment3D:
	var attachment := BoneAttachment3D.new()
	attachment.name = node_name
	attachment.bone_name = bone
	skeleton.add_child(attachment)
	return attachment

func _capsule(parent: Node3D, node_name: String, radius: float, height: float, color: Color, offset := Vector3.ZERO) -> MeshInstance3D:
	var mesh_instance := MeshInstance3D.new()
	mesh_instance.name = node_name
	var mesh := CapsuleMesh.new()
	mesh.radius = radius
	mesh.height = height
	mesh.radial_segments = 12
	mesh.rings = 4
	mesh_instance.mesh = mesh
	mesh_instance.position = offset
	mesh_instance.material_override = _material(color)
	parent.add_child(mesh_instance)
	return mesh_instance

func _sphere(parent: Node3D, node_name: String, radius: float, color: Color) -> MeshInstance3D:
	var part := MeshInstance3D.new()
	part.name = node_name
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 16
	mesh.rings = 8
	part.mesh = mesh
	part.material_override = _material(color)
	parent.add_child(part)
	return part

func _build_visual_attachments() -> void:
	var cloth := Color(0.075,0.105,0.16) if _faction == "player" else Color(0.19,0.075,0.085)
	var armor := Color(0.12,0.16,0.21) if _faction == "player" else Color(0.22,0.13,0.14)
	var accent := Color(0.58,0.12,0.075) if _faction == "player" else Color(0.12,0.25,0.32)
	var skin := Color(0.66,0.49,0.38)
	_capsule(_attachment("Hips","HipsVisual"),"WaistGuard",0.20,0.34,armor,Vector3(0,-0.01,0))
	_capsule(_attachment("Spine","SpineVisual"),"Torso",0.22,0.46,cloth,Vector3(0,0.02,0))
	_capsule(_attachment("Chest","ChestVisual"),"ChestArmor",0.27,0.38,armor,Vector3(0,0.02,-0.015))
	_capsule(_attachment("Neck","NeckVisual"),"Neck",0.085,0.18,skin)
	_sphere(_attachment("Head","HeadVisual"),"Head",0.17,skin)
	_sphere(_attachment("Head","HairVisual"),"Hair",0.177,Color(0.035,0.04,0.055)).position = Vector3(0,0.065,0.015)
	for side in ["L","R"]:
		var left := side == "L"
		var shoulder := "Shoulder_"+side
		var arm := "Arm_"+side
		var hand := "Hand_"+side
		var leg := "Leg_"+side
		var shin := "Shin_"+side
		var foot := "Foot_"+side
		_capsule(_attachment(shoulder,shoulder+"Visual"),"ShoulderPad",0.115,0.25,accent,Vector3(0,-0.07,0))
		_capsule(_attachment(arm,arm+"Visual"),"UpperArm",0.09,0.32,cloth,Vector3(0,-0.13,0))
		_capsule(_attachment(hand,hand+"Visual"),"ForearmGuard",0.075,0.28,armor,Vector3(0,-0.11,0))
		_sphere(_attachment(hand,hand+"Fist"),"Hand",0.075,skin)
		_capsule(_attachment(leg,leg+"Visual"),"Thigh",0.105,0.40,cloth,Vector3(0,-0.15,0))
		_capsule(_attachment(shin,shin+"Visual"),"ShinGuard",0.085,0.37,armor,Vector3(0,-0.15,0))
		var foot_node := _attachment(foot,foot+"Visual")
		var boot := MeshInstance3D.new()
		boot.name = "Boot"
		var boot_mesh := BoxMesh.new()
		boot_mesh.size = Vector3(0.16,0.12,0.28)
		boot.mesh = boot_mesh
		boot.position = Vector3(0,-0.02,-0.075)
		boot.material_override = _material(armor)
		foot_node.add_child(boot)
	_capsule(_attachment("Chest","ScarfVisual"),"Scarf",0.235,0.13,accent,Vector3(0,-0.10,-0.015))
	var sword_mount := _attachment("Hand_R","WeaponMount")
	var blade := MeshInstance3D.new()
	blade.name = "Katana"
	var blade_mesh := BoxMesh.new()
	blade_mesh.size = Vector3(0.045,0.78,0.035)
	blade.mesh = blade_mesh
	blade.position = Vector3(0,-0.40,-0.12)
	blade.rotation_degrees.x = -12
	blade.material_override = _material(Color(0.72,0.79,0.86),0.72,0.28)
	sword_mount.add_child(blade)
	var grip := MeshInstance3D.new()
	grip.name = "KatanaGrip"
	var grip_mesh := BoxMesh.new()
	grip_mesh.size = Vector3(0.075,0.20,0.075)
	grip.mesh = grip_mesh
	grip.position = Vector3(0,0.015,-0.12)
	grip.material_override = _material(accent)
	sword_mount.add_child(grip)

func _build_animation_system() -> void:
	animation_player = AnimationPlayer.new()
	animation_player.name = "AnimationPlayer"
	add_child(animation_player)
	var library := AnimationLibrary.new()
	for animation_name in ["idle","walk","run","attack_1","attack_2","attack_3","block","dodge","jump_start","fall","land","hit_react","victory"]:
		library.add_animation(animation_name, _make_animation(animation_name))
	animation_player.add_animation_library("",library)
	var machine := AnimationNodeStateMachine.new()
	for animation_name in ["idle","walk","run","attack_1","attack_2","attack_3","block","dodge","jump_start","fall","land","hit_react","victory"]:
		var animation_node := AnimationNodeAnimation.new()
		animation_node.animation = animation_name
		machine.add_node(animation_name,animation_node)
	for from_state in ["idle","walk","run","block","fall","land","victory"]:
		for to_state in ["idle","walk","run","block","fall","land","victory"]:
			if from_state != to_state:
				var transition := AnimationNodeStateMachineTransition.new()
				transition.xfade_time = 0.12
				machine.add_transition(from_state,to_state,transition)
	for base_state in ["idle","walk","run","block","fall","land"]:
		for action_state in ["attack_1","attack_2","attack_3","dodge","jump_start","hit_react","victory"]:
			var transition := AnimationNodeStateMachineTransition.new()
			transition.xfade_time = 0.08
			machine.add_transition(base_state,action_state,transition)
			var return_transition := AnimationNodeStateMachineTransition.new()
			return_transition.xfade_time = 0.12
			machine.add_transition(action_state,"idle",return_transition)
	animation_tree = AnimationTree.new()
	animation_tree.name = "AnimationTree"
	animation_tree.anim_player = NodePath("../AnimationPlayer")
	animation_tree.tree_root = machine
	add_child(animation_tree)
	animation_tree.active = true
	state_playback = animation_tree.get("parameters/playback") as AnimationNodeStateMachinePlayback

func _make_animation(animation_name: String) -> Animation:
	var animation := Animation.new()
	animation.resource_name = animation_name
	animation.length = 1.0
	animation.loop_mode = Animation.LOOP_LINEAR if animation_name in ["idle","walk","run","block","fall"] else Animation.LOOP_NONE
	var poses: Dictionary = {}
	match animation_name:
		"idle":
			animation.length = 1.8
			poses = {"Spine":[Vector3.ZERO,Vector3(0,0,0.025),Vector3.ZERO],"Shoulder_L":[Vector3.ZERO,Vector3(0,0,-0.04),Vector3.ZERO],"Shoulder_R":[Vector3.ZERO,Vector3(0,0,0.04),Vector3.ZERO]}
		"walk":
			animation.length = 0.8
			poses = {"Leg_L":[Vector3(-0.48,0,0),Vector3(0.48,0,0),Vector3(-0.48,0,0)],"Leg_R":[Vector3(0.48,0,0),Vector3(-0.48,0,0),Vector3(0.48,0,0)],"Shoulder_L":[Vector3(0.28,0,0),Vector3(-0.28,0,0),Vector3(0.28,0,0)],"Shoulder_R":[Vector3(-0.28,0,0),Vector3(0.28,0,0),Vector3(-0.28,0,0)]}
		"run":
			animation.length = 0.55
			poses = {"Leg_L":[Vector3(-0.72,0,0),Vector3(0.72,0,0),Vector3(-0.72,0,0)],"Leg_R":[Vector3(0.72,0,0),Vector3(-0.72,0,0),Vector3(0.72,0,0)],"Shoulder_L":[Vector3(0.48,0,0),Vector3(-0.48,0,0),Vector3(0.48,0,0)],"Shoulder_R":[Vector3(-0.48,0,0),Vector3(0.48,0,0),Vector3(-0.48,0,0)]}
		"attack_1":
			animation.length = 0.42
			poses = {"Shoulder_R":[Vector3(-0.35,0,0),Vector3(1.25,0,-0.65),Vector3(-0.15,0,0)],"Spine":[Vector3.ZERO,Vector3(0,0.15,0),Vector3.ZERO]}
		"attack_2":
			animation.length = 0.46
			poses = {"Shoulder_R":[Vector3(0.15,0,0.35),Vector3(1.35,0,0.85),Vector3.ZERO],"Spine":[Vector3.ZERO,Vector3(0,-0.18,0),Vector3.ZERO]}
		"attack_3":
			animation.length = 0.62
			poses = {"Shoulder_R":[Vector3(-0.5,0,0),Vector3(1.65,0,-1.0),Vector3.ZERO],"Spine":[Vector3.ZERO,Vector3(0,0.28,0),Vector3.ZERO],"Leg_L":[Vector3(-0.25,0,0),Vector3.ZERO,Vector3.ZERO]}
		"block":
			animation.length = 0.7
			poses = {"Shoulder_L":[Vector3(-0.7,0,0),Vector3(-0.7,0,0)],"Shoulder_R":[Vector3(-0.9,0,0),Vector3(-0.9,0,0)],"Spine":[Vector3(-0.12,0,0),Vector3(-0.12,0,0)]}
		"dodge":
			animation.length = 0.38
			poses = {"Spine":[Vector3(0,0,0.55),Vector3(0,0,-0.3),Vector3.ZERO],"Leg_L":[Vector3(-0.7,0,0),Vector3.ZERO,Vector3.ZERO],"Leg_R":[Vector3(0.65,0,0),Vector3.ZERO,Vector3.ZERO]}
		"jump_start":
			animation.length = 0.28
			poses = {"Leg_L":[Vector3(-0.55,0,0),Vector3.ZERO],"Leg_R":[Vector3(-0.55,0,0),Vector3.ZERO],"Shoulder_L":[Vector3(-0.45,0,0),Vector3.ZERO],"Shoulder_R":[Vector3(-0.45,0,0),Vector3.ZERO]}
		"fall":
			animation.length = 0.5
			poses = {"Leg_L":[Vector3(0.25,0,0),Vector3(0.25,0,0)],"Leg_R":[Vector3(0.25,0,0),Vector3(0.25,0,0)]}
		"land":
			animation.length = 0.32
			poses = {"Leg_L":[Vector3(-0.45,0,0),Vector3.ZERO],"Leg_R":[Vector3(-0.45,0,0),Vector3.ZERO],"Spine":[Vector3(0.22,0,0),Vector3.ZERO]}
		"hit_react":
			animation.length = 0.3
			poses = {"Spine":[Vector3(0.35,0,0),Vector3.ZERO],"Shoulder_L":[Vector3(-0.35,0,0),Vector3.ZERO],"Shoulder_R":[Vector3(-0.35,0,0),Vector3.ZERO]}
		"victory":
			animation.length = 1.4
			poses = {"Shoulder_L":[Vector3(-1.35,0,0),Vector3(-1.35,0,0)],"Shoulder_R":[Vector3(-1.35,0,0),Vector3(-1.35,0,0)]}
	for bone_name in poses:
		var bone_index := skeleton.find_bone(bone_name)
		if bone_index < 0:
			continue
		var values: Array = poses[bone_name]
		var track := animation.add_track(Animation.TYPE_VALUE)
		animation.track_set_path(track,NodePath("Skeleton3D:bone_pose/%d/rotation" % bone_index))
		var times := [0.0,animation.length * 0.5,animation.length]
		for key_index in values.size():
			animation.track_insert_key(track,times[key_index],Quaternion.from_euler(values[key_index]))
	return animation

func play_state(state_name: String) -> void:
	if state_playback == null or _action_locked:
		return
	state_playback.travel(state_name)

func play_action(action_name: String) -> void:
	if state_playback == null:
		return
	_action_locked = true
	state_playback.travel(action_name)
	var duration := 0.42
	if animation_player.has_animation_library(""):
		var animation := animation_player.get_animation_library("").get_animation(action_name)
		if animation:
			duration = animation.length
	await get_tree().create_timer(duration).timeout
	_action_locked = false
	if is_inside_tree():
		play_state("idle")

func set_faction(value: String) -> void:
	_faction = value

func equip_item(slot: StringName, equipment_scene: PackedScene) -> bool:
	if not is_instance_valid(equipment_manager):
		return false
	return equipment_manager.equip(slot, equipment_scene)

func unequip_item(slot: StringName) -> bool:
	if not is_instance_valid(equipment_manager):
		return false
	return equipment_manager.unequip(slot)

func is_item_equipped(slot: StringName) -> bool:
	return is_instance_valid(equipment_manager) and equipment_manager.is_equipped(slot)
