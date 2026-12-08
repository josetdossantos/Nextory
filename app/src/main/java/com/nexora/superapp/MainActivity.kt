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
import android.widget.Toast

class MainActivity : Activity() {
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
                    if (url == "file:///android_asset/index.html") injectNativePanel()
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
            val json = deviceModule.snapshot()
            runOnUiThread { web.evaluateJavascript("""(function(){const d=$json;const e=document.getElementById('nativeStatus');if(e)e.textContent=d.manufacturer+' '+d.model+' • Android '+d.android+' • Bateria: '+(d.batteryPercent===null?'indisponível':d.batteryPercent+'%')+' • Espaço privado livre: '+d.appStorageFreeMb+' MB';})();""", null) }
        }
        @JavascriptInterface fun openFiles() { runOnUiThread { permissionManager.openDocumentPicker() } }
        @JavascriptInterface fun listApps() {
            val apps = appModule.launcherApps()
            runOnUiThread { web.evaluateJavascript("""(function(){const a=$apps;const e=document.getElementById('nativeApps');if(e)e.textContent='Apps com atalho visível: '+a.length+' — '+a.slice(0,10).map(x=>x.name).join(', ');})();""", null) }
        }
        @JavascriptInterface fun showAudit() {
            val report = org.json.JSONObject.quote(permissionManager.auditSummary())
            runOnUiThread { web.evaluateJavascript("""(function(){const e=document.getElementById('nativeStatus');if(e)e.textContent='Auditoria local (últimos registros): '+$report;})();""", null) }
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == PermissionManager.REQUEST_OPEN_DOCUMENT && resultCode == RESULT_OK) {
            val uris = mutableListOf<Uri>()
            data?.clipData?.let { clip -> for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri) }
                ?: data?.data?.let { uris.add(it) }
            uris.forEach { uri -> runCatching { contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) } }
            permissionManager.audit("files", "user_selected_${uris.size}_items")
            Toast.makeText(this, "${uris.size} arquivo(s) selecionado(s). A NEXORA não lê o conteúdo sem uma ação posterior autorizada.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
