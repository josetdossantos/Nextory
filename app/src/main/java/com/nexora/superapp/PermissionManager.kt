package com.nexora.superapp

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.Log
import android.widget.Toast
import java.io.File
import java.time.Instant

/** Ponto central obrigatório para operações nativas sensíveis e auditoria local. */
class PermissionManager(private val activity: Activity) {
    fun openDocumentPicker() {
        audit("files", "picker_requested_after_user_action")
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        runCatching { activity.startActivityForResult(intent, REQUEST_OPEN_DOCUMENT) }
            .onFailure { error ->
                audit("files", "picker_launch_failed_${error.javaClass.simpleName}")
                Toast.makeText(activity, "Não foi possível abrir o seletor de arquivos.", Toast.LENGTH_LONG).show()
            }
    }

    fun openProjectFilesPicker() {
        audit("project_analysis", "picker_requested_after_user_action")
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("text/*", "application/json", "application/octet-stream"))
        }
        runCatching { activity.startActivityForResult(intent, REQUEST_PROJECT_ANALYSIS) }
            .onFailure { error ->
                audit("project_analysis", "picker_launch_failed_${error.javaClass.simpleName}")
                Toast.makeText(activity, "Não foi possível abrir o seletor de arquivos.", Toast.LENGTH_LONG).show()
            }
    }

    fun openGeneratedFilePicker(fileName: String) {
        audit("game_generator", "save_picker_requested_after_user_action")
        val safeName = fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(80)
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "text/plain"
            putExtra(Intent.EXTRA_TITLE, safeName)
        }
        runCatching { activity.startActivityForResult(intent, REQUEST_GENERATED_FILE) }
            .onFailure { error ->
                audit("game_generator", "save_picker_failed_${error.javaClass.simpleName}")
                Toast.makeText(activity, "Não foi possível abrir o salvamento do arquivo.", Toast.LENGTH_LONG).show()
            }
    }

    fun openApkPicker() {
        audit("artifacts", "apk_picker_requested_after_user_action")
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/vnd.android.package-archive"
        }
        runCatching { activity.startActivityForResult(intent, REQUEST_APK_VERIFY) }
            .onFailure { error ->
                audit("artifacts", "apk_picker_failed_${error.javaClass.simpleName}")
                Toast.makeText(activity, "Não foi possível selecionar o APK.", Toast.LENGTH_LONG).show()
            }
    }

    fun openAppSettings() {
        audit("settings", "app_settings_opened")
        activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${activity.packageName}")
        })
    }

    /** Registra início, sucesso ou falha sem armazenar dados pessoais nem mensagens de exceção. */
    fun <T> track(module: String, action: String, operation: () -> T): T {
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

    @Synchronized fun audit(module: String, action: String) {
        val safeModule = module.replace(Regex("[^A-Za-z0-9_-]"), "_").take(40)
        val safeAction = action.replace(Regex("[^A-Za-z0-9_-]"), "_").take(100)
        val line = "${Instant.now()} $safeModule $safeAction\n"
        runCatching { File(activity.filesDir, "nexora-audit.log").appendText(line) }
        Log.i("NexoraPermission", "$safeModule:$safeAction")
    }

    fun auditSummary(): String {
        audit("audit", "summary_viewed")
        val file = File(activity.filesDir, "nexora-audit.log")
        return if (file.exists()) {
            runCatching { file.readLines().takeLast(20).joinToString("\n") }
                .getOrDefault("Não foi possível ler o resumo da auditoria.")
        } else "Nenhum registro ainda."
    }

    companion object {
        const val REQUEST_OPEN_DOCUMENT = 4102
        const val REQUEST_PROJECT_ANALYSIS = 4103
        const val REQUEST_APK_VERIFY = 4104
        const val REQUEST_GENERATED_FILE = 4105
    }
}