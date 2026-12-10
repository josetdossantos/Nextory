package com.nexora.superapp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * Local, deterministic agent-workflow planner. It coordinates roles and dependencies but does
 * not claim to run LLM agents; execution requires an explicitly configured trusted worker service.
 */
class AgentTaskManager(context: Context) {
    private val preferences = context.getSharedPreferences("nexora_agent_workflows_v1", Context.MODE_PRIVATE)

    fun createPlan(projectId: String): JSONObject {
        require(projectId in setOf("nexora", "ninja-shobu-godot")) { "Projeto não permitido." }
        val workflowId = UUID.randomUUID().toString()
        val tasks = JSONArray()
        val definitions = listOf(
            Triple("code_analyst", "Code Analyst", "Inspecionar estrutura, dependências e diagnósticos estáticos", "read_project"),
            Triple("game_builder", "Godot Builder", "Preparar scripts e cenas a partir de modelos aprovados", "generate_files"),
            Triple("asset_inspector", "Asset Inspector", "Validar formatos e metadados dos recursos", "read_assets"),
            Triple("test_engineer", "Test Engineer", "Definir e executar testes automatizados no runner confiável", "run_tests"),
            Triple("performance_engineer", "Performance Engineer", "Avaliar FPS, memória e qualidade gráfica", "profile_runtime"),
            Triple("release_manager", "Release Manager", "Verificar artefatos, integridade e evidências antes da entrega", "verify_artifact")
        )
        definitions.forEachIndexed { index, item ->
            tasks.put(JSONObject()
                .put("taskId", UUID.randomUUID().toString())
                .put("agentId", item.first)
                .put("agentName", item.second)
                .put("objective", item.third)
                .put("permissionScope", item.fourth)
                .put("dependsOn", if (index == 0) JSONArray() else JSONArray().put(index - 1))
                .put("status", "awaiting_worker")
                .put("requiresApproval", item.fourth in setOf("generate_files", "run_tests", "profile_runtime", "verify_artifact")))
        }
        val plan = JSONObject()
            .put("schema", "nexora.agent-workflow.v1")
            .put("workflowId", workflowId)
            .put("projectId", projectId)
            .put("executionMode", "local_plan_only")
            .put("llmAgentsConnected", false)
            .put("status", "planned_not_executed")
            .put("tasks", tasks)
            .put("notice", "Plano de tarefas criado localmente. Nenhum agente de IA remoto foi executado.")
        preferences.edit().putString("latest_plan", plan.toString()).apply()
        return plan
    }

    fun latestPlan(): JSONObject? = preferences.getString("latest_plan", null)?.let {
        runCatching { JSONObject(it) }.getOrNull()
    }
}