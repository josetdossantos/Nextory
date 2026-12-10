import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('NEXORA Studio exposes read-only project analysis and persistent registries', async () => {
  const [html, analyzer, registry, activity, verifier] = await Promise.all([
    read('../app/src/main/assets/index.html'),
    read('../app/src/main/java/com/nexora/superapp/ProjectAnalyzer.kt'),
    read('../app/src/main/java/com/nexora/superapp/ProjectRegistry.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/java/com/nexora/superapp/ArtifactVerifier.kt')
  ]);
  assert.ok(html.includes('analyzeProject()'));
  assert.ok(html.includes('Code Intelligence'));
  assert.ok(analyzer.includes('MAX_FILES = 100'));
  assert.ok(analyzer.includes('MAX_FILE_BYTES = 256 * 1024'));
  assert.ok(analyzer.includes('MAX_TOTAL_BYTES = 5 * 1024 * 1024'));
  assert.ok(analyzer.includes('read_only'));
  assert.ok(analyzer.includes('SHA-256'));
  assert.ok(registry.includes('nexora_project_registry_v1'));
  assert.ok(activity.includes('REQUEST_PROJECT_ANALYSIS'));
  assert.ok(activity.includes('projectRegistry.register'));
  assert.ok(verifier.includes('MAX_APK_BYTES'));
  assert.ok(verifier.includes('signatureVerification'));
  assert.ok(verifier.includes('archiveStructureValid'));
});

test('build requests are local-only and cannot claim a remote dispatch', async () => {
  const [manager, activity, html] = await Promise.all([
    read('../app/src/main/java/com/nexora/superapp/BuildRequestManager.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/assets/index.html')
  ]);
  assert.ok(manager.includes('awaiting_remote_executor'));
  assert.ok(manager.includes('not_dispatched'));
  assert.ok(manager.includes('Solicitação local persistida'));
  assert.ok(activity.includes('buildRequestManager.create'));
  assert.ok(html.includes('Fila local'));
  assert.ok(html.includes('não inicia workflows remotos'));
  assert.ok(html.includes('Inspecionar APK'));
});


test('Code Intelligence runs bounded read-only diagnostics and reports its limits', async () => {
  const [analyzer, intelligence, activity, html] = await Promise.all([
    read('../app/src/main/java/com/nexora/superapp/ProjectAnalyzer.kt'),
    read('../app/src/main/java/com/nexora/superapp/CodeIntelligence.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/assets/index.html')
  ]);
  assert.ok(analyzer.includes('codeIntelligence.analyze(sourceFiles)'));
  assert.ok(intelligence.includes('GODOT_LEGACY_SYNTAX'));
  assert.ok(intelligence.includes('DUPLICATE_CLASS_NAME'));
  assert.ok(intelligence.includes('static_read_only'));
  assert.ok(intelligence.includes('isCompiler", false'));
  assert.ok(activity.includes('codeDiagnostics'));
  assert.ok(html.includes('Code Intelligence'));
});

test('Game Generator exports only allowlisted templates through the Android document picker', async () => {
  const [generator, permission, activity, html] = await Promise.all([
    read('../app/src/main/java/com/nexora/superapp/GameGenerator.kt'),
    read('../app/src/main/java/com/nexora/superapp/PermissionManager.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/assets/index.html')
  ]);
  assert.ok(generator.includes('player_controller'));
  assert.ok(generator.includes('enemy_state_machine'));
  assert.ok(generator.includes('combat_component'));
  assert.ok(generator.includes('Modelo de geração não permitido'));
  assert.ok(permission.includes('ACTION_CREATE_DOCUMENT'));
  assert.ok(permission.includes('REQUEST_GENERATED_FILE'));
  assert.ok(activity.includes('generateGodotScript'));
  assert.ok(activity.includes('generated_file_export'));
  assert.ok(html.includes('Gerar e salvar script Godot'));
});


test('Asset Studio inspects supported 2D and 3D formats without modifying files', async () => {
  const [inspector, analyzer, activity, html, gradle] = await Promise.all([
    read('../app/src/main/java/com/nexora/superapp/AssetInspector.kt'),
    read('../app/src/main/java/com/nexora/superapp/ProjectAnalyzer.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/assets/index.html'),
    read('../app/build.gradle')
  ]);
  for (const extension of ['png', 'jpg', 'webp', 'gltf', 'glb', 'obj', 'mtl']) {
    assert.ok(inspector.includes(extension));
  }
  assert.ok(inspector.includes('inJustDecodeBounds'));
  assert.ok(inspector.includes('glb_binary_scene'));
  assert.ok(inspector.includes('readOnly'));
  assert.ok(analyzer.includes('assetInspector.inspect'));
  assert.ok(activity.includes('assetDiagnostics'));
  assert.ok(html.includes('assetDiagnostics'));
  assert.ok(gradle.includes('AssetInspector.kt'));
});


test('Agent Manager creates a permission-scoped local plan without claiming LLM execution', async () => {
  const [manager, activity, html, gradle] = await Promise.all([
    read('../app/src/main/java/com/nexora/superapp/AgentTaskManager.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/assets/index.html'),
    read('../app/build.gradle')
  ]);
  assert.ok(manager.includes('local_plan_only'));
  assert.ok(manager.includes('llmAgentsConnected", false'));
  assert.ok(manager.includes('requiresApproval'));
  assert.ok(manager.includes('code_analyst'));
  assert.ok(manager.includes('release_manager'));
  assert.ok(activity.includes('planAgentWorkflow'));
  assert.ok(html.includes('agentPlanStatus'));
  assert.ok(gradle.includes('AgentTaskManager.kt'));
});
