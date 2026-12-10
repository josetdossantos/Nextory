package com.nexora.superapp

import android.content.ContentResolver
import android.net.Uri
import org.json.JSONObject
import java.security.DigestInputStream
import java.security.MessageDigest
import java.util.zip.ZipInputStream

/**
 * Inspects an APK selected by the user. This verifies streamed SHA-256 and ZIP entry CRCs,
 * but deliberately does not claim APK signing-certificate verification.
 */
class ArtifactVerifier(private val resolver: ContentResolver) {
    companion object {
        const val MAX_APK_BYTES = 1536L * 1024L * 1024L
        const val MAX_UNCOMPRESSED_BYTES = 2048L * 1024L * 1024L
    }

    fun verifyApk(uri: Uri): JSONObject {
        val digest = MessageDigest.getInstance("SHA-256")
        var size = 0L
        resolver.openInputStream(uri)?.use { raw ->
            DigestInputStream(raw, digest).use { input ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    size += count
                    require(size <= MAX_APK_BYTES) { "APK excede o limite de inspeção de 1,5 GiB." }
                }
            }
        } ?: throw IllegalStateException("Não foi possível abrir o APK selecionado.")

        val entries = linkedSetOf<String>()
        var uncompressed = 0L
        resolver.openInputStream(uri)?.use { raw ->
            ZipInputStream(raw).use { zip ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val entry = zip.nextEntry ?: break
                    entries.add(entry.name)
                    while (true) {
                        val count = zip.read(buffer)
                        if (count < 0) break
                        uncompressed += count
                        require(uncompressed <= MAX_UNCOMPRESSED_BYTES) { "Conteúdo descompactado excede o limite de inspeção." }
                    }
                    zip.closeEntry()
                }
            }
        } ?: throw IllegalStateException("Não foi possível reabrir o APK selecionado.")

        val hasManifest = "AndroidManifest.xml" in entries
        val hasDex = entries.any { it.matches(Regex("classes(\\d*)\\.dex")) }
        val archiveValid = hasManifest && hasDex && entries.isNotEmpty()
        return JSONObject()
            .put("schema", "nexora.artifact-verification.v1")
            .put("artifactType", "android-apk")
            .put("sizeBytes", size)
            .put("sha256", digest.digest().joinToString("") { "%02x".format(it) })
            .put("zipEntryCount", entries.size)
            .put("uncompressedBytesInspected", uncompressed)
            .put("hasAndroidManifest", hasManifest)
            .put("hasDexPayload", hasDex)
            .put("archiveStructureValid", archiveValid)
            .put("signatureVerification", "not_verified_on_device")
            .put("result", if (archiveValid) "archive_valid_signature_pending_ci" else "invalid_or_incomplete_apk")
            .put("note", "A assinatura deve ser validada no executor confiável com apksigner; esta inspeção não substitui essa validação.")
    }
}
