package com.nexora.superapp

import android.content.ContentResolver
import android.graphics.BitmapFactory
import android.net.Uri
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Read-only asset metadata inspector. It never imports, modifies, or executes an asset. */
class AssetInspector(private val resolver: ContentResolver) {
    companion object {
        const val MAX_TEXT_ASSET_BYTES = 2 * 1024 * 1024
        const val MAX_ASSET_BYTES = 32L * 1024L * 1024L
        val SUPPORTED_EXTENSIONS = setOf("png", "jpg", "jpeg", "webp", "gltf", "glb", "obj", "mtl")
    }

    fun inspect(uri: Uri, name: String, declaredSize: Long?): JSONObject {
        val ext = name.substringAfterLast('.', "").lowercase()
        val result = JSONObject()
            .put("file", name.take(120))
            .put("extension", ext)
            .put("readOnly", true)
        if (ext !in SUPPORTED_EXTENSIONS) return result.put("supported", false).put("status", "unsupported_format")
        if (declaredSize != null && declaredSize > MAX_ASSET_BYTES) {
            return result.put("supported", true).put("status", "skipped_size_limit").put("maxBytes", MAX_ASSET_BYTES)
        }

        return runCatching {
            when (ext) {
                "png", "jpg", "jpeg", "webp" -> inspectImage(uri, result)
                "gltf" -> inspectGltf(uri, result)
                "glb" -> inspectGlb(uri, result)
                "obj" -> inspectObj(uri, result)
                "mtl" -> inspectMtl(uri, result)
                else -> result.put("supported", false).put("status", "unsupported_format")
            }
        }.getOrElse {
            result.put("supported", true).put("status", "inspection_failed")
                .put("reason", it.javaClass.simpleName)
        }
    }

    private fun inspectImage(uri: Uri, result: JSONObject): JSONObject {
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        val stream = resolver.openInputStream(uri) ?: throw IllegalStateException("asset_unreadable")
        stream.use { BitmapFactory.decodeStream(it, null, options) }
        val valid = options.outWidth > 0 && options.outHeight > 0
        return result.put("supported", true)
            .put("status", if (valid) "metadata_valid" else "invalid_image_header")
            .put("width", options.outWidth)
            .put("height", options.outHeight)
            .put("mimeType", options.outMimeType ?: "unknown")
    }

    private fun inspectGltf(uri: Uri, result: JSONObject): JSONObject {
        val bytes = readLimited(uri, MAX_TEXT_ASSET_BYTES)
        val json = JSONObject(bytes.toString(Charsets.UTF_8))
        val meshes = json.optJSONArray("meshes")?.length() ?: 0
        val materials = json.optJSONArray("materials")?.length() ?: 0
        val animations = json.optJSONArray("animations")?.length() ?: 0
        val skins = json.optJSONArray("skins")?.length() ?: 0
        return result.put("supported", true).put("status", "metadata_valid")
            .put("assetType", "gltf_scene").put("meshes", meshes)
            .put("materials", materials).put("animations", animations).put("skins", skins)
    }

    private fun inspectGlb(uri: Uri, result: JSONObject): JSONObject {
        val header = ByteArray(12)
        resolver.openInputStream(uri)?.use { input ->
            var offset = 0
            while (offset < header.size) {
                val count = input.read(header, offset, header.size - offset)
                if (count < 0) break
                offset += count
            }
            if (offset != header.size) throw IllegalArgumentException("glb_header_too_short")
        } ?: throw IllegalStateException("asset_unreadable")
        val buffer = ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN)
        val magic = buffer.int
        val version = buffer.int
        val length = buffer.int
        val valid = magic == 0x46546C67 && version == 2 && length >= 12
        return result.put("supported", true)
            .put("status", if (valid) "metadata_valid" else "invalid_glb_header")
            .put("assetType", "glb_binary_scene").put("glbVersion", version)
            .put("declaredLength", length)
    }

    private fun inspectObj(uri: Uri, result: JSONObject): JSONObject {
        val text = readLimited(uri, MAX_TEXT_ASSET_BYTES).toString(Charsets.UTF_8)
        val vertices = text.lineSequence().count { it.startsWith("v ") }
        val faces = text.lineSequence().count { it.startsWith("f ") }
        val materialRefs = text.lineSequence().count { it.startsWith("usemtl ") }
        return result.put("supported", true).put("status", if (vertices > 0) "metadata_valid" else "missing_vertices")
            .put("assetType", "wavefront_obj").put("vertices", vertices)
            .put("faces", faces).put("materialReferences", materialRefs)
    }

    private fun inspectMtl(uri: Uri, result: JSONObject): JSONObject {
        val text = readLimited(uri, MAX_TEXT_ASSET_BYTES).toString(Charsets.UTF_8)
        val materials = text.lineSequence().count { it.startsWith("newmtl ") }
        val textures = text.lineSequence().count { it.startsWith("map_Kd ") }
        return result.put("supported", true).put("status", if (materials > 0) "metadata_valid" else "no_materials_found")
            .put("assetType", "wavefront_materials").put("materials", materials)
            .put("diffuseTextureReferences", textures)
    }

    private fun readLimited(uri: Uri, limit: Int): ByteArray {
        val output = java.io.ByteArrayOutputStream()
        resolver.openInputStream(uri)?.use { input ->
            val buffer = ByteArray(8192)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                require(output.size() + count <= limit) { "asset_text_limit_exceeded" }
                output.write(buffer, 0, count)
            }
        } ?: throw IllegalStateException("asset_unreadable")
        return output.toByteArray()
    }
}