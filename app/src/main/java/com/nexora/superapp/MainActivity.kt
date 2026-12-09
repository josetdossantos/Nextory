package com.nexora.superapp

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.ClipData
import android.content.ClipboardManager
import android.net.Uri
import android.os.Bundle
import android.os.Build
import java.io.File
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var permissionManager: PermissionManager
    private lateinit var deviceModule: DeviceModule
    private lateinit var appModule: AppModule
    private var pendingDeepLinkRoute: String? = null
    private var mainPageReady = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        permissionManager = PermissionManager(this)
        pendingDeepLinkRoute = resolveNexoraRoute(intent?.data)
        deviceModule = DeviceModule(this, permissionManager)
        appModule = AppModule(this, permissionManager)
        web = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(7, 16, 31))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = false
            settings.allowFileAccessFromFileURLs = false
            settings.allowUniversalAccessFromFileURLs = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    if (url == "file:///android_asset/index.html") { mainPageReady = true; injectNativePanel(); dispatchPendingDeepLink() }
                }
                override fun shouldOverrideUrlLoading(view: WebView, request: android.webkit.WebResourceRequest): Boolean {
                    val uri = request.url
                    return when {
                        uri.scheme == "file" && uri.toString().startsWith("file:///android_asset/") -> false
                        uri.scheme == "https" -> {
                            runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                            true
                        }
                        else -> true
                    }
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(AndroidBridge(), "NativeApp")
            loadUrl("file:///android_asset/index.html")
        }
        setContentView(web)
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        setIntent(intent)
        pendingDeepLinkRoute = resolveNexoraRoute(intent?.data)
        dispatchPendingDeepLink()
    }

    private fun resolveNexoraRoute(uri: Uri?): String? {
        if (uri == null || uri.scheme != "nexora" || uri.host != "open") return null
        val route = (uri.pathSegments.firstOrNull() ?: uri.getQueryParameter("screen") ?: "home")
            .lowercase()
        return permissionManager.resolveDeepLinkRoute(route)
    }

    private fun dispatchPendingDeepLink() {
        val route = pendingDeepLinkRoute ?: return
        if (!::web.isInitialized || !mainPageReady) return
        pendingDeepLinkRoute = null
        val safeRoute = JSONObject.quote(route)
        web.post {
            web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('nexora:deep-link',{detail:{route:$safeRoute}}));",
                null
            )
        }
    }

    private fun injectNativePanel() {
        web.evaluateJavascript("""
          (function(){
            if(document.getElementById('nexoraNativePanel')) return;
            const panel=document.createElement('section');
            panel.id='nexoraNativePanel'; panel.className='card';
            panel.style.cssText='margin:14px auto;border-color:#55e5f2;max-width:960px';
            panel.innerHTML='<b style="color:#55e5f2">NEXORA ANDROID</b><p style="margin:6px 0;color:#afc0d4">Recursos nativos protegidos pelo Permission Manager.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="NativeApp.refreshDevice()">Status do aparelho</button><button onclick="readNexoraDrm()">Diagnóstico DRM (somente leitura)</button><button onclick="NativeApp.listApps()">Ver apps</button><button onclick="NativeApp.openFiles()">Escolher arquivos</button><button onclick="NativeApp.showAudit()">Auditoria</button></div><p id="nativeStatus" class="status" aria-live="polite">Nenhum dado do aparelho foi lido ainda.</p><p id="nativeApps" class="status"></p>';
            window.readNexoraDrm=function(){try{const d=JSON.parse(NativeApp.readDrmDiagnostics());const e=document.getElementById('nativeStatus');if(e)e.textContent='Diagnóstico DRM somente leitura:\\n'+JSON.stringify(d,null,2)}catch(e){const s=document.getElementById('nativeStatus');if(s)s.textContent='Não foi possível consultar DRM: '+String(e).slice(0,180)}};
            const anchor=document.querySelector('header'); if(anchor) anchor.insertAdjacentElement('afterend',panel);
          })();
        """.trimIndent(), null)
    }

    inner class AndroidBridge {
        @JavascriptInterface fun readDrmDiagnostics(): String =
            permissionManager.track("drm", "read_diagnostics") {
                DrmDiagnostics.snapshot().toString()
            }

        @JavascriptInterface fun refreshDevice() {
            val result = runCatching { deviceModule.snapshot() }
                .getOrElse { JSONObject().put("error", true).toString() }
            runOnUiThread {
                web.evaluateJavascript("""(function(){const d=$result;const e=document.getElementById('nativeStatus');if(!e)return;e.textContent=d.error?'Falha ao consultar o aparelho. Consulte a auditoria.':d.manufacturer+' '+d.model+' • Android '+d.android+' • Bateria: '+(d.batteryPercent===null?'indisponível':d.batteryPercent+'%')+' • Espaço privado livre: '+d.appStorageFreeMb+' MB';})();""", null)
            }
        }
        @JavascriptInterface fun runPlatformSelfTest(): String =
            permissionManager.track("platform", "run_self_test") {
                val checks = JSONObject()
                checks.put("androidApi", Build.VERSION.SDK_INT)
                checks.put("manufacturer", Build.MANUFACTURER)
                checks.put("model", Build.MODEL)
                checks.put("packageName", packageName)
                val appVersion = runCatching {
                    packageManager.getPackageInfo(packageName, 0).versionName ?: "unknown"
                }.getOrDefault("unknown")
                checks.put("appVersion", appVersion)
                val storageWritable = runCatching {
                    val probe = File.createTempFile("nexora-selftest-", ".tmp", filesDir)
                    probe.writeText("nexora-self-test")
                    val valid = probe.readText() == "nexora-self-test"
                    probe.delete()
                    valid
                }.getOrDefault(false)
                checks.put("privateStorageWritable", storageWritable)
                val webViewPackage = runCatching { WebView.getCurrentWebViewPackage()?.versionName ?: "unavailable" }
                    .getOrDefault("unavailable")
                checks.put("webViewVersion", webViewPackage)
                checks.put("webViewAvailable", webViewPackage != "unavailable")
                val passed = listOf(storageWritable, webViewPackage != "unavailable", Build.VERSION.SDK_INT >= 26, appVersion != "unknown").count { it }
                checks.put("passed", passed)
                checks.put("total", 4)
                checks.toString()
            }
        @JavascriptInterface fun copyText(text: String) {
            val safeText = text.take(4096)
            runOnUiThread {
                permissionManager.track("link_manager", "copy_link") {
                    val clipboard = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
                    clipboard.setPrimaryClip(ClipData.newPlainText("NEXORA link", safeText))
                    Toast.makeText(this@MainActivity, "Link copiado.", Toast.LENGTH_SHORT).show()
                }
            }
        }
        @JavascriptInterface fun shareText(title: String, text: String) {
            val safeTitle = title.take(80)
            val safeText = text.take(4096)
            runOnUiThread {
                permissionManager.track("link_manager", "share_link") {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, safeTitle)
                        putExtra(Intent.EXTRA_TEXT, safeText)
                    }
                    startActivity(Intent.createChooser(shareIntent, safeTitle))
                }
            }
        }
        @JavascriptInterface fun openFiles() { runOnUiThread { permissionManager.openDocumentPicker() } }
        @JavascriptInterface fun listApps() {
            val result = runCatching { appModule.launcherApps() }.getOrElse { "[]" }
            runOnUiThread {
                web.evaluateJavascript("""(function(){const a=$result;const e=document.getElementById('nativeApps');if(e)e.textContent='Apps com atalho visível: '+a.length+' — '+a.slice(0,10).map(x=>x.name).join(', ');})();""", null)
            }
        }
        @JavascriptInterface fun showAudit() {
            val report = JSONObject.quote(permissionManager.auditSummary())
            runOnUiThread {
                web.evaluateJavascript("""(function(){const e=document.getElementById('nativeStatus');if(e)e.textContent='Auditoria local (últimos registros): '+$report;})();""", null)
            }
        }
        @JavascriptInterface fun auditGameStorage(action: String) {
            val allowedActions = setOf("save_started", "save_completed", "save_failed", "load_started", "load_completed", "load_empty", "load_failed")
            permissionManager.audit("game_storage", if (action in allowedActions) action else "blocked_invalid_action")
        }
        @JavascriptInterface fun auditGameLab(action: String) {
            val safe = action.replace(Regex("[^A-Za-z0-9_-]"), "_").take(64)
            permissionManager.audit("game_lab", safe)
        }
        @JavascriptInterface fun reportGameIssue(type: String, message: String, source: String) {
            val safeType = type.replace(Regex("[^A-Za-z0-9_-]"), "_").take(48)
            val safeSource = source.replace(Regex("[^A-Za-z0-9_-]"), "_").take(48)
            val safeMessage = message.replace(Regex("[^A-Za-z0-9 _.,:;()/-]"), "_").take(180)
            permissionManager.audit("game_issue", "${safeType}_${safeSource}_${safeMessage}")
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != PermissionManager.REQUEST_OPEN_DOCUMENT) return

        if (resultCode == RESULT_OK) {
            val uris = mutableListOf<Uri>()
            data?.clipData?.let { clip -> for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri) }
                ?: data?.data?.let { uris.add(it) }
            permissionManager.audit("files", "user_selected_${uris.size}_items_read_not_performed")
            Toast.makeText(this, "${uris.size} arquivo(s) selecionado(s). Nenhum conteúdo foi lido ou retido.", Toast.LENGTH_LONG).show()
        } else if (resultCode == RESULT_CANCELED) {
            permissionManager.audit("files", "picker_cancelled_by_user")
        } else {
            permissionManager.audit("files", "picker_finished_with_unexpected_result")
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
