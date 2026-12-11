extends RefCounted
class_name NinjaDeterministicCompanion

## Responses are authored and derived only from a read-only GameSession snapshot.
## This class never changes gameplay state, inventory, saves, rewards or progression.

func respond(query: String, snapshot: Dictionary) -> Dictionary:
	var normalized := query.strip_edges().to_lower()
	var level := maxi(1, int(snapshot.get("level", 1)))
	var experience := maxi(0, int(snapshot.get("experience", 0)))
	var attributes: Dictionary = snapshot.get("attributes", {}) if snapshot.get("attributes", {}) is Dictionary else {}

	if normalized.is_empty() or normalized.contains("olá") or normalized.contains("ola") or normalized.contains("oi"):
		return _answer("Saudações, shinobi. Posso explicar seu progresso, seus atributos e as regras conhecidas desta jornada.", "greeting")

	if normalized.contains("nível") or normalized.contains("nivel") or normalized.contains("progresso") or normalized.contains("status"):
		return _answer("Seu personagem está no nível %d e possui %d de experiência acumulada. Estes dados vieram do estado atual da sessão." % [level, experience], "progress")

	if normalized.contains("atributo") or normalized.contains("força") or normalized.contains("forca") or normalized.contains("destreza") or normalized.contains("inteligência") or normalized.contains("inteligencia") or normalized.contains("vitalidade"):
		var summary := "Força %d, Destreza %d, Inteligência %d e Vitalidade %d." % [
			int(attributes.get("strength", 1)),
			int(attributes.get("dexterity", 1)),
			int(attributes.get("intelligence", 1)),
			int(attributes.get("vitality", 1))
		]
		return _answer("Atributos registrados: %s Ainda não há dados suficientes nesta sessão para recomendar uma distribuição ideal." % summary, "attributes")

	if normalized.contains("missão") or normalized.contains("missao") or normalized.contains("diário") or normalized.contains("diario") or normalized.contains("jornada"):
		return _answer("O diário de campanha ainda não está conectado a esta versão. Não vou inventar missões ou descobertas; quando o registro de eventos estiver disponível, poderei resumir apenas o que foi realmente concluído.", "journal")

	if normalized.contains("combate") or normalized.contains("chefe") or normalized.contains("boss") or normalized.contains("esquiva"):
		return _answer("Conselho de treino: observe a preparação do inimigo, preserve espaço para esquivar e use o bloqueio quando não houver uma abertura segura. Ainda não recebo eventos detalhados do combate para avaliar seu desempenho real.", "combat")

	if normalized.contains("arma") or normalized.contains("equipamento") or normalized.contains("armadura") or normalized.contains("habilidade"):
		return _answer("Posso explicar as regras gerais de evolução, mas o equipamento atualmente selecionado ainda não faz parte do meu contexto de leitura. Nenhuma alteração será feita por este companheiro.", "equipment")

	return _answer("Ainda não tenho uma resposta confirmada para isso. Posso consultar apenas o progresso e os atributos disponíveis nesta sessão; não acesso a internet nem modelos generativos.", "unknown")

func _answer(message: String, topic: String) -> Dictionary:
	return {"text": message, "topic": topic, "source": "deterministic_companion"}
