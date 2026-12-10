package com.nexora.superapp

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import android.widget.Toast
import org.json.JSONObject

class MainActivity : Activity() {
    private val appAssetHost = "appassets.androidplatform.net"
    private lateinit var web: WebView
    private lateinit var permissionManager: PermissionManager
    private lateinit var deviceModule: DeviceModule
    private lateinit var appModule: AppModule

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        permissionManager = PermissionManager(this)
        deviceModule = DeviceModule(this, permissionManager)
        appModule = AppModule(this, permissionManager)
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(7, 16, 31))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.allowFileAccessFromFileURLs = false
            settings.allowUniversalAccessFromFileURLs = false
            settings.blockNetworkLoads = true
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: android.webkit.WebResourceRequest
                ): android.webkit.WebResourceResponse? =
                    assetLoader.shouldInterceptRequest(request.url)

                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    if (url == "https://$appAssetHost/assets/index.html") injectNativePanel()
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: android.webkit.WebResourceRequest
                ): Boolean {
                    val uri = request.url
                    val isLocalAsset = uri.scheme == "https" &&
                        uri.host == appAssetHost &&
                        (uri.path?.startsWith("/assets/") == true)
                    if (isLocalAsset) return false
                    if (uri.scheme == "https") {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                    }
                    return true
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(AndroidBridge(), "NativeApp")
            loadUrl("https://$appAssetHost/assets/index.html")
        }
        setContentView(web)
    }

    private fun injectNativePanel() {
        web.evaluateJavascript("""
          (function(){
            if(document.getElementById('nexoraNativePanel')) return;
            const panel=document.createElement('section');
            panel.id='nexoraNativePanel'; panel.className='wrap card';
            panel.style.cssText='margin:14px auto;border-color:#55e5f2;';
            panel.innerHTML='<b style="color:#55e5f2">NEXORA ANDROID</b><p style="margin:6px 0;color:#afc0d4">Recursos nativos protegidos pelo Permission Manager.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="NativeApp.refreshDevice()">Status do aparelho</button><button class="btn" onclick="NativeApp.listApps()">Ver apps</button><button class="btn" onclick="NativeApp.openFiles()">Escolher arquivos</button><button class="btn" onclick="NativeApp.showAudit()">Auditoria</button></div><p id="nativeStatus" class="hint" aria-live="polite">Nenhum dado do aparelho foi lido ainda.</p><p id="nativeApps" class="hint"></p>';
            const anchor=document.querySelector('header'); if(anchor) anchor.insertAdjacentElement('afterend',panel);
          })();
        """.trimIndent(), null)
    }

    inner class AndroidBridge {
        @JavascriptInterface fun refreshDevice() {
            val result = runCatching { deviceModule.snapshot() }
                .getOrElse { JSONObject().put("error", true).toString() }
            runOnUiThread {
                web.evaluateJavascript("""(function(){const d=$result;const e=document.getElementById('nativeStatus');if(!e)return;e.textContent=d.error?'Falha ao consultar o aparelho. Consulte a auditoria.':d.manufacturer+' '+d.model+' • Android '+d.android+' • Bateria: '+(d.batteryPercent===null?'indisponível':d.batteryPercent+'%')+' • Espaço privado livre: '+d.appStorageFreeMb+' MB';})();""", null)
            }
        }
        @JavascriptInterface fun shareBuildRequest(projectId: String, targetId: String) {
            val projectPath = when (projectId) {
                "nexora" -> "app"
                "ninja-shobu-godot" -> "ninja-shobu-godot"
                else -> {
                    permissionManager.audit("build", "request_rejected_unknown_project")
                    runOnUiThread { Toast.makeText(this@MainActivity, "Projeto não reconhecido.", Toast.LENGTH_LONG).show() }
                    return
                }
            }
            if (targetId != "android-debug") {
                permissionManager.audit("build", "request_rejected_unknown_target")
                runOnUiThread { Toast.makeText(this@MainActivity, "Destino de compilação não reconhecido.", Toast.LENGTH_LONG).show() }
                return
            }
            val request = JSONObject()
                .put("schema", "nexora.build-request.v1")
                .put("repository", "josetdossantos/Nextory")
                .put("projectId", projectId)
                .put("projectPath", projectPath)
                .put("target", targetId)
                .put("executor", if (projectId == "ninja-shobu-godot") "godot-4.5.1-android" else "gradle-android")
                .put("mode", "remote-ci")
                .put("dispatchStatus", "not_dispatched")
                .put("createdAt", java.time.Instant.now().toString())
                .put("notice", "Solicitação preparada pelo protótipo NEXORA Studio. Nenhuma compilação foi iniciada.")
            runOnUiThread {
                runCatching {
                    permissionManager.track("build", "request_chooser_opened") {
                        val send = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_SUBJECT, "NEXORA Studio — solicitação de build")
                            putExtra(Intent.EXTRA_TEXT, request.toString(2))
                        }
                        startActivity(Intent.createChooser(send, "Compartilhar solicitação de compilação"))
                    }
                }.onFailure {
                    Toast.makeText(this@MainActivity, "Não foi possível compartilhar a solicitação.", Toast.LENGTH_LONG).show()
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
    }

    @Deprecated("Deprecated in Android API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != PermissionManager.REQUEST_OPEN_DOCUMENT) return

        if (resultCode == RESULT_OK) {
            val uris = mutableListOf<Uri>()
            data?.clipData?.let { clip -> for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri) }
                ?: data?.data?.let { uris.add(it) }
            // A seleção não lê o conteúdo nem retém acesso persistente nesta versão.
            permissionManager.audit("files", "user_selected_${uris.size}_items_read_not_performed")
            Toast.makeText(this, "${uris.size} arquivo(s) selecionado(s). Nenhum conteúdo foi lido ou retido.", Toast.LENGTH_LONG).show()
        } else if (resultCode == RESULT_CANCELED) {
            permissionManager.audit("files", "picker_cancelled_by_user")
        } else {
            permissionManager.audit("files", "picker_finished_with_unexpected_result")
        }
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::web.isInitialized) {
            web.loadUrl("about:blank")
            web.removeJavascriptInterface("NativeApp")
            web.removeAllViews()
            web.destroy()
        }
        super.onDestroy()
    }
}
