import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const gamePath = new URL('../app/src/main/assets/game/index.html', import.meta.url);
const html = fs.readFileSync(gamePath, 'utf8');

test('NINJA SHOBU asset exists and is the complete prototype', () => {
  assert.ok(html.length > 500_000, 'game asset unexpectedly small; possible stub or truncation');
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /ninjaShobuLeveSaveV2/);
  assert.match(html, /function saveGame\(/);
  assert.match(html, /function loadSave\(/);
});

test('all embedded JavaScript blocks parse in Node', () => {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 1, 'no embedded scripts found');
  for (let i = 0; i < scripts.length; i += 1) {
    assert.doesNotThrow(() => new vm.Script(scripts[i][1], { filename: `ninja-shobu-inline-${i}.js` }));
  }
});

test('mobile input and game rendering surfaces are present', () => {
  assert.match(html, /pointerdown/);
  assert.match(html, /pointerup/);
  assert.match(html, /requestAnimationFrame/);
  assert.match(html, /<canvas\b/i);
  assert.match(html, /devicePixelRatio/);
});

test('the game does not require remote scripts, stylesheets or images', () => {
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=\s*["']https?:/i);
  assert.doesNotMatch(html, /<link\b[^>]*\bhref\s*=\s*["']https?:[^>]*\bstylesheet/i);
  assert.doesNotMatch(html, /<img\b[^>]*\bsrc\s*=\s*["']https?:/i);
});

test('graphics profiles are selectable and saved', () => {
  assert.match(html, /id="swPerf"/);
  for (const profile of ['auto', 'performance', 'balanced', 'quality']) {
    assert.ok(html.includes(profile), `missing graphics profile: ${profile}`);
  }
  assert.match(html, /settings\.performance = modes/);
  assert.match(html, /function baseDprCap\(/);
  assert.match(html, /localStorage\.setItem\(SAVE_KEY/);
});
