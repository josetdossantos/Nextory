extends Node3D
## Ninja Shobu — arena de ação 3D com menu, câmera isométrica e combate ARPG.

const MOVE_SPEED := 5.0
const TURN_SPEED := 12.0
const PLAYER_MAX_HEALTH := 100
const ENEMY_MAX_HEALTH := 180
const CAMERA_HEIGHT := 10.0
const CAMERA_DISTANCE := 10.0
const RPG_RULES = preload("res://scripts/progression/rpg_rules.gd")
const WEAPON_SKILL_TREE = preload("res://scripts/progression/weapon_skill_tree.gd")
const CHARACTER_SKILL_TREE = preload("res://scripts/progression/character_skill_tree.gd")
const SAVE_MANAGER_SCRIPT = preload("res://scripts/save/save_manager.gd")

var player: CharacterBody3D
var enemy: CharacterBody3D
var player_rig: Node3D
var enemy_rig: Node3D
var player_attack_arm: Node3D
var player_sword: Node3D
var camera_pivot: Node3D
var camera: Camera3D
var mobile_controls: Control
var status_label: Label
var menu_layer: CanvasLayer
var menu_info: Label
var player_health_bar: ProgressBar
var enemy_health_bar: ProgressBar
var spawn_director: Node
var mobile_move := Vector2.ZERO
var yaw := 0.0
var player_health := PLAYER_MAX_HEALTH
var enemy_health := ENEMY_MAX_HEALTH
var attack_cooldown := 0.0
var enemy_attack_cooldown := 0.0
var dodge_timer := 0.0
var attack_animation_timer := 0.0
var dodge_direction := Vector3.ZERO
var combo_step := 0
var combo_window := 0.0
var is_blocking := false
var mobile_blocking := false
var game_started := false
var equipment_manager: Node
var boss_reward_manager: Node
var rpg_save_manager: Node
var rpg_save_path := "user://ninja_shobu_rpg_save.json"
var character_progression := {"class_id": "assassin", "alignment": "neutral", "skill_points": 1, "learned_skills": {}}
var current_mana := 60
var max_mana := 60
var max_player_health := 100
var gold := 0
var weapon_skill_cooldown := 0.0
var rpg_status_label: Label

func _ready() -> void:
	_setup_input()
	_build_environment()
	_build_player()
	_build_enemy()
	_build_spawn_director()
	_build_rpg_systems()
	_build_camera()
	_build_hud()
	_build_main_menu()

func _process(delta: float) -> void:
	if attack_animation_timer > 0.0:
		attack_animation_timer = maxf(0.0, attack_animation_timer - delta)
		if player_attack_arm != null:
			var progress := 1.0 - attack_animation_timer / 0.22
			player_attack_arm.rotation.x = -1.15 * sin(progress * PI)
			if attack_animation_timer <= 0.0:
				player_attack_arm.rotation.x = 0.0
	if combo_window > 0.0:
		combo_window = maxf(0.0, combo_window - delta)
	else:
		combo_step = 0
	weapon_skill_cooldown = maxf(0.0, weapon_skill_cooldown - delta)

func _physics_process(delta: float) -> void:
	if player == null:
		return
	camera_pivot.global_position = player.global_position + Vector3(0, 0.9, 0)
	if not game_started:
		return

	attack_cooldown = maxf(0.0, attack_cooldown - delta)
	enemy_attack_cooldown = maxf(0.0, enemy_attack_cooldown - delta)
	dodge_timer = maxf(0.0, dodge_timer - delta)
	is_blocking = mobile_blocking or Input.is_action_pressed("block")
	if Input.is_action_just_pressed("dodge"):
		_start_dodge()

	var input_2d := mobile_move if mobile_move.length() > 0.05 else Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var direction := Vector3(input_2d.x, 0.0, input_2d.y).rotated(Vector3.UP, yaw)
	if direction.length_squared() > 0.001:
		direction = direction.normalized()
		player.rotation.y = lerp_angle(player.rotation.y, atan2(-direction.x, -direction.z), TURN_SPEED * delta)
	player.velocity.x = direction.x * MOVE_SPEED
	player.velocity.z = direction.z * MOVE_SPEED
	if dodge_timer > 0.0:
		player.velocity.x = dodge_direction.x * MOVE_SPEED * 2.35
		player.velocity.z = dodge_direction.z * MOVE_SPEED * 2.35
	if not player.is_on_floor():
		player.velocity.y -= 22.0 * delta
	elif Input.is_action_just_pressed("jump"):
		_jump()
	player.move_and_slide()

	if Input.is_action_just_pressed("attack"):
		_try_attack()
	if enemy != null and is_instance_valid(enemy):
		_update_enemy(delta)
	_update_hud_text()

func _setup_input() -> void:
	_add_key_action("move_forward", KEY_W)
	_add_key_action("move_back", KEY_S)
	_add_key_action("move_left", KEY_A)
	_add_key_action("move_right", KEY_D)
	_add_key_action("jump", KEY_SPACE)
	_add_key_action("attack", KEY_J)
	_add_key_action("block", KEY_K)
	_add_key_action("dodge", KEY_L)

func _add_key_action(action: StringName, key: Key) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var event := InputEventKey.new()
	event.physical_keycode = key
	InputMap.action_add_event(action, event)

func _build_environment() -> void:
	var world_environment := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color(0.025, 0.035, 0.065)
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.58, 0.61, 0.72)
	environment.ambient_light_energy = 0.82
	world_environment.environment = environment
	add_child(world_environment)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.35
	sun.shadow_enabled = false
	add_child(sun)

	var floor_body := StaticBody3D.new()
	floor_body.name = "DojoCourtyard"
	var floor_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(52, 52)
	floor_mesh.mesh = plane
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color(0.105, 0.13, 0.17)
	floor_material.roughness = 0.94
	floor_mesh.material_override = floor_material
	floor_body.add_child(floor_mesh)
	var floor_collision := CollisionShape3D.new()
	var floor_shape := BoxShape3D.new()
	floor_shape.size = Vector3(52, 0.2, 52)
	floor_collision.shape = floor_shape
	floor_collision.position.y = -0.1
	floor_body.add_child(floor_collision)
	add_child(floor_body)

	_add_box(self, "ArenaStone", Vector3(0, 0.035, 0), Vector3(15, 0.08, 15), Color(0.17, 0.19, 0.22))
	_add_torii(Vector3(0, 0, -8.0))
	for side in [-1.0, 1.0]:
		_add_lantern(Vector3(side * 5.7, 0, -3.0))
		_add_lantern(Vector3(side * 5.7, 0, 4.0))
		_add_tree(Vector3(side * 8.0, 0, -6.0))
		_add_tree(Vector3(side * 8.5, 0, 5.0))
	for index in range(12):
		var angle := TAU * float(index) / 12.0
		var marker := MeshInstance3D.new()
		var ring := CylinderMesh.new()
		ring.top_radius = 0.08
		ring.bottom_radius = 0.08
		ring.height = 0.025
		marker.mesh = ring
		marker.position = Vector3(cos(angle) * 6.8, 0.1, sin(angle) * 6.8)
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(0.72, 0.42, 0.16)
		marker.material_override = material
		add_child(marker)

func _add_torii(at: Vector3) -> void:
	var red := Color(0.34, 0.075, 0.055)
	_add_box(self, "ToriiLeft", at + Vector3(-2.5, 2.0, 0), Vector3(0.42, 4.0, 0.48), red)
	_add_box(self, "ToriiRight", at + Vector3(2.5, 2.0, 0), Vector3(0.42, 4.0, 0.48), red)
	_add_box(self, "ToriiBeam", at + Vector3(0, 4.0, 0), Vector3(6.3, 0.42, 0.72), red)
	_add_box(self, "ToriiLowerBeam", at + Vector3(0, 2.85, 0), Vector3(5.0, 0.22, 0.42), Color(0.16, 0.11, 0.09))
	_add_box(self, "ToriiCap", at + Vector3(0, 4.28, 0), Vector3(6.8, 0.18, 0.88), Color(0.12, 0.085, 0.075))

func _add_lantern(at: Vector3) -> void:
	_add_box(self, "LanternBase", at + Vector3(0, 0.22, 0), Vector3(0.62, 0.44, 0.62), Color(0.22, 0.19, 0.17))
	_add_box(self, "LanternLight", at + Vector3(0, 0.78, 0), Vector3(0.48, 0.68, 0.48), Color(0.82, 0.53, 0.22), true)
	_add_box(self, "LanternRoof", at + Vector3(0, 1.18, 0), Vector3(0.76, 0.16, 0.76), Color(0.16, 0.12, 0.1))

func _add_tree(at: Vector3) -> void:
	var trunk := MeshInstance3D.new()
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.18
	trunk_mesh.bottom_radius = 0.3
	trunk_mesh.height = 2.3
	trunk.mesh = trunk_mesh
	trunk.position = at + Vector3(0, 1.15, 0)
	var bark := StandardMaterial3D.new()
	bark.albedo_color = Color(0.19, 0.12, 0.095)
	trunk.material_override = bark
	add_child(trunk)
	for offset in [Vector3(0, 2.25, 0), Vector3(0.45, 2.7, 0.15), Vector3(-0.4, 2.65, -0.1)]:
		var crown := MeshInstance3D.new()
		var crown_mesh := SphereMesh.new()
		crown_mesh.radius = 1.05 if offset.y < 2.5 else 0.78
		crown_mesh.height = crown_mesh.radius * 1.45
		crown.mesh = crown_mesh
		crown.position = at + offset
		var leaves := StandardMaterial3D.new()
		leaves.albedo_color = Color(0.075, 0.19, 0.15)
		leaves.roughness = 0.95
		crown.material_override = leaves
		add_child(crown)

func _add_box(parent: Node3D, part_name: String, at: Vector3, dimensions: Vector3, tint: Color, emissive := false) -> MeshInstance3D:
	var part := MeshInstance3D.new()
	part.name = part_name
	var mesh := BoxMesh.new()
	mesh.size = dimensions
	part.mesh = mesh
	part.position = at
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.72
	if emissive:
		material.emission_enabled = true
		material.emission = tint
		material.emission_energy_multiplier = 0.8
	part.material_override = material
	parent.add_child(part)
	return part

func _build_player() -> void:
	player = CharacterBody3D.new()
	player.name = "Shinobi"
	player.position = Vector3(0, 0.08, 1.5)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.34
	capsule.height = 1.72
	collision.shape = capsule
	collision.position.y = 0.86
	player.add_child(collision)
	player_rig = _build_humanoid(player, Color(0.12, 0.17, 0.25), Color(0.62, 0.12, 0.08), Color(0.08, 0.1, 0.15))
	player_attack_arm = player_rig.get_node("RightArmPivot") as Node3D
	player_sword = player_rig.get_node("Katana") as Node3D
	add_child(player)

func _build_enemy() -> void:
	enemy_health = ENEMY_MAX_HEALTH
	enemy = CharacterBody3D.new()
	enemy.name = "Rival"
	enemy.position = Vector3(0, 0.08, -3.7)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.36
	capsule.height = 1.72
	collision.shape = capsule
	collision.position.y = 0.86
	enemy.add_child(collision)
	enemy_rig = _build_humanoid(enemy, Color(0.25, 0.1, 0.12), Color(0.15, 0.22, 0.3), Color(0.11, 0.075, 0.08))
	add_child(enemy)

func _build_humanoid(parent: Node3D, cloth: Color, accent: Color, armor: Color) -> Node3D:
	var rig := Node3D.new()
	rig.name = "HumanoidRig"
	parent.add_child(rig)
	_add_capsule_part(rig, "Torso", Vector3(0, 1.0, 0), Vector3(0.34, 0.72, 0.27), cloth)
	_add_sphere_part(rig, "Head", Vector3(0, 1.62, 0), 0.205, Color(0.68, 0.52, 0.41))
	_add_box(rig, "ChestArmor", Vector3(0, 1.08, -0.18), Vector3(0.58, 0.42, 0.12), armor)
	_add_capsule_part(rig, "Scarf", Vector3(0, 1.38, 0), Vector3(0.23, 0.18, 0.24), accent)
	_add_sphere_part(rig, "Hair", Vector3(0, 1.79, 0.02), 0.22, Color(0.055, 0.06, 0.075))
	_add_capsule_part(rig, "LeftLeg", Vector3(-0.14, 0.43, 0), Vector3(0.145, 0.62, 0.16), armor)
	_add_capsule_part(rig, "RightLeg", Vector3(0.14, 0.43, 0), Vector3(0.145, 0.62, 0.16), armor)
	var left_arm := Node3D.new()
	left_arm.name = "LeftArmPivot"
	left_arm.position = Vector3(-0.34, 1.25, 0)
	rig.add_child(left_arm)
	_add_capsule_part(left_arm, "LeftArm", Vector3(0, -0.22, 0), Vector3(0.13, 0.56, 0.14), cloth, Vector3(0, 0, -0.22))
	var right_arm := Node3D.new()
	right_arm.name = "RightArmPivot"
	right_arm.position = Vector3(0.34, 1.25, 0)
	rig.add_child(right_arm)
	_add_capsule_part(right_arm, "RightArm", Vector3(0, -0.22, 0), Vector3(0.13, 0.56, 0.14), cloth, Vector3(0, 0, 0.22))
	_add_box(right_arm, "Katana", Vector3(0.12, -0.42, -0.34), Vector3(0.075, 0.82, 0.055), Color(0.72, 0.78, 0.84))
	_add_box(right_arm, "KatanaGrip", Vector3(0.12, -0.12, -0.08), Vector3(0.12, 0.1, 0.12), accent)
	return rig

