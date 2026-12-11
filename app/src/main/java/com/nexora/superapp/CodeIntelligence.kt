package com.nexora.superapp

import org.json.JSONArray
import org.json.JSONObject

/**
 * Conservative static checks for selected source files. This is a linter, not a compiler:
 * it never executes project code and reports heuristics with explicit rule identifiers.
 */
class CodeIntelligence {
    data class SourceFile(val name: String, val text: String)

    fun analyze(files: List<SourceFile>): JSONObject {
        val diagnostics = JSONArray()
        var errors = 0
        var warnings = 0
        var info = 0
        val classNames = mutableMapOf<String, String>()
        var functions = 0
        var scripts = 0

        files.forEach { file ->
            val ext = file.name.substringAfterLast('.', "").lowercase()
            if (ext == "gd") {
                scripts++
                file.text.lineSequence().forEachIndexed { index, raw ->
                    val line = raw.trim()
                    fun add(rule: String, severity: String, message: String) {
                        diagnostics.put(JSONObject()
                            .put("file", file.name.take(120))
                            .put("line", index + 1)
                            .put("rule", rule)
                            .put("severity", severity)
                            .put("message", message))
                        when (severity) {
                            "error" -> errors++
                            "warning" -> warnings++
                            else -> info++
                        }
                    }
                    if (raw.contains("    ") && raw.contains("\t")) {
                        add("GDSCRIPT_MIXED_INDENT", "warning", "Indentação mistura tabs e espaços; padronize conforme o restante do script.")
                    }
                    if (Regex("\\b(yield|KinematicBody|onready var|export var)\\b").containsMatchIn(line)) {
                        add("GODOT_LEGACY_SYNTAX", "warning", "Possível sintaxe antiga; confira a migração para Godot 4.")
                    }
                    if (line.startsWith("TODO") || line.startsWith("# TODO") || line.startsWith("# FIXME")) {
                        add("UNRESOLVED_TODO", "info", "Existe uma anotação TODO/FIXME pendente.")
                    }
                    if (Regex("^func\\s+[A-Za-z_][A-Za-z0-9_]*\\s*\\(").containsMatchIn(line)) functions++
                    Regex("^class_name\\s+([A-Za-z_][A-Za-z0-9_]*)").find(line)?.groupValues?.get(1)?.let { name ->
                        val previous = classNames.putIfAbsent(name, file.name)
                        if (previous != null) add("DUPLICATE_CLASS_NAME", "error", "class_name '$name' também aparece em $previous.")
                    }
                    if (line.contains("get_node(") && line.contains("\"\"")) {
                        add("EMPTY_NODE_PATH", "warning", "get_node parece receber um caminho vazio.")
                    }
                }
                if (file.text.isNotBlank() && !Regex("(?m)^extends\\s+").containsMatchIn(file.text)) {
                    diagnostics.put(JSONObject().put("file", file.name.take(120)).put("line", 1)
                        .put("rule", "MISSING_EXTENDS").put("severity", "info")
                        .put("message", "Script sem declaração extends; confirme se é intencional."))
                    info++
                }
            } else if (ext in setOf("kt", "java", "js", "ts", "cs")) {
                file.text.lineSequence().forEachIndexed { index, raw ->
                    val line = raw.trim()
                    if (line.startsWith("// TODO") || line.startsWith("// FIXME")) {
                        diagnostics.put(JSONObject().put("file", file.name.take(120)).put("line", index + 1)
                            .put("rule", "UNRESOLVED_TODO").put("severity", "info")
                            .put("message", "Existe uma anotação TODO/FIXME pendente."))
                        info++
                    }
                }
            }
        }

        val score = (100 - errors * 15 - warnings * 5 - info).coerceIn(0, 100)
        return JSONObject()
            .put("engine", "NEXORA Code Intelligence")
            .put("engineVersion", "0.1.0")
            .put("mode", "static_read_only")
            .put("isCompiler", false)
            .put("filesScanned", files.size)
            .put("godotScriptsScanned", scripts)
            .put("functionsDetected", functions)
            .put("errors", errors)
            .put("warnings", warnings)
            .put("info", info)
            .put("heuristicScore", score)
            .put("diagnostics", diagnostics)
            .put("disclaimer", "Diagnóstico heurístico; não substitui o parser/compilador Godot, Kotlin ou JavaScript.")
    }
}