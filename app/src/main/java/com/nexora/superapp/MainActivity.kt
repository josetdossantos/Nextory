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
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var permissionManager: PermissionManager
    private lateinit var deviceModule: DeviceModule
    private lateinit var appModule: AppModule
    private lateinit var projectAnalyzer: ProjectAnalyzer
    private lateinit var projectRegistry: ProjectRegistry
    private lateinit var buildRequestManager: BuildRequestManager
    private lateinit var artifactVerifier: ArtifactVerifier
    private lateinit var gameGenerator: GameGenerator
    private lateinit var agentTaskManager: AgentTaskManager
    private var pendingGeneratedContent: String? = null
    private var pendingGeneratedFileName: String = "generated.gd"
    private var pendingProjectId: String = "ninja-shobu-godot"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        permissionManager = PermissionManager(this)
        deviceModule = DeviceModule(this, permissionManager)
        appModule = AppModule(this, permissionManager)
        projectAnalyzer = ProjectAnalyzer(contentResolver)
        projectRegistry = ProjectRegistry(this)
        buildRequestManager = BuildRequestManager(this)
        artifactVerifier = ArtifactVerifier(contentResolver)
        gameGenerator = GameGenerator()
        agentTaskManager = AgentTaskManager(this)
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

    private fun publishAnalysis(result: JSONObject) {
        val safeJson = JSONObject.quote(result.toString())
        web.evaluateJavascript("""
            (function(){
              const raw=$safeJson;
              const result=JSON.parse(raw);
              const e=document.getElementById('analysisStatus');
              if(e) e.textContent='Análise somente leitura concluída: '+result.filesAnalyzed+' arquivo(s), '+result.filesSkipped+' ignorado(s). Godot: '+(result.godotProjectDetected?'detectado':'não confirmado')+'; cenas: '+result.godotScenes+'; scripts: '+result.godotScripts+'. Fingerprint SHA-256: '+result.fingerprintSha256;
              const f=document.getElementById('analysisFindings');
              if(f) f.textContent=result.recommendations.join(' ');
              const ci=result.codeIntelligence||{};
              const d=ci.diagnostics||[];
              const ce=document.getElementById('codeDiagnostics');
              if(ce) ce.textContent='Code Intelligence: '+(ci.filesScanned||0)+' arquivo(s), '+(ci.errors||0)+' erro(s), '+(ci.warnings||0)+' aviso(s), '+(ci.info||0)+' observação(ões). '+d.slice(0,12).map(x=>x.file+':'+x.line+' ['+x.rule+'] '+x.message).join(' | ');
              const ae=document.getElementById('assetDiagnostics');
              const assets=result.assetFindings||[];
              if(ae) ae.textContent='Asset Studio: '+(result.assetsInspected||0)+' recurso(s) inspecionado(s). '+assets.slice(0,12).map(x=>x.file+' ['+(x.assetType||x.extension)+'] '+x.status+' '+(x.width?x.width+'x'+x.height:'')+' '+(x.meshes!==undefined?'malhas '+x.meshes:'')+' '+(x.materials!==undefined?'materiais '+x.materials:'')+' '+(x.animations!==undefined?'animações '+x.animations:'')).join(' | ');
              const p=document.getElementById('projectRegistry');
              if(p) p.textContent='Projetos registrados: '+(window.NativeApp ? 'atualize a lista para consultar.' : 'bridge indisponível');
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
            val request = runCatching {
                permissionManager.track("build", "local_request_created") {
                    buildRequestManager.create(projectId, targetId)
                }
            }.getOrElse {
                permissionManager.audit("build", "request_rejected")
                runOnUiThread { Toast.makeText(this@MainActivity, "Solicitação inválida ou não pôde ser salva.", Toast.LENGTH_LONG).show() }
                return
            }
            runOnUiThread {
                runCatching {
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, "NEXORA Studio — solicitação local de build")
                        putExtra(Intent.EXTRA_TEXT, request.toString(2))
                    }
                    startActivity(Intent.createChooser(send, "Compartilhar solicitação de compilação"))
                    Toast.makeText(this@MainActivity, "Solicitação salva localmente. Nenhuma compilação foi iniciada.", Toast.LENGTH_LONG).show()
                }.onFailure {
                    Toast.makeText(this@MainActivity, "Solicitação salva, mas não foi possível abrir o compartilhamento.", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface fun selectProjectFiles(projectId: String) {
            if (projectId !in setOf("nexora", "ninja-shobu-godot")) {
                permissionManager.audit("project_analysis", "blocked_unknown_project")
                return
            }
            pendingProjectId = projectId
            runOnUiThread { permissionManager.openProjectFilesPicker() }
        }

        @JavascriptInterface fun listRegisteredProjects() {
            val array = org.json.JSONArray()
            projectRegistry.list().forEach(array::put)
            val safeJson = JSONObject.quote(array.toString())
            runOnUiThread {
                web.evaluateJavascript("""
                    (function(){
                      const raw=$safeJson, rows=JSON.parse(raw);
                      const e=document.getElementById('projectRegistry');
                      if(e)e.textContent=rows.length?rows.map(x=>x.displayName+' — '+x.filesAnalyzed+' arquivos — '+x.fingerprintSha256.slice(0,12)).join(' | '):'Nenhum projeto registrado.';
                    })();
                """.trimIndent(), null)
            }
        }

        @JavascriptInterface fun listBuildRequests() {
            val array = org.json.JSONArray()
            buildRequestManager.list().forEach(array::put)
            val safeJson = JSONObject.quote(array.toString())
            runOnUiThread {
                web.evaluateJavascript("""
                    (function(){
                      const raw=$safeJson, rows=JSON.parse(raw);
                      const e=document.getElementById('buildQueue');
                      if(e)e.textContent=rows.length?rows.map(x=>x.projectId+' — '+x.status+' — '+x.requestId.slice(0,8)).join(' | '):'Fila local vazia.';
                    })();
                """.trimIndent(), null)
            }
        }

        @JavascriptInterface fun planAgentWorkflow(projectId: String) {
            val plan = runCatching {
                permissionManager.track("agent_manager", "workflow_plan_created") { agentTaskManager.createPlan(projectId) }
            }.getOrElse {
                permissionManager.audit("agent_manager", "workflow_plan_rejected")
                runOnUiThread { Toast.makeText(this@MainActivity, "Não foi possível criar o plano de agentes.", Toast.LENGTH_LONG).show() }
                return
            }
            val safeJson = JSONObject.quote(plan.toString())
            runOnUiThread {
                web.evaluateJavascript("(function(){const plan=JSON.parse(" + safeJson + ");const e=document.getElementById('agentPlanStatus');if(e)e.textContent='Plano '+plan.workflowId.slice(0,8)+' • '+plan.status+' • '+plan.tasks.length+' funções. '+plan.tasks.map(t=>t.agentName+': '+t.status).join(' | ')+' • '+plan.notice;})();", null)
            }
        }

        @JavascriptInterface fun generateGodotScript(templateId: String) {
            val generated = runCatching {
                permissionManager.track("game_generator", "template_generated") { gameGenerator.generate(templateId) }
            }.getOrElse {
                permissionManager.audit("game_generator", "generation_rejected")
                runOnUiThread { Toast.makeText(this@MainActivity, "Modelo de geração inválido.", Toast.LENGTH_LONG).show() }
                return
            }
            pendingGeneratedContent = generated.content
            pendingGeneratedFileName = generated.fileName
            runOnUiThread { permissionManager.openGeneratedFilePicker(generated.fileName) }
        }

        @JavascriptInterface fun verifySelectedApk() { runOnUiThread { permissionManager.openApkPicker() } }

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
        if (resultCode != RESULT_OK) {
            if (resultCode == RESULT_CANCELED) {
                if (requestCode == PermissionManager.REQUEST_PROJECT_ANALYSIS) permissionManager.audit("project_analysis", "cancelled_by_user")
                if (requestCode == PermissionManager.REQUEST_OPEN_DOCUMENT) permissionManager.audit("files", "picker_cancelled_by_user")
                if (requestCode == PermissionManager.REQUEST_GENERATED_FILE) permissionManager.audit("game_generator", "save_cancelled_by_user")
            }
            return
        }

        val uris = mutableListOf<Uri>()
        data?.clipData?.let { clip -> for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri) }
            ?: data?.data?.let { uris.add(it) }

        when (requestCode) {
            PermissionManager.REQUEST_GENERATED_FILE -> {
                val destination = uris.firstOrNull()
                val source = pendingGeneratedContent
                if (destination == null || source == null) {
                    permissionManager.audit("game_generator", "save_missing_destination_or_content")
                    return
                }
                runCatching {
                    permissionManager.track("game_generator", "generated_file_export") {
                        contentResolver.openOutputStream(destination, "w")?.use { output ->
                            output.write(source.toByteArray(Charsets.UTF_8))
                        } ?: throw IllegalStateException("Não foi possível abrir o destino selecionado.")
                    }
                }.onSuccess {
                    Toast.makeText(this, "Arquivo ${pendingGeneratedFileName} salvo no destino escolhido.", Toast.LENGTH_LONG).show()
                }.onFailure {
                    permissionManager.audit("game_generator", "generated_file_export_failed")
                    Toast.makeText(this, "Falha ao salvar o script gerado.", Toast.LENGTH_LONG).show()
                }
                pendingGeneratedContent = null
            }
            PermissionManager.REQUEST_OPEN_DOCUMENT -> {
                permissionManager.audit("files", "user_selected_${uris.size}_items_read_not_performed")
                Toast.makeText(this, "${uris.size} arquivo(s) selecionado(s). Nenhum conteúdo foi lido ou retido.", Toast.LENGTH_LONG).show()
            }
            PermissionManager.REQUEST_PROJECT_ANALYSIS -> {
                runCatching {
                    permissionManager.track("project_analysis", "read_only_analysis") {
                        val result = projectAnalyzer.analyze(uris)
                        projectRegistry.register(
                            pendingProjectId,
                            if (pendingProjectId == "ninja-shobu-godot") "Ninja Shobu Godot" else "NEXORA Android",
                            result
                        )
                        permissionManager.audit("project_registry", "project_metadata_registered")
                        result
                    }
                }.onSuccess { result ->
                    publishAnalysis(result)
                }.onFailure {
                    permissionManager.audit("project_analysis", "analysis_failed")
                    Toast.makeText(this, "Não foi possível analisar os arquivos selecionados. Consulte a auditoria.", Toast.LENGTH_LONG).show()
                }
            }
            PermissionManager.REQUEST_APK_VERIFY -> {
                val selected = uris.firstOrNull()
                if (selected == null) {
                    Toast.makeText(this, "Nenhum APK foi selecionado.", Toast.LENGTH_LONG).show()
                } else {
                    Thread(name = "nexora-apk-inspector") {
                        val inspection = runCatching {
                            permissionManager.track("artifacts", "apk_integrity_inspection") {
                                artifactVerifier.verifyApk(selected)
                            }
                        }
                        runOnUiThread {
                            inspection.onSuccess { result ->
                                val safeJson = JSONObject.quote(result.toString())
                                web.evaluateJavascript("""
                                    (function(){
                                      const result=JSON.parse($safeJson);
                                      const e=document.getElementById('artifactStatus');
                                      if(e)e.textContent='Resultado: '+result.result+' • tamanho: '+result.sizeBytes+' bytes • entradas ZIP: '+result.zipEntryCount+' • SHA-256: '+result.sha256+' • assinatura: '+result.signatureVerification;
                                    })();
                                """.trimIndent(), null)
                            }.onFailure {
                                permissionManager.audit("artifacts", "apk_integrity_inspection_failed")
                                Toast.makeText(this@MainActivity, "Falha ao inspecionar o APK. Consulte a auditoria.", Toast.LENGTH_LONG).show()
                            }
                        }
                    }.start()
                }
            }
        }
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
