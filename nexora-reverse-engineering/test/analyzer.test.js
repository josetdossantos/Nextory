import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { analyzeApkBuffer } from "../src/analyzer.js";
import { compareReports } from "../src/compare.js";
import { readZipEntry } from "../src/zip.js";

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) { crc ^= byte; for (let i=0;i<8;i++) crc=(crc>>>1)^(0xedb88320&-(crc&1)); }
  return (crc ^ 0xffffffff) >>> 0;
}
function makeZip(name, data) {
  const filename = Buffer.from(name);
  const compressed = deflateRawSync(data);
  const crc = crc32(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50,0); local.writeUInt16LE(20,4); local.writeUInt16LE(8,6);
  local.writeUInt16LE(8,8); local.writeUInt32LE(crc,14); local.writeUInt32LE(compressed.length,18);
  local.writeUInt32LE(data.length,22); local.writeUInt16LE(filename.length,26);
  const localPart = Buffer.concat([local,filename,compressed]);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50,0); central.writeUInt16LE(20,4); central.writeUInt16LE(20,6);
  central.writeUInt16LE(8,8); central.writeUInt16LE(8,10); central.writeUInt32LE(crc,16);
  central.writeUInt32LE(compressed.length,20); central.writeUInt32LE(data.length,24);
  central.writeUInt16LE(filename.length,28); central.writeUInt32LE(0,42);
  const centralPart = Buffer.concat([central,filename]);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50,0); eocd.writeUInt16LE(1,8); eocd.writeUInt16LE(1,10);
  eocd.writeUInt32LE(centralPart.length,12); eocd.writeUInt32LE(localPart.length,16);
  return Buffer.concat([localPart,centralPart,eocd]);
}
const manifest = (version, extra = "") => Buffer.from(`<?xml version="1.0"?><manifest xmlns:android="http://schemas.android.com/apk/res/android" package="br.com.demo" android:versionCode="${version}" android:versionName="${version}.0"><uses-sdk android:minSdkVersion="23" android:targetSdkVersion="35"/><uses-permission android:name="android.permission.INTERNET"/>${extra}<application><activity android:name=".MainActivity" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/></intent-filter></activity><service android:name="SyncService" android:exported="false"/></application></manifest>`);

test("extrai AndroidManifest.xml de ZIP deflate e valida CRC", () => {
  const bytes = manifest("1");
  assert.deepEqual(readZipEntry(makeZip("AndroidManifest.xml", bytes), "AndroidManifest.xml"), bytes);
});
test("gera inventário com hash, componentes, permissões e SDK", () => {
  const report = analyzeApkBuffer(makeZip("AndroidManifest.xml", manifest("7")), "/tmp/demo.apk");
  assert.equal(report.schema, "nexora.apk-analysis.v1");
  assert.equal(report.manifest.packageName, "br.com.demo");
  assert.equal(report.manifest.versionCode, "7");
  assert.equal(report.manifest.usesSdk.targetSdkVersion, "35");
  assert.equal(report.summary.componentCount, 2);
  assert.equal(report.manifest.components.find(c => c.type === "activity").name, "br.com.demo.MainActivity");
  assert.equal(report.manifest.components.find(c => c.type === "service").exported, false);
  assert.match(report.artifact.sha256, /^[a-f0-9]{64}$/);
});
test("compara versões e evidencia componentes/permissões adicionados", () => {
  const oldReport = analyzeApkBuffer(makeZip("AndroidManifest.xml", manifest("1")));
  const nextManifest = manifest("2", '<uses-permission android:name="android.permission.CAMERA"/><receiver android:name=".BootReceiver" android:exported="false"/>');
  const newReport = analyzeApkBuffer(makeZip("AndroidManifest.xml", nextManifest));
  const diff = compareReports(oldReport, newReport);
  assert.equal(diff.summary.addedComponents, 1);
  assert.equal(diff.summary.addedPermissions, 1);
  assert.equal(diff.summary.metadataChanges, 2);
  assert.equal(diff.changes.addedComponents[0].name, "br.com.demo.BootReceiver");
});
test("rejeita entrada ZIP com CRC adulterado", () => {
  const zip = makeZip("AndroidManifest.xml", manifest("1"));
  const corrupt = Buffer.from(zip); const centralOffset = corrupt.readUInt32LE(corrupt.length - 22 + 16); corrupt[centralOffset + 16] ^= 0xff;
  assert.throws(() => readZipEntry(corrupt, "AndroidManifest.xml"), /Integridade/);
});
test("rejeita relatório incompatível na comparação", () => {
  assert.throws(() => compareReports({}, {}), /dois relatórios/);
});
