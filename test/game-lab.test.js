import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const appHtml = readFileSync(new URL("../app/src/main/assets/index.html", import.meta.url), "utf8");
const gameHtml = readFileSync(new URL("../app/src/main/assets/game/index.html", import.meta.url), "utf8");
const emulatorHtml = readFileSync(new URL("../app/src/main/assets/emulator/index.html", import.meta.url), "utf8");
const researchHtml = readFileSync(new URL("../app/src/main/assets/research/index.html", import.meta.url), "utf8");
const manifestXml = readFileSync(new URL("../app/src/main/AndroidManifest.xml", import.meta.url), "utf8");
const nativeActivity = readFileSync(new URL("../app/src/main/java/com/nexora/superapp/MainActivity.kt", import.meta.url), "utf8");
function scripts(html) {
  return [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((s) => s.trim());
}
test("NEXORA embeds the game and exposes App & Game Lab controls", () => {
  assert.ok(appHtml.includes("NEXORA Super App 0.9.0"));
  assert.match(appHtml, /id="labFrame"/);
  assert.match(appHtml, /Central de Pesquisa Android/);
  assert.match(appHtml, /runNexoraSelfTest/);
  assert.match(appHtml, /id="openEmulator"/);
  assert.match(appHtml, /id="emulatorFrame"/);
  assert.match(appHtml, /id="openGame"/);
  assert.match(appHtml, /id="runChecks"/);
  assert.match(appHtml, /NEXORA_GAME_LAB/);
  assert.match(appHtml, /reportGameIssue/);
  assert.match(appHtml, /NEXORA Link Manager/);
  assert.ok(appHtml.includes("nexora://open/"));
  assert.match(appHtml, /createNexoraLink/);
  assert.match(appHtml, /shareNexoraLink/);
  assert.match(manifestXml, /android:scheme="nexora"/);
  assert.match(manifestXml, /android:host="open"/);
  assert.match(nativeActivity, /resolveNexoraRoute/);
  assert.match(nativeActivity, /copyText/);
  assert.match(nativeActivity, /shareText/);
});
test("Ninja Shobu exposes readiness and health reports", () => {
  assert.match(gameHtml, /NINJA <span class="accent">SHOBU/);
  assert.match(gameHtml, /send\('ready'/);
  assert.match(gameHtml, /send\('health'/);
  assert.match(gameHtml, /context2d/);
  assert.match(gameHtml, /touchControls/);
  assert.match(gameHtml, /ninjaShobuLeveSaveV2/);
  assert.match(gameHtml, /window\.__gameReady/);
});
test("all inline JavaScript in app and game parses", () => {
  assert.match(emulatorHtml, /Emulador NEXORA/);
  assert.match(emulatorHtml, /NEXORA_RUNTIME/);
  assert.match(emulatorHtml, /id="bootBtn"/);
  assert.match(researchHtml, /Android Developers/);
  assert.match(researchHtml, /UI Automator/);
  assert.match(researchHtml, /ADB/);
  const all = [...scripts(appHtml), ...scripts(gameHtml), ...scripts(emulatorHtml), ...scripts(researchHtml)];
  assert.ok(all.length >= 2, "expected scripts in app and game");
  all.forEach((source, index) => assert.doesNotThrow(() => new vm.Script(source), "inline script " + (index + 1) + " must parse"));
});
