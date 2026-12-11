import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { readZipEntry } from "./zip.js";
import { parseManifest } from "./manifest.js";

export const ANALYZER_VERSION = "0.1.0";

export function analyzeApkBuffer(buffer, filename = "input.apk") {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) throw new Error("Arquivo APK vazio ou inválido.");
  const manifestBytes = readZipEntry(buffer, "AndroidManifest.xml");
  const manifest = parseManifest(manifestBytes);
  if (!manifest.packageName) throw new Error("Manifest sem nome de pacote.");
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  return {
    schema: "nexora.apk-analysis.v1",
    analyzer: { name: "NEXORA Reverse Engineering Lab", version: ANALYZER_VERSION },
    artifact: { filename: basename(filename), sizeBytes: buffer.length, sha256, mediaType: "application/vnd.android.package-archive" },
    analyzedAt: new Date().toISOString(),
    manifest,
    summary: {
      componentCount: manifest.components.length,
      permissionCount: manifest.permissions.length,
      componentTypes: Object.fromEntries(["activity","activity-alias","service","receiver","provider","instrumentation"].map(type => [type, manifest.components.filter(c => c.type === type).length]))
    },
    limitations: ["Somente AndroidManifest.xml foi analisado.", "Valores referenciados por recursos Android não foram resolvidos.", "A análise estática não comprova comportamento em execução nem segurança do APK."]
  };
}

export async function analyzeApkFile(path) {
  const buffer = await readFile(path);
  return analyzeApkBuffer(buffer, path);
}
