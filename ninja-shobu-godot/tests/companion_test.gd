extends SceneTree

func _initialize() -> void:
	var script := load("res://scripts/companion/deterministic_companion.gd")
	assert(script != null, "Companheiro determinístico ausente")
	var companion = script.new()
	var snapshot := {
		"schema_version": 1,
		"level": 7,
		"experience": 42,
		"attribute_points": 3,
		"attributes": {
			"strength": 5,
			"dexterity": 4,
			"intelligence": 3,
			"vitality": 6
		}
	}
	var original := snapshot.duplicate(true)

	var progress: Dictionary = companion.respond("Qual meu nível?", snapshot)
	assert(progress["topic"] == "progress", "Consulta de progresso não reconhecida")
	assert(str(progress["text"]).contains("nível 7"), "Nível real não foi informado")

	var attributes: Dictionary = companion.respond("Mostre meus atributos", snapshot)
	assert(attributes["topic"] == "attributes", "Consulta de atributos não reconhecida")
	assert(str(attributes["text"]).contains("Força 5"), "Atributos do snapshot não foram usados")

	var journal: Dictionary = companion.respond("Quais são minhas missões?", snapshot)
	assert(journal["topic"] == "journal", "Diário ausente não foi tratado com transparência")
	assert(snapshot == original, "Companheiro alterou o snapshot do jogo")

	print("NINJA_SHOBU_COMPANION_TEST: PASS")
	quit(0)
