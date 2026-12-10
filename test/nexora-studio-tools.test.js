import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('NEXORA Studio exposes read-only project analysis and persistent registries', async () => {
  const [html, analyzer, registry, activity] = await Promise.all([
    read('../app/src/main/assets/index.html'),
    read('../app/src/main/java/com/nexora/superapp/ProjectAnalyzer.kt'),
    read('../app/src/main/java/com/nexora/superapp/ProjectRegistry.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt')
  ]);
  assert.match(html, /analyzeProject\\(\\)/);
  assert.match(html, /Code Intelligence/);
  assert.match(analyzer, /MAX_FILES = 100/);
  assert.match(analyzer, /MAX_FILE_BYTES = 256 \\* 1024/);
  assert.match(analyzer, /MAX_TOTAL_BYTES = 5 \\* 1024 \\* 1024/);
  assert.match(analyzer, /read_only/);
  assert.match(analyzer, /SHA-256/);
  assert.match(registry, /nexora_project_registry_v1/);
  assert.match(activity, /REQUEST_PROJECT_ANALYSIS/);
  assert.match(activity, /projectRegistry\\.register/);
});

test('build requests are local-only and cannot claim a remote dispatch', async () => {
  const [manager, activity, html] = await Promise.all([
    read('../app/src/main/java/com/nexora/superapp/BuildRequestManager.kt'),
    read('../app/src/main/java/com/nexora/superapp/MainActivity.kt'),
    read('../app/src/main/assets/index.html')
  ]);
  assert.match(manager, /awaiting_remote_executor/);
  assert.match(manager, /not_dispatched/);
  assert.match(manager, /Solicitação local persistida/);
  assert.match(activity, /buildRequestManager\\.create/);
  assert.match(html, /Fila local/);
  assert.match(html, /não inicia workflows remotos/);
});