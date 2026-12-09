import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('NEXORA local knowledge index includes source-backed science and public-interest topics', async () => {
  const html = await read('../app/src/main/assets/knowledge/index.html');
  for (const marker of ['Núcleo de Conhecimento','NASA Worldview','FAO','LGPD','supervisão humana','results.replaceChildren()']) {
    assert.ok(html.includes(marker), `missing knowledge marker: ${marker}`);
  }
  assert.ok(html.includes('results.replaceChildren()'));
});