func _add_capsule_part(parent: Node3D, part_name: String, at: Vector3, dimensions: Vector3, tint: Color, tilt := Vector3.ZERO) -> void:
	var part := MeshInstance3D.new()
	part.name = part_name
	var mesh := CapsuleMesh.new()
	mesh.radius = dimensions.x
	mesh.height = dimensions.y
	part.mesh = mesh
	part.position = at
	part.rotation = tilt
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.76
	part.material_override = material
	parent.add_child(part)

func _add_sphere_part(parent: Node3D, part_name: String, at: Vector3, radius: float, tint: Color) -> void:
	var part := MeshInstance3D.new()
	part.name = part_name
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	part.mesh = mesh
	part.position = at
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.8
	part.material_override = material
	parent.add_child(part)


func _build_rpg_systems() -> void:
	equipment_manager = preload("res://scripts/inventory/equipment_manager.gd").new()
	equipment_manager.name = "EquipmentManager"
	add_child(equipment_manager)
	equipment_manager.set_auto_loot_filter("common", true)
	boss_reward_manager = preload("res://scripts/progression/boss_reward_manager.gd").new()
	boss_reward_manager.name = "BossRewardManager"
	add_child(boss_reward_manager)
	rpg_save_manager = SAVE_MANAGER_SCRIPT.new()
	rpg_save_manager.name = "RpgSaveManager"
	rpg_save_manager.set("save_path", rpg_save_path)
	add_child(rpg_save_manager)

	var starter_weapon := {
		"id": "dojo_katana", "name": "Katana do Dojo", "slot": "weapon",
		"rarity": "common", "durability": 100, "max_durability": 100,
		"attack": 4, "active_skill": "tornado", "active_skill_level": 1,
		"active_skill_max_level": 10, "active_skill_power": 1.0,
		"skill_points": 2, "mana_cost": 20, "cooldown": 8.0,
		"duration": 3.0, "passive_skill": "blade_flow", "passive_level": 1
	}
	if equipment_manager.collect_drop(starter_weapon):
		equipment_manager.equip_item("dojo_katana")
	character_progression = CHARACTER_SKILL_TREE.unlock_or_upgrade(character_progression, "blade_mastery")
	# Derive the real mana cap before restoring the saved mana value. Otherwise a
	# character with upgraded Intelligence is incorrectly clamped to the base 60 MP.
	_refresh_derived_stats()
	_load_rpg_state()
	_refresh_derived_stats()
	GameSession.state_changed.connect(_on_game_session_changed)
	equipment_manager.inventory_changed.connect(_save_rpg_state)
	equipment_manager.equipment_changed.connect(_on_equipment_changed)
	boss_reward_manager.chapter_reward_claimed.connect(_on_boss_reward_claimed)
	boss_reward_manager.event_reward_granted.connect(_on_event_reward_granted)
	_update_rpg_hud()

func _load_rpg_state() -> void:
	var payload: Dictionary = rpg_save_manager.call("load_game")
	if payload.is_empty():
		return
	var equipment_snapshot: Variant = payload.get("equipment", null)
	var boss_snapshot: Variant = payload.get("boss_rewards", null)
	var progression: Variant = payload.get("character_progression", null)
	if equipment_snapshot is Dictionary:
		equipment_manager.restore_snapshot(equipment_snapshot)
	if boss_snapshot is Dictionary:
		boss_reward_manager.restore_snapshot(boss_snapshot)
	if progression is Dictionary:
		character_progression = progression.duplicate(true)
	var session_snapshot: Variant = payload.get("game_session", null)
	if session_snapshot is Dictionary:
		if not GameSession.restore_snapshot(session_snapshot):
			push_warning("Snapshot da sessão RPG inválido; mantendo progresso atual.")
		_refresh_derived_stats()
	current_mana = clampi(int(payload.get("current_mana", current_mana)), 0, max_mana)
	gold = maxi(0, int(payload.get("gold", gold)))

func _save_rpg_state(_unused = null) -> void:
	if rpg_save_manager == null or equipment_manager == null or boss_reward_manager == null:
		return
	rpg_save_manager.call("save_game", {
		"equipment": equipment_manager.make_snapshot(),
		"boss_rewards": boss_reward_manager.make_snapshot(),
		"character_progression": character_progression.duplicate(true),
		"game_session": GameSession.make_snapshot(),
		"current_mana": current_mana,
		"gold": gold
	})

func _on_game_session_changed(_snapshot: Dictionary) -> void:
	_save_rpg_state()
	_update_hud_text()

func _on_boss_reward_claimed(_chapter: int, reward: Dictionary) -> void:
	_grant_reward_item(reward)

func _on_event_reward_granted(_event_id: String, reward: Dictionary) -> void:
	_grant_reward_item(reward)

func _grant_reward_item(reward: Dictionary) -> void:
	var item := reward.duplicate(true)
	item["slot"] = str(item.get("type", "power"))
	item["durability"] = 100
	item["max_durability"] = 100
	equipment_manager.collect_drop(item)
	_save_rpg_state()

func _get_combat_stats() -> Dictionary:
	var bonuses := {}
	var weapon: Dictionary = equipment_manager.equipped.get("weapon", {})
	if not weapon.is_empty():
		bonuses["attack"] = int(weapon.get("attack", 0))
	var result: Dictionary = RPG_RULES.calculate_class_attributes(
		str(character_progression.get("class_id", "assassin")),
		GameSession.attributes,
		bonuses
	)
	var mastery_rank := CHARACTER_SKILL_TREE.get_rank(character_progression, "blade_mastery")
	result["physical_attack"] = roundi(float(result.get("physical_attack", 0)) * (1.0 + float(mastery_rank) * 0.02))
	return result

func _refresh_derived_stats() -> void:
	var stats := _get_combat_stats()
	max_player_health = maxi(1, int(stats.get("max_health", PLAYER_MAX_HEALTH)))
	max_mana = maxi(1, int(stats.get("max_mana", 60)))
	player_health = clampi(player_health, 0, max_player_health)
	current_mana = clampi(current_mana, 0, max_mana)
	if player_health_bar != null:
		player_health_bar.max_value = max_player_health
		player_health_bar.value = player_health
	_update_rpg_hud()

func _on_equipment_changed(_slot: String, _item: Dictionary) -> void:
	_refresh_derived_stats()
	_save_rpg_state()

func _cast_weapon_skill() -> void:
	if not game_started or equipment_manager == null:
		return
	var weapon: Dictionary = equipment_manager.equipped.get("weapon", {})
	var result: Dictionary = WEAPON_SKILL_TREE.cast_result(weapon, current_mana, weapon_skill_cooldown)
	if result.is_empty():
		if rpg_status_label != null:
			rpg_status_label.text = "Habilidade indisponível: mana ou recarga insuficiente."
		return
	current_mana = int(result["mana_after"])
	weapon_skill_cooldown = float(result["cooldown"])
	var skill_damage := roundi(32.0 * float(result["power_multiplier"]))
	if enemy != null and is_instance_valid(enemy) and player.global_position.distance_to(enemy.global_position) <= 4.5:
		enemy_health = maxi(0, enemy_health - skill_damage)
		if enemy_health == 0:
			_defeat_enemy()
	_update_rpg_hud()
	_update_hud_text()
	_save_rpg_state()

func _repair_equipment() -> void:
	if equipment_manager == null:
		return
	var repaired: int = int(equipment_manager.repair_all())
	if rpg_status_label != null:
		rpg_status_label.text = "Ferreiro: %d peça(s) reparada(s)." % repaired
	_save_rpg_state()

func _update_rpg_hud() -> void:
	if rpg_status_label == null:
		return
	var stats := _get_combat_stats()
	var weapon: Dictionary = equipment_manager.equipped.get("weapon", {})
	var skill_name := str(weapon.get("active_skill", "nenhuma")).to_upper()
	rpg_status_label.text = "%s • HP %d • MP %d/%d • Ouro %d\nATQ %d • Skill %s Nv.%d • Recarga %.1fs" % [
		str(character_progression.get("class_id", "assassin")).to_upper(),
		player_health, current_mana, max_mana, gold,
		int(stats.get("physical_attack", 0)), skill_name,
		int(weapon.get("active_skill_level", 0)), weapon_skill_cooldown
	]

