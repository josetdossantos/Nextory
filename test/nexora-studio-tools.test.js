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
