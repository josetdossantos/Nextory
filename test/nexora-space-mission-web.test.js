import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('NEXORA space observatory exposes open scientific sources and uncertainty notes', async () => {
  const html = await read('../app/src/main/assets/space/index.html');
  for (const marker of ['NASA Worldview', 'Copernicus Browser', 'James Webb', 'Euclid', 'Origem e destino da humanidade', 'não mede diretamente a fome']) {
    assert.ok(html.includes(marker), `missing observatory marker: ${marker}`);
  }
});

test('NEXORA public-good planner is local and states human safeguards', async () => {
  const html = await read('../app/src/main/assets/mission/index.html');
  const normalized = html.toLocaleLowerCase('pt-BR');
  for (const marker of ['missão humanidade', 'insegurança alimentar', 'lgpd', 'supervisão humana', 'não toma decisões governamentais']) {
    assert.ok(normalized.includes(marker.toLocaleLowerCase('pt-BR')), `missing mission marker: ${marker}`);
  }
});

test('Ninja Shobu global web edition is installable and offline-capable', async () => {
  const html = await read('../web/ninja-shobu/index.html');
  const manifest = await read('../web/ninja-shobu/manifest.webmanifest');
  const worker = await read('../web/ninja-shobu/sw.js');
  assert.ok(html.includes('./manifest.webmanifest'));
  assert.ok(html.includes('navigator.serviceWorker.register'));
  assert.ok(html.includes('ninjaShobuLeveSaveV2'));
  assert.equal(JSON.parse(manifest).display, 'fullscreen');
  assert.ok(worker.includes("self.addEventListener('fetch'"));
});