func _defeat_enemy() -> void:
	if enemy == null or not is_instance_valid(enemy):
		return
	var reward: Dictionary = RPG_RULES.calculate_reward(25, 5, GameSession.level, 1, 0, {"power": 0})
	GameSession.add_experience(int(reward["xp"]))
	gold += int(reward["gold"])
	var stats := _get_combat_stats()
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	var rarity := RPG_RULES.roll_rarity(int(stats.get("luck", 0)), 0, rng)
	var drop := {
		"id": "dojo_drop_%d" % Time.get_ticks_msec(),
		"name": "Espólio do Rival", "slot": "armor", "rarity": rarity,
		"durability": 70, "max_durability": 100,
		"defense": 2, "attack": 1
	}
	equipment_manager.collect_drop(drop)
	if spawn_director != null:
		spawn_director.schedule_respawn("dojo", "rival", 0, {"level": GameSession.level, "kind": "normal"})
	enemy.queue_free()
	enemy = null
	_save_rpg_state()
	_update_rpg_hud()

func _build_spawn_director() -> void:
	spawn_director = Node.new()
	spawn_director.name = "SpawnDirector"
	spawn_director.set_script(preload("res://scripts/world/spawn_director.gd"))
	add_child(spawn_director)
	spawn_director.respawn_due.connect(_on_enemy_respawn_due)

func _on_enemy_respawn_due(area_id: String, monster_id: String, monster_data: Dictionary) -> void:
	if area_id != "dojo" or monster_id != "rival" or (enemy != null and is_instance_valid(enemy)):
		return
	_build_enemy()
	_update_hud_text()

func _build_camera() -> void:
	camera_pivot = Node3D.new()
	camera_pivot.name = "IsometricCameraPivot"
	add_child(camera_pivot)
	camera = Camera3D.new()
	camera.position = Vector3(CAMERA_DISTANCE, CAMERA_HEIGHT, CAMERA_DISTANCE)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 16.0
	camera.current = true
	camera.far = 70.0
	camera_pivot.add_child(camera)
	camera.look_at(Vector3(0, 0.8, 0), Vector3.UP)

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.name = "GameHUD"
	add_child(layer)
	var hud := VBoxContainer.new()
	hud.position = Vector2(18, 16)
	hud.add_theme_constant_override("separation", 5)
	layer.add_child(hud)
	status_label = Label.new()
	status_label.add_theme_color_override("font_color", Color(0.96, 0.92, 0.82))
	status_label.add_theme_font_size_override("font_size", 17)
	hud.add_child(status_label)
	player_health_bar = _make_health_bar(Color(0.68, 0.13, 0.11))
	player_health_bar.max_value = max_player_health
	player_health_bar.value = player_health
	player_health_bar.custom_minimum_size = Vector2(205, 12)
	hud.add_child(player_health_bar)
	enemy_health_bar = _make_health_bar(Color(0.78, 0.42, 0.12))
	enemy_health_bar.custom_minimum_size = Vector2(205, 9)
	hud.add_child(enemy_health_bar)
	rpg_status_label = Label.new()
	rpg_status_label.add_theme_color_override("font_color", Color(0.86, 0.82, 0.72))
	rpg_status_label.add_theme_font_size_override("font_size", 13)
	hud.add_child(rpg_status_label)
	var skill_button := _make_menu_button("HABILIDADE DA ARMA")
	skill_button.pressed.connect(_cast_weapon_skill)
	hud.add_child(skill_button)
	var repair_button := _make_menu_button("REPARAR EQUIPAMENTO")
	repair_button.pressed.connect(_repair_equipment)
	hud.add_child(repair_button)
	hud.visible = false

	mobile_controls = Control.new()
	mobile_controls.name = "TouchControls"
	mobile_controls.set_script(preload("res://scripts/mobile_controls.gd"))
	mobile_controls.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mobile_controls.visible = false
	layer.add_child(mobile_controls)
	mobile_controls.move_changed.connect(_on_mobile_move_changed)
	mobile_controls.look_dragged.connect(_on_mobile_look_dragged)
	mobile_controls.attack_pressed.connect(_try_attack)
	mobile_controls.dodge_pressed.connect(_start_dodge)
	mobile_controls.jump_pressed.connect(_jump)
	mobile_controls.block_changed.connect(_on_block_changed)
	set_meta("hud_root", hud)

func _make_health_bar(fill: Color) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.min_value = 0
	bar.max_value = 100
	bar.show_percentage = false
	var background := StyleBoxFlat.new()
	background.bg_color = Color(0.035, 0.045, 0.06, 0.88)
	background.corner_radius_top_left = 4
	background.corner_radius_top_right = 4
	background.corner_radius_bottom_left = 4
	background.corner_radius_bottom_right = 4
	var foreground := StyleBoxFlat.new()
	foreground.bg_color = fill
	foreground.corner_radius_top_left = 4
	foreground.corner_radius_top_right = 4
	foreground.corner_radius_bottom_left = 4
	foreground.corner_radius_bottom_right = 4
	bar.add_theme_stylebox_override("background", background)
	bar.add_theme_stylebox_override("fill", foreground)
	return bar

func _build_main_menu() -> void:
	menu_layer = CanvasLayer.new()
	menu_layer.name = "MainMenu"
	add_child(menu_layer)
	var backdrop := ColorRect.new()
	backdrop.color = Color(0.012, 0.02, 0.035, 0.42)
	backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	menu_layer.add_child(backdrop)

	var panel := PanelContainer.new()
	panel.anchor_left = 0.5
	panel.anchor_right = 0.5
	panel.anchor_top = 0.5
	panel.anchor_bottom = 0.5
	panel.offset_left = -225
	panel.offset_right = 225
	panel.offset_top = -205
	panel.offset_bottom = 205
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color(0.025, 0.035, 0.055, 0.91)
	panel_style.border_color = Color(0.68, 0.35, 0.16, 0.9)
	panel_style.set_border_width_all(2)
	panel_style.set_corner_radius_all(12)
	panel_style.content_margin_left = 28
	panel_style.content_margin_right = 28
	panel_style.content_margin_top = 25
	panel_style.content_margin_bottom = 25
	panel.add_theme_stylebox_override("panel", panel_style)
	menu_layer.add_child(panel)

	var column := VBoxContainer.new()
	column.alignment = BoxContainer.ALIGNMENT_CENTER
	column.add_theme_constant_override("separation", 13)
	panel.add_child(column)

	var eyebrow := Label.new()
	eyebrow.text = "A LENDA DOS SHINOBI"
	eyebrow.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	eyebrow.add_theme_color_override("font_color", Color(0.82, 0.56, 0.31))
	eyebrow.add_theme_font_size_override("font_size", 13)
	column.add_child(eyebrow)

	var title := Label.new()
	title.text = "NINJA SHOBU"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_color_override("font_color", Color(0.96, 0.91, 0.8))
	title.add_theme_font_size_override("font_size", 34)
	column.add_child(title)

	var subtitle := Label.new()
	subtitle.text = "O caminho da lâmina começa aqui"
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.add_theme_color_override("font_color", Color(0.68, 0.72, 0.78))
	subtitle.add_theme_font_size_override("font_size", 14)
	column.add_child(subtitle)

	var separator := HSeparator.new()
	column.add_child(separator)

	var start_button := _make_menu_button("INICIAR JORNADA")
	start_button.pressed.connect(_start_game)
	column.add_child(start_button)

	var controls_button := _make_menu_button("COMO JOGAR")
	controls_button.pressed.connect(_show_controls_help)
	column.add_child(controls_button)

	menu_info = Label.new()
	menu_info.text = "Explore. Aprimore sua técnica. Vença."
	menu_info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	menu_info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	menu_info.add_theme_color_override("font_color", Color(0.68, 0.7, 0.74))
	menu_info.add_theme_font_size_override("font_size", 12)
	column.add_child(menu_info)

func _make_menu_button(caption: String) -> Button:
	var button := Button.new()
	button.text = caption
	button.custom_minimum_size = Vector2(0, 48)
	button.add_theme_font_size_override("font_size", 16)
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.27, 0.09, 0.065, 0.96)
	normal.border_color = Color(0.76, 0.43, 0.2)
	normal.set_border_width_all(1)
	normal.set_corner_radius_all(6)
	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = Color(0.42, 0.15, 0.08, 1.0)
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", hover)
	button.add_theme_color_override("font_color", Color(0.98, 0.93, 0.84))
	return button

func _show_controls_help() -> void:
	menu_info.text = "Joystick: mover • Arraste à direita: câmera\nATQ: atacar • DEF: bloquear • ESQ: esquivar • PULO: saltar"

func _start_game() -> void:
	game_started = true
	menu_layer.visible = false
	var hud_root := get_meta("hud_root") as Control
	hud_root.visible = true
	mobile_controls.visible = true
	_update_hud_text()

func _on_mobile_move_changed(value: Vector2) -> void:
	mobile_move = value

func _on_mobile_look_dragged(delta: Vector2) -> void:
	yaw -= delta.x * 0.0045
	camera_pivot.rotation.y = yaw

func _on_block_changed(pressed: bool) -> void:
	mobile_blocking = pressed

func _jump() -> void:
	if game_started and player != null and player.is_on_floor():
		player.velocity.y = 7.0

func _start_dodge() -> void:
	if not game_started or player == null:
		return
	var direction := Vector3(mobile_move.x, 0.0, mobile_move.y).rotated(Vector3.UP, yaw)
	if direction.length_squared() < 0.01:
		direction = -player.global_transform.basis.z
	dodge_direction = direction.normalized()
	dodge_timer = 0.34

func _try_attack() -> void:
	if not game_started or attack_cooldown > 0.0 or enemy == null or not is_instance_valid(enemy):
		return
	attack_cooldown = 0.38
	combo_step = (combo_step % 3) + 1 if combo_window > 0.0 else 1
	combo_window = 0.72
	attack_animation_timer = 0.22
	var distance := player.global_position.distance_to(enemy.global_position)
	var facing := -player.global_transform.basis.z
	var to_enemy := (enemy.global_position - player.global_position).normalized()
	if distance <= 2.55 and facing.dot(to_enemy) > -0.25:
		var stats := _get_combat_stats()
		var combo_multiplier := 1.0 if combo_step == 1 else (1.35 if combo_step == 2 else 1.8)
		var damage := maxi(1, roundi(float(stats.get("physical_attack", 8)) * combo_multiplier))
		enemy_health = maxi(0, enemy_health - damage)
		enemy_health_bar.value = float(enemy_health) / float(ENEMY_MAX_HEALTH) * 100.0
		equipment_manager.damage_durability("weapon", 1)
		if enemy_health == 0:
			_defeat_enemy()
	_update_hud_text()

func _update_enemy(delta: float) -> void:
	var to_player := player.global_position - enemy.global_position
	to_player.y = 0.0
	var distance := to_player.length()
	if distance > 1.55:
		var direction := to_player.normalized()
		enemy.velocity.x = direction.x * 2.1
		enemy.velocity.z = direction.z * 2.1
		enemy.rotation.y = lerp_angle(enemy.rotation.y, atan2(-direction.x, -direction.z), 7.0 * delta)
	else:
		enemy.velocity.x = move_toward(enemy.velocity.x, 0.0, 12.0 * delta)
		enemy.velocity.z = move_toward(enemy.velocity.z, 0.0, 12.0 * delta)
		if enemy_attack_cooldown <= 0.0:
			enemy_attack_cooldown = 1.25
			if dodge_timer <= 0.0:
				player_health = maxi(0, player_health - (4 if is_blocking else 12))
				player_health_bar.value = float(player_health)
	if not enemy.is_on_floor():
		enemy.velocity.y -= 22.0 * delta
	else:
		enemy.velocity.y = 0.0
	enemy.move_and_slide()

func _update_hud_text() -> void:
	if status_label == null:
		return
	var rival_text := "DERROTADO" if enemy == null or not is_instance_valid(enemy) else "RIVAL"
	status_label.text = "NINJA SHOBU  •  " + rival_text + "  •  Nv. " + str(GameSession.level) + "  •  XP " + str(GameSession.experience) + "/" + str(GameSession.experience_to_next_level())
	if player_health_bar != null:
		player_health_bar.value = float(player_health)
	if enemy_health_bar != null:
		enemy_health_bar.value = 0.0 if enemy == null else float(enemy_health) / float(ENEMY_MAX_HEALTH) * 100.0
	_update_rpg_hud()

func _unhandled_input(event: InputEvent) -> void:
	if not game_started:
		return
	if event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		yaw -= event.relative.x * 0.004
		camera_pivot.rotation.y = yaw
