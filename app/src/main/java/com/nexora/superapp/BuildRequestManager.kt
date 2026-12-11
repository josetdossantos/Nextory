package com.nexora.superapp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * Persistent local build queue. A queued request is NOT a remote build.
 * Dispatch remains disabled until a trusted remote orchestrator is configured.
 */
class BuildRequestManager(context: Context) {
    private val preferences = context.getSharedPreferences("nexora_build_queue_v1", Context.MODE_PRIVATE)

    fun create(projectId: String, target: String): JSONObject {
        require(projectId in setOf("nexora", "ninja-shobu-godot")) { "Projeto não permitido." }
        require(target == "android-debug") { "Destino não permitido." }
        val path = if (projectId == "ninja-shobu-godot") "ninja-shobu-godot" else "app"
        val request = JSONObject()
            .put("schema", "nexora.build-request.v1")
            .put("requestId", UUID.randomUUID().toString())
            .put("repository", "josetdossantos/Nextory")
            .put("projectId", projectId)
            .put("projectPath", path)
            .put("target", target)
            .put("executor", if (projectId == "ninja-shobu-godot") "godot-4.5.1-android" else "gradle-android")
            .put("status", "awaiting_remote_executor")
            .put("dispatchStatus", "not_dispatched")
            .put("createdAt", java.time.Instant.now().toString())
            .put("notice", "Solicitação local persistida. Nenhum workflow foi iniciado.")
        val all = list()
        all.add(0, request)
        val array = JSONArray()
        all.take(20).forEach(array::put)
        check(preferences.edit().putString(KEY, array.toString()).commit()) { "Não foi possível salvar a solicitação." }
        return request
    }

    fun list(): MutableList<JSONObject> {
        val array = runCatching { JSONArray(preferences.getString(KEY, "[]")) }.getOrDefault(JSONArray())
        return MutableList(array.length()) { i -> array.optJSONObject(i) ?: JSONObject() }
    }

    companion object { private const val KEY = "build_requests" }
}
