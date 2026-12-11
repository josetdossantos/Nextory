#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { analyzeApkFile } from "./analyzer.js";
import { compareReports } from "./compare.js";

function usage() {
  console.error("Uso:\n  node src/cli.js analyze <arquivo.apk> [--out relatorio.json]\n  node src/cli.js compare <antigo.apk> <novo.apk> [--out diff.json]");
  process.exitCode = 2;
}

async function emit(report, args) {
  const at = args.indexOf("--out");
  const json = JSON.stringify(report, null, 2) + "\n";
  if (at >= 0) {
    const path = args[at + 1];
    if (!path) throw new Error("Informe o caminho após --out.");
    await writeFile(path, json, { flag: "wx" });
  } else process.stdout.write(json);
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === "analyze" && args[0] && !args[0].startsWith("--")) {
    await emit(await analyzeApkFile(args[0]), args);
  } else if (command === "compare" && args[0] && args[1] && !args[0].startsWith("--") && !args[1].startsWith("--")) {
    const [before, after] = await Promise.all([analyzeApkFile(args[0]), analyzeApkFile(args[1])]);
    await emit(compareReports(before, after), args);
  } else usage();
} catch (error) {
  console.error("NEXORA Reverse Engineering Lab:", error.message);
  process.exitCode = 1;
}
