package com.nexora.superapp

import android.media.MediaDrm
import android.os.Build
import org.json.JSONObject
import java.util.UUID

/**
 * Coleta somente propriedades públicas de diagnóstico do plugin DRM.
 *
 * Não abre sessões, não solicita provisionamento, não obtém nem restaura
 * chaves, não solicita licenças e não altera/resetta o armazenamento DRM.
 */
internal object DrmDiagnostics {
    private val widevineUuid: UUID =
        UUID.fromString("edef8ba9-79d6-4ace-a3c8-27dcd51d21ed")

    fun snapshot(): JSONObject {
        val result = JSONObject()
            .put("readOnly", true)
            .put("timestamp", System.currentTimeMillis())
            .put("androidApi", Build.VERSION.SDK_INT)
            .put("widevineUuid", widevineUuid.toString())
            .put("licenseRequestsPerformed", false)
            .put("sessionsOpened", false)
            .put("keysReadOrChanged", false)
            .put("drmResetPerformed", false)

        val supported = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                MediaDrm.getSupportedCryptoSchemes().any { it == widevineUuid }
            } else {
                MediaDrm.isCryptoSchemeSupported(widevineUuid)
            }
        }.getOrDefault(false)

        result.put("widevineSupported", supported)
        if (!supported) {
            result.put("status", "widevine_not_reported_by_device")
            return result
        }

        var drm: MediaDrm? = null
        try {
            val mediaDrm = MediaDrm(widevineUuid)
            drm = mediaDrm
            result.put("status", "properties_read")
            listOf("vendor", "version", "description", "securityLevel").forEach { property ->
                val value = runCatching { mediaDrm.getPropertyString(property) }.getOrNull()
                result.put(property, value ?: JSONObject.NULL)
            }
        } catch (error: Exception) {
            result.put("status", "plugin_unavailable")
            result.put("errorType", error.javaClass.simpleName.take(80))
        } finally {
            runCatching { drm?.release() }
        }
        return result
    }
}
