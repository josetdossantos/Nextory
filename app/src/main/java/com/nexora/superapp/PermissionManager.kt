package com.nexora.superapp

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.Log
import android.widget.Toast
import java.io.File
import java.time.Instant

/**
 * Ponto central de política para operações nativas.
 *
 * O padrão é negar: somente pares módulo/ação explicitamente listados podem
 * executar. A auditoria registra decisões e resultados, mas não substitui
 * a verificação da política.
 */
class PermissionManager(private val activity: Activity) {
    private val allowedOperations = mapOf(
        "device" to setOf("read_basic_status"),
        "apps" to setOf("list_launcher_apps"),
        "files" to setOf("open_document_picker"),
        "settings" to setOf("open_app_settings"),
        "audit" to setOf("read_summary"),
        "platform" to setOf("run_self_test"),
        "link_manager" to setOf("copy_link", "share_link"),
        "deep_link" to setOf("open_route"),
        "drm" to setOf("read_diagnostics")
    )

    fun openDocumentPicker() {
        track("files", "open_document_picker") {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
            runCatching {
                activity.startActivityForResult(intent, REQUEST_OPEN_DOCUMENT)
            }.onFailure { error ->
                audit("files", "picker_launch_failed_${error.javaClass.simpleName}")
                Toast.makeText(activity, "Não foi possível abrir o seletor de arquivos.", Toast.LENGTH_LONG).show()
            }
        }
    }

    fun openAppSettings() {
        track("settings", "open_app_settings") {
            activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:${activity.packageName}")
            })
        }
    }

    /**
     * Executa uma operação somente se módulo e ação estiverem na política.
     * Qualquer operação não cadastrada é bloqueada por padrão.
     */
    fun <T> track(module: String, action: String, operation: () -> T): T {
        if (allowedOperations[module]?.contains(action) != true) {
            audit(module, "blocked_by_policy_${action}")
            throw SecurityException("Operation is not allowed by NEXORA Permission Manager")
        }

        audit(module, "${action}_started")
        return try {
            val result = operation()
            audit(module, "${action}_completed")
            result
        } catch (error: Exception) {
            audit(module, "${action}_failed_${error.javaClass.simpleName}")
            throw error
        }
    }

    /** Valida a rota recebida por deep link usando a política central. */
    fun resolveDeepLinkRoute(route: String?): String? {
        val allowedRoutes = setOf("home", "game", "emulator", "research", "academy", "links")
        val normalized = route?.lowercase()
        if (normalized == null || normalized !in allowedRoutes) {
            audit("deep_link", "blocked_invalid_route")
            return null
        }
        return track("deep_link", "open_route") { normalized }
    }

    @Synchronized fun audit(module: String, action: String) {
        val safeModule = module.replace(Regex("[^A-Za-z0-9_-]"), "_").take(40)
        val safeAction = action.replace(Regex("[^A-Za-z0-9_-]"), "_").take(100)
        val line = "${Instant.now()} $safeModule $safeAction\n"
        runCatching { File(activity.filesDir, "nexora-audit.log").appendText(line) }
        Log.i("NexoraPermission", "$safeModule:$safeAction")
    }

    fun auditSummary(): String = track("audit", "read_summary") {
        val file = File(activity.filesDir, "nexora-audit.log")
        if (file.exists()) {
            runCatching { file.readLines().takeLast(20).joinToString("\n") }
                .getOrDefault("Não foi possível ler o resumo da auditoria.")
        } else "Nenhum registro ainda."
    }

    companion object { const val REQUEST_OPEN_DOCUMENT = 4102 }
}
