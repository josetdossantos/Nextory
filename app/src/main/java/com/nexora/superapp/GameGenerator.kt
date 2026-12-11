package com.nexora.superapp

/** Allowlisted original Godot 4 starter templates. Generated source is never executed by NEXORA. */
class GameGenerator {
    data class GeneratedFile(val fileName: String, val content: String, val templateId: String)

    fun generate(templateId: String): GeneratedFile = when (templateId) {
        "player_controller" -> GeneratedFile("player_controller.gd", playerController, templateId)
        "enemy_state_machine" -> GeneratedFile("enemy_state_machine.gd", enemyStateMachine, templateId)
        "combat_component" -> GeneratedFile("combat_component.gd", combatComponent, templateId)
        else -> throw IllegalArgumentException("Modelo de geração não permitido.")
    }

    private val playerController = """extends CharacterBody3D
class_name PlayerController

@export var move_speed: float = 5.0
@export var acceleration: float = 18.0
@export var gravity: float = 18.0

func _physics_process(delta: float) -> void:
    var input_2d := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
    var direction := Vector3(input_2d.x, 0.0, input_2d.y).normalized()
    velocity.x = move_toward(velocity.x, direction.x * move_speed, acceleration * delta)
    velocity.z = move_toward(velocity.z, direction.z * move_speed, acceleration * delta)
    if not is_on_floor():
        velocity.y -= gravity * delta
    elif velocity.y < 0.0:
        velocity.y = 0.0
    move_and_slide()
"""

    private val enemyStateMachine = """extends Node
class_name EnemyStateMachine

signal state_changed(previous_state: StringName, next_state: StringName)

enum State { IDLE, CHASE, ATTACK, STUNNED, DEAD }
var current_state: State = State.IDLE

func change_state(next_state: State) -> void:
    if current_state == State.DEAD:
        return
    var previous := StringName(State.keys()[current_state].to_lower())
    current_state = next_state
    var next := StringName(State.keys()[current_state].to_lower())
    state_changed.emit(previous, next)

func can_receive_damage() -> bool:
    return current_state != State.DEAD
"""

    private val combatComponent = """extends Node
class_name CombatComponent

signal health_changed(current: int, maximum: int)
signal defeated

@export var max_health: int = 100
var current_health: int

func _ready() -> void:
    max_health = maxi(1, max_health)
    current_health = max_health
    health_changed.emit(current_health, max_health)

func apply_damage(amount: int) -> void:
    if current_health <= 0 or amount <= 0:
        return
    current_health = maxi(0, current_health - amount)
    health_changed.emit(current_health, max_health)
    if current_health == 0:
        defeated.emit()

func restore_health(amount: int) -> void:
    if amount <= 0 or current_health <= 0:
        return
    current_health = mini(max_health, current_health + amount)
    health_changed.emit(current_health, max_health)
"""
}