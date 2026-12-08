package com.nexora.superapp

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.Log
import java.io.File
import java.time.Instant

/** Ponto central obrigatório para operações nativas sensíveis. */
class PermissionManager(private val activity: Activity) {
    fun openDocumentPicker() {
        audit("files", "picker_requested_after_user_action")
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        activity.startActivityForResult(intent, REQUEST_OPEN_DOCUMENT)
    }

    fun openAppSettings() {
        audit("settings", "app_settings_opened")
        activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${activity.packageName}")
        })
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
        return if (file.exists()) file.readLines().takeLast(20).joinToString("\n") else "Nenhum registro ainda."
    }

    companion object { const val REQUEST_OPEN_DOCUMENT = 4102 }
}
