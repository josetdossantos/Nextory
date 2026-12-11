package com.nexora.superapp

import android.content.ContentResolver
import android.net.Uri
import android.provider.OpenableColumns
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

/**
 * Read-only project intake. It never executes source files and never writes to the selected URI.
 * Limits protect the Android process from accidentally selected huge or excessive files.
 */
class ProjectAnalyzer(private val resolver: ContentResolver) {
    companion object {
        const val MAX_FILES = 100
        const val MAX_FILE_BYTES = 256 * 1024
        const val MAX_TOTAL_BYTES = 5 * 1024 * 1024
        private val TEXT_EXTENSIONS = setOf(
            "gd", "tscn", "tres", "godot", "cfg", "json", "md", "txt",
            "gdshader", "shader", "cs", "kt", "java", "xml", "gradle", "properties"
        )
    }

    private val codeIntelligence = CodeIntelligence()
    private val assetInspector = AssetInspector(resolver)

    fun analyze(uris: List<Uri>): JSONObject {
        val sourceFiles = mutableListOf<CodeIntelligence.SourceFile>()
        val assetFindings = JSONArray()
        var assetsInspected = 0
        val findings = JSONArray()
        val extensions = linkedMapOf<String, Int>()
        var totalBytes = 0L
        var readable = 0
        var skipped = 0
        var godotProject = false
        var mainScene = false
        var gdScripts = 0
        var scenes = 0
        val digest = MessageDigest.getInstance("SHA-256")

        uris.take(MAX_FILES).forEach { uri ->
            val metadata = queryMetadata(uri)
            val name = metadata.first
            val declaredSize = metadata.second
            val extension = name.substringAfterLast('.', "").lowercase()
            extensions[extension] = (extensions[extension] ?: 0) + 1

            if (extension in AssetInspector.SUPPORTED_EXTENSIONS) {
                assetFindings.put(assetInspector.inspect(uri, safeName(name), declaredSize))
                assetsInspected++
                return@forEach
            }

            if (extension !in TEXT_EXTENSIONS || (declaredSize != null && declaredSize > MAX_FILE_BYTES)) {
                skipped++
                findings.put(JSONObject()
                    .put("file", safeName(name))
                    .put("status", "skipped")
                    .put("reason", if (extension !in TEXT_EXTENSIONS) "unsupported_or_binary_file" else "file_exceeds_limit"))
                return@forEach
            }

            val remaining = MAX_TOTAL_BYTES - totalBytes.toInt()
            if (remaining <= 0) {
                skipped++
                return@forEach
            }
            val bytes = runCatching {
                resolver.openInputStream(uri)?.use { input ->
                    val output = java.io.ByteArrayOutputStream()
                    val buffer = ByteArray(8192)
                    var count: Int
                    var read = 0
                    while (input.read(buffer).also { count = it } >= 0) {
                        read += count
                        if (read > minOf(MAX_FILE_BYTES, remaining)) throw IllegalArgumentException("file_limit")
                        output.write(buffer, 0, count)
                    }
                    output.toByteArray()
                }
            }.getOrNull()

            if (bytes == null) {
                skipped++
                findings.put(JSONObject().put("file", safeName(name)).put("status", "unreadable"))
                return@forEach
            }

            totalBytes += bytes.size
            digest.update(name.toByteArray(Charsets.UTF_8))
            digest.update(bytes)
            val text = runCatching { bytes.toString(Charsets.UTF_8) }.getOrDefault("")
            readable++
            if (extension in setOf("gd", "kt", "java", "js", "ts", "cs")) {
                sourceFiles.add(CodeIntelligence.SourceFile(safeName(name), text))
            }
            if (name == "project.godot") {
                godotProject = true
                if (text.contains("run/main_scene")) mainScene = true
            }
            if (extension == "gd") gdScripts++
            if (extension == "tscn") scenes++
            findings.put(JSONObject()
                .put("file", safeName(name))
                .put("status", "read_only_analyzed")
                .put("bytes", bytes.size)
                .put("extension", extension))
        }

        if (uris.size > MAX_FILES) skipped += uris.size - MAX_FILES
        val recommendations = JSONArray()
        if (!godotProject) recommendations.put("Selecione project.godot para confirmar a raiz do projeto Godot.")
        if (godotProject && scenes == 0) recommendations.put("Nenhuma cena .tscn foi encontrada entre os arquivos selecionados.")
        if (gdScripts == 0) recommendations.put("Nenhum script GDScript foi encontrado entre os arquivos selecionados.")
        if (readable == 0) recommendations.put("Nenhum arquivo de texto compatível pôde ser analisado.")
        recommendations.put("A análise é somente leitura; nenhum script foi executado e nenhum arquivo foi alterado.")

        return JSONObject()
            .put("schema", "nexora.project-analysis.v1")
            .put("mode", "read_only")
            .put("filesSelected", uris.size)
            .put("filesAnalyzed", readable)
            .put("filesSkipped", skipped)
            .put("bytesAnalyzed", totalBytes)
            .put("extensions", JSONObject(extensions as Map<*, *>))
            .put("godotProjectDetected", godotProject)
            .put("godotScripts", gdScripts)
            .put("godotScenes", scenes)
            .put("assetsInspected", assetsInspected)
            .put("assetFindings", assetFindings)
            .put("hasMainSceneReference", mainScene)
            .put("fingerprintSha256", digest.digest().joinToString("") { "%02x".format(it) })
            .put("findings", findings)
            .put("codeIntelligence", codeIntelligence.analyze(sourceFiles))
            .put("recommendations", recommendations)
    }

    private fun queryMetadata(uri: Uri): Pair<String, Long?> {
        var name = uri.lastPathSegment ?: "arquivo"
        var size: Long? = null
        runCatching {
            resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)
                ?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
                        if (nameIndex >= 0) name = cursor.getString(nameIndex) ?: name
                        if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) size = cursor.getLong(sizeIndex)
                    }
                }
        }
        return name to size
    }

    private fun safeName(name: String): String =
        name.replace(Regex("[^A-Za-z0-9._ -]"), "_").take(120)
}
