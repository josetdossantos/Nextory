import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, lstat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const SCRIPT_NAME = /^[a-zA-Z0-9:_-]{1,80}$/;
const MAX_LOG_BYTES = 256 * 1024;
const FIXED_CONTAINER_SCRIPT = "set -eu; cp -R /input/. /workspace/; cd /workspace; test -f package.json; test -f package-lock.json; mkdir -p /tmp/npm-cache /tmp/npm-logs; cp -R /npm-cache/. /tmp/npm-cache/; npm ci --offline --cache /tmp/npm-cache --logs-dir /tmp/npm-logs --ignore-scripts --no-audit --no-fund; npm run \"$NEXORA_TEST_SCRIPT\"";

export class NodeWorkerError extends Error {
  constructor(code, message) { super(message); this.name = "NodeWorkerError"; this.code = code; }
}

/**
 * Docker-backed disposable sandbox. The host-side source provider must materialize
 * only the requested immutable commit into the supplied empty directory.
 */
export function createDockerNodeSandbox({
  image,
  npmCacheDirectory,
  dockerBinary = "docker",
  spawnProcess = spawn,
  maxMemory = "1g",
  maxCpus = "1",
  maxPids = 128,
  maxLogBytes = MAX_LOG_BYTES
} = {}) {
  if (typeof image !== "string" || !(/^[a-zA-Z0-9][a-zA-Z0-9._/:@-]{0,180}@sha256:[a-f0-9]{64}$/.test(image) || /^sha256:[a-f0-9]{64}$/.test(image))) throw new Error("Runner image must be pinned by sha256 digest.");
  if (typeof npmCacheDirectory !== "string") throw new Error("A trusted pre-populated npm cache directory is required.");
  return Object.freeze({
    async run({ sourceDirectory, script, timeoutSeconds, onLog = () => {} }) {
      if (!SCRIPT_NAME.test(script)) throw new NodeWorkerError("INVALID_SCRIPT", "Node test script name is invalid.");
      const source = resolve(sourceDirectory);
      const info = await lstat(source);
      const cache = resolve(npmCacheDirectory);
      const cacheInfo = await lstat(cache);
      if (!info.isDirectory() || info.isSymbolicLink()) throw new NodeWorkerError("INVALID_SOURCE", "Source must be a real directory.");
      if (!cacheInfo.isDirectory() || cacheInfo.isSymbolicLink()) throw new NodeWorkerError("INVALID_NPM_CACHE", "npm cache must be a trusted real directory.");
      const containerName = "nexora-node-" + randomUUID();
      const args = [
        "run", "--rm", "--name", containerName, "--network=none", "--read-only",
        "--cap-drop=ALL", "--security-opt=no-new-privileges:true",
        "--pids-limit", String(maxPids), "--memory", maxMemory, "--cpus", maxCpus,
        "--user", "10001:10001",
        "--tmpfs", "/workspace:rw,nosuid,nodev,size=512m,uid=10001,gid=10001",
        "--tmpfs", "/tmp:rw,nosuid,nodev,size=128m,uid=10001,gid=10001",
        "--mount", `type=bind,src=${source},dst=/input,readonly`,
        "--mount", `type=bind,src=${cache},dst=/npm-cache,readonly`,
        "--env", `NEXORA_TEST_SCRIPT=${script}`,
        "--workdir", "/workspace",
        image, "sh", "-lc", FIXED_CONTAINER_SCRIPT
      ];
      return await new Promise((resolvePromise, reject) => {
        const child = spawnProcess(dockerBinary, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
        let outputBytes = 0, output = "", settled = false, timedOut = false;
        const append = (stream, chunk) => {
          const text = chunk.toString("utf8");
          const remaining = Math.max(0, maxLogBytes - outputBytes);
          const accepted = Buffer.from(text).subarray(0, remaining).toString("utf8");
          outputBytes += Buffer.byteLength(accepted);
          if (accepted) { output += accepted; try { onLog({ stream, text: accepted }); } catch {} }
        };
        child.stdout.on("data", chunk => append("stdout", chunk));
        child.stderr.on("data", chunk => append("stderr", chunk));
        const timer = setTimeout(() => { timedOut = true; child.kill("SIGTERM"); try { const killer = spawnProcess(dockerBinary, ["kill", containerName], { stdio: "ignore", windowsHide: true }); killer.once?.("error", () => {}); } catch {} }, timeoutSeconds * 1000);
        child.once("error", error => {
          if (settled) return; settled = true; clearTimeout(timer);
          reject(new NodeWorkerError("DOCKER_UNAVAILABLE", `Could not start isolated Docker runner: ${error.message}`));
        });
        child.once("close", (code, signal) => {
          if (settled) return; settled = true; clearTimeout(timer);
          resolvePromise({ exitCode: Number.isInteger(code) ? code : 128, signal, timedOut, output, truncated: outputBytes >= maxLogBytes });
        });
      });
    }
  });
}

export function createNodeWorker({
  worker,
  tenantId,
  scheduler,
  sourceProvider,
  sandbox,
  pollIntervalMs = 1500,
  onResult = () => {},
  onLog = () => {},
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
}) {
  if (!worker?.id || !tenantId || !scheduler || !sourceProvider?.materialize || !sandbox?.run) {
    throw new Error("Worker identity, scheduler, immutable source provider and sandbox are required.");
  }
  let stopped = false;
  let active = false;
  async function execute(job) {
    let directory;
    let leaseHeartbeat;
    try {
      if (job.template !== "node-test-v1") throw new NodeWorkerError("UNSUPPORTED_TEMPLATE", "This worker only accepts node-test-v1.");
      if (job.input?.packageManager !== "npm" || !SCRIPT_NAME.test(job.input?.script ?? "")) {
        throw new NodeWorkerError("INVALID_NODE_CONTRACT", "Node worker requires npm and an allowlisted script name.");
      }
      directory = await mkdtemp(join(tmpdir(), "nexora-node-job-"));
      leaseHeartbeat = setInterval(() => {
        scheduler.heartbeat({ workerId: worker.id, jobId: job.id, leaseToken: job.leaseToken })
          .catch(error => onResult({ jobId: job.id, status: "lease_heartbeat_failed", error: error.message }));
      }, 20000);
      await sourceProvider.materialize({
        repository: job.repository,
        ref: job.ref,
        commitSha: job.commitSha,
        destination: directory
      });
      const result = await sandbox.run({
        sourceDirectory: directory,
        script: job.input.script,
        timeoutSeconds: job.timeoutSeconds,
        onLog: entry => onLog({ jobId: job.id, ...entry })
      });
      const timedOut = result.timedOut === true;
      const exitCode = timedOut ? 124 : result.exitCode;
      const status = exitCode === 0 ? "succeeded" : "failed";
      const summary = timedOut ? "Execution exceeded its time limit." :
        (result.truncated ? "Execution finished; output was truncated. " : "") +
        (result.output ?? "").slice(-1800);
      const finished = await scheduler.finish({
        workerId: worker.id, jobId: job.id, leaseToken: job.leaseToken,
        outcome: { status, exitCode, summary }
      });
      onResult({ jobId: job.id, status, exitCode, timedOut });
      return finished;
    } catch (error) {
      const summary = `${error.code ?? "WORKER_ERROR"}: ${error.message}`.slice(0, 2000);
      try {
        return await scheduler.finish({
          workerId: worker.id, jobId: job.id, leaseToken: job.leaseToken,
          outcome: { status: "failed", exitCode: 1, summary }
        });
      } catch (finishError) {
        onResult({ jobId: job.id, status: "finish_failed", error: finishError.message });
        throw finishError;
      }
    } finally {
      if (leaseHeartbeat) clearInterval(leaseHeartbeat);
      if (directory) await rm(directory, { recursive: true, force: true });
    }
  }
  async function runOnce() {
    if (active || stopped) return null;
    active = true;
    try {
      await scheduler.heartbeatWorker({ worker, tenantId });
      const lease = await scheduler.leaseNext({ worker, tenantId });
      if (!lease) return null;
      return await execute(lease);
    } finally { active = false; }
  }
  async function start() {
    stopped = false;
    await scheduler.registerWorker({ worker, tenantId, capabilities: ["node-test-v1"], maxConcurrency: 1 });
    while (!stopped) {
      try { await runOnce(); }
      catch (error) { onResult({ status: "worker_error", error: error.message }); }
      if (!stopped) await sleep(pollIntervalMs);
    }
  }
  function stop() { stopped = true; }
  return Object.freeze({ start, stop, runOnce, get isRunning() { return active; } });
}
