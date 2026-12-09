#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const MAX_FILES = 10000;
const MAX_BYTES = 250 * 1024 * 1024;
const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(cmd + " failed: " + (r.stderr || "").slice(-2000));
  return r.stdout || "";
};
const fail = message => { throw new Error(message); };
const inside = (a, b) => {
  const r = path.relative(a, b);
  return r === "" || (!r.startsWith(".." + path.sep) && r !== ".." && !path.isAbsolute(r));
};

export function validateImage(image) {
  if (typeof image !== "string" || !/^([a-z0-9.-]+(?::[0-9]+)?\/)?[a-z0-9._/-]+@sha256:[a-f0-9]{64}$/i.test(image))
    fail("Image must use immutable @sha256 digest with 64 hex characters.");
  return image;
}
export function validateTask(task) {
  if (!task || typeof task !== "object" || Array.isArray(task)) fail("Invalid task JSON.");
  if (typeof task.goal !== "string" || task.goal.trim().length < 8 || task.goal.length > 5000) fail("Goal must contain 8 to 5000 characters.");
  if (!Array.isArray(task.allowedPaths) || task.allowedPaths.length < 1 || task.allowedPaths.length > 100) fail("Provide 1 to 100 allowedPaths.");
  for (const p of task.allowedPaths) {
    if (typeof p !== "string" || !p || p.length > 240 || p.startsWith("/") || p.includes("\\") || p.split("/").some(x => x === "." || x === ".."))
      fail("Invalid path in allowedPaths.");
  }
  return {
    schemaVersion: 1,
    taskId: typeof task.taskId === "string" ? task.taskId.slice(0, 100) : crypto.randomUUID(),
    goal: task.goal.trim(),
    allowedPaths: [...new Set(task.allowedPaths)],
    constraints: Array.isArray(task.constraints) ? task.constraints.filter(x => typeof x === "string").slice(0, 50) : [],
    acceptanceCriteria: Array.isArray(task.acceptanceCriteria) ? task.acceptanceCriteria.filter(x => typeof x === "string").slice(0, 50) : []
  };
}
export function matchesAllowedPath(file, patterns) {
  return patterns.some(pattern => {
    let re = "^";
    for (let i = 0; i < pattern.length; i++) {
      const c = pattern[i];
      if (c === "*" && pattern[i + 1] === "*") {
        i++;
        if (pattern[i + 1] === "/") { i++; re += "(?:.*/)?"; } else re += ".*";
      } else if (c === "*") re += "[^/]*";
      else if (c === "?") re += "[^/]";
      else re += c.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
    }
    return new RegExp(re + "$").test(file);
  });
}
export function buildDockerArgs({ image, workspace, taskFile, uid = 10001, gid = 10001 }) {
  validateImage(image);
  if (!Number.isInteger(uid) || !Number.isInteger(gid) || uid <= 0 || gid < 0) fail("Container must run as a non-root host UID/GID.");
  return [
    "run", "--rm", "--network=none", "--read-only", "--cap-drop=ALL",
    "--security-opt=no-new-privileges:true", "--pids-limit=128", "--memory=2g", "--cpus=2",
    "--user=" + uid + ":" + gid, "--env=HOME=/tmp", "--env=TMPDIR=/tmp",
    "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=64m",
    "--mount", "type=bind,src=" + workspace + ",dst=/workspace",
    "--mount", "type=bind,src=" + taskFile + ",dst=/run/nexora/task.json,readonly",
    "--workdir=/workspace", image, "--task-file", "/run/nexora/task.json", "--workspace", "/workspace"
  ];
}
async function digest(file) {
  return crypto.createHash("sha256").update(await fs.readFile(file)).digest("hex");
}
async function inventory(root) {
  const out = [];
  let bytes = 0;
  async function walk(dir, prefix = "") {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const rel = prefix ? prefix + "/" + e.name : e.name;
      const full = path.join(dir, e.name);
      if (e.isSymbolicLink()) fail("Symlink blocked: " + rel);
      if (e.isDirectory()) await walk(full, rel);
      else if (e.isFile()) {
        const st = await fs.stat(full);
        bytes += st.size;
        if (bytes > MAX_BYTES || out.length >= MAX_FILES) fail("Workspace size/file limit exceeded.");
        out.push({ path: rel, sha256: await digest(full) });
      } else fail("Special file blocked: " + rel);
    }
  }
  await walk(root);
  return out;
}
async function copyTracked(source, target) {
  if (run("git", ["status", "--porcelain", "--untracked-files=no"], source).trim()) fail("Tracked source changes must be committed before sandbox execution.");
  const commit = run("git", ["rev-parse", "HEAD"], source).trim();
  const files = run("git", ["ls-files", "-z"], source).split("\0").filter(Boolean);
  if (files.length > MAX_FILES) fail("Repository file limit exceeded.");
  let bytes = 0;
  for (const rel of files) {
    if (path.isAbsolute(rel) || rel.split(/[\\/]/).some(x => x === "." || x === "..")) fail("Unsafe Git path: " + rel);
    const src = path.join(source, rel);
    const st = await fs.lstat(src);
    if (!st.isFile()) fail("Only regular tracked files are allowed: " + rel);
    bytes += st.size;
    if (st.size > 50 * 1024 * 1024 || bytes > MAX_BYTES) fail("Repository size limit exceeded.");
    const dst = path.join(target, rel);
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.copyFile(src, dst);
  }
  return commit;
}
export async function runSandbox({ source, task, image, output, dryRun = false }) {
  validateImage(image);
  const safeTask = validateTask(task);
  const src = path.resolve(source), out = path.resolve(output);
  const root = run("git", ["rev-parse", "--show-toplevel"], src).trim();
  if (path.resolve(root) !== src) fail("--source must be the repository root.");
  if (inside(src, out) || inside(out, src)) fail("--output must be outside the source repository.");
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "nexora-agent-"));
  const workspace = path.join(temp, "workspace"), taskFile = path.join(temp, "task.json");
  try {
    await fs.mkdir(workspace);
    const baseCommit = await copyTracked(src, workspace);
    await fs.writeFile(taskFile, JSON.stringify({ ...safeTask, baseCommit }, null, 2), { mode: 0o600 });
    const uid = typeof process.getuid === "function" ? process.getuid() : 10001;
    const gid = typeof process.getgid === "function" ? process.getgid() : 10001;
    if (uid === 0) fail("Do not run the NEXORA executor as root; use an unprivileged host account.");
    const dockerArgs = buildDockerArgs({ image, workspace, taskFile, uid, gid });
    if (dryRun) return { status: "dry_run", baseCommit, dockerCommand: ["docker", ...dockerArgs] };
    const check = spawnSync("docker", ["version", "--format", "{{.Server.Version}}"], { encoding: "utf8" });
    if (check.error || check.status !== 0) fail("Docker Engine unavailable; unsafe fallback is disabled.");
    const result = spawnSync("docker", dockerArgs, { encoding: "utf8", timeout: 30 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) fail("Sandbox agent failed: " + (result.stderr || "").slice(-3000));
    const before = new Map((await inventory(workspace)).map(x => [x.path, x.sha256]));
    const baseline = path.join(temp, "baseline");
    await fs.mkdir(baseline);
    await copyTracked(src, baseline);
    const original = new Map((await inventory(baseline)).map(x => [x.path, x.sha256]));
    const changed = [...new Set([...original.keys(), ...before.keys()])].filter(p => original.get(p) !== before.get(p)).sort();
    const denied = changed.filter(p => !matchesAllowedPath(p, safeTask.allowedPaths));
    if (denied.length) fail("Agent changed files outside allowlist: " + denied.join(", "));
    const manifest = {
      schemaVersion: 1, status: "ready_for_human_review", taskId: safeTask.taskId, baseCommit, image,
      network: "disabled", secretsMounted: false, automaticGitPush: false, automaticMerge: false,
      changedFiles: changed.map(p => ({ path: p, sha256: before.get(p) || null, operation: before.has(p) ? (original.has(p) ? "modified" : "added") : "deleted" })),
      note: "Candidate is not approved; human review and independent tests are required."
    };
    await fs.rm(out, { recursive: true, force: true });
    await fs.mkdir(out, { recursive: true });
    const tar = spawnSync("tar", ["-czf", path.join(out, "candidate.tar.gz"), "-C", temp, "workspace"], { encoding: "utf8" });
    if (tar.error || tar.status !== 0) fail("Could not package candidate.");
    await fs.writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    return manifest;
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}
async function main() {
  const a = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    if (!process.argv[i].startsWith("--") || !process.argv[i + 1]) fail("Invalid CLI arguments.");
    a[process.argv[i].slice(2)] = process.argv[i + 1];
  }
  if (!a.source || !a.task || !a.output || !a.image) fail("Required: --source --task --output --image [--dry-run true]");
  const raw = await fs.readFile(path.resolve(a.task), "utf8");
  if (Buffer.byteLength(raw) > 32 * 1024) fail("Task file exceeds 32 KiB.");
  const result = await runSandbox({ source: a.source, task: JSON.parse(raw), image: a.image, output: a.output, dryRun: a.dryRun === "true" });
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch(e => { process.stderr.write("[NEXORA-SANDBOX] " + e.message + "\n"); process.exitCode = 1; });
