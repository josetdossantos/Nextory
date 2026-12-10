package com.nexora.superapp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Local registry stores project metadata and analysis fingerprints only.
 * It does not copy source files or retain access to user-selected documents.
 */
class ProjectRegistry(context: Context) {
    private val preferences = context.getSharedPreferences("nexora_project_registry_v1", Context.MODE_PRIVATE)

    @Synchronized
    fun register(projectId: String, displayName: String, analysis: JSONObject): JSONObject {
        require(projectId in setOf("nexora", "ninja-shobu-godot")) { "Projeto não permitido." }
        val record = JSONObject()
            .put("projectId", projectId)
            .put("displayName", displayName.take(100))
            .put("analysisSchema", analysis.optString("schema"))
            .put("fingerprintSha256", analysis.optString("fingerprintSha256"))
            .put("filesAnalyzed", analysis.optInt("filesAnalyzed"))
            .put("registeredAt", java.time.Instant.now().toString())
        val current = list().filterNot { it.optString("projectId") == projectId }
        current.add(record)
        val array = JSONArray()
        current.forEach(array::put)
        check(preferences.edit().putString(KEY, array.toString()).commit()) { "Não foi possível salvar o registro do projeto." }
        return record
    }

    @Synchronized
    fun list(): MutableList<JSONObject> {
        val raw = preferences.getString(KEY, "[]") ?: "[]"
        val array = runCatching { JSONArray(raw) }.getOrDefault(JSONArray())
        return MutableList(array.length()) { index -> array.optJSONObject(index) ?: JSONObject() }
    }

    companion object { private const val KEY = "registered_projects" }
}
