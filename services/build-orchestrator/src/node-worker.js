import { spawn } from "node:child_process";
import { realpath, stat } from "node:fs/promises";
import path from "node:path";

const MAX_OUTPUT_BYTES = 1024 * 1024;
const NODE_TEMPLATE = "node-test-v1";
const DEFAULT_TIMEOUT_SECONDS = 300;

function safeText(value, max = 2000) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, max);
}

function validCommitSha(value) {
  return typeof value === "string" && /^[a-f0-9]{40}$/i.test(value);
}

function validateJob(job) {
  if (!job || typeof job !== "object") return "Scheduler returned an invalid job.";
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(String(job.id ?? ""))) return "Job id is invalid.";
  if (job.template !== NODE_TEMPLATE) return "Worker does not support this job template.";
  if (typeof job.repository !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(job.repository)) return "Repository identifier is invalid.";
  if (!validCommitSha(job.commitSha)) return "Commit SHA must identify an immutable 40-character commit.";
  if (typeof job.leaseToken !== "string" || job.leaseToken.length < 8 || job.leaseToken.length > 512) return "Lease token is invalid.";
  const input = job.input ?? {};
  if (input.packageManager !== "npm") return "Only the npm package manager is supported by this worker.";
  if (typeof input.script !== "string" || !/^[A-Za-z0-9:_-]{1,64}$/.test(input.script)) return "The requested npm script name is invalid.";
  const timeout = Number(job.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS);
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 3600) return "Job timeout must be between 1 and 3600 seconds.";
  return null;
}

function boundedOutput(parts) {
  const joined = parts.join("");
  return joined.length > MAX_OUTPUT_BYTES
    ? joined.slice(0, MAX_OUTPUT_BYTES) + "\n[output truncated]"
    : joined;
}

/**
 * Creates a single-lease Node.js worker.
 *
 * The scheduler is responsible for authenticated leasing and lease ownership.
 * The source provider must materialize the exact immutable commit; the sandbox
 * must execute untrusted project code in an isolated environment.
 */
export function createNodeWorker({
  worker,
  tenantId,
  scheduler,
  sourceProvider,
  sandbox,
  onLog = () => {},
  onResult = () => {}
} = {}) {
  if (!worker || typeof worker.id !== "string" || !worker.id.trim()) throw new TypeError("worker.id is required");
  if (typeof tenantId !== "string" || !tenantId.trim()) throw new TypeError("tenantId is required");
  for (const method of ["leaseNext", "finish"]) {
    if (typeof scheduler?.[method] !== "function") throw new TypeError(`scheduler.${method} is required`);
  }
  if (typeof sourceProvider?.materialize !== "function") throw new TypeError("sourceProvider.materialize is required");
  if (typeof sandbox?.run !== "function") throw new TypeError("sandbox.run is required");

  async function finish(job, outcome) {
    const safeOutcome = {
      status: outcome.status,
      exitCode: Number.isInteger(outcome.exitCode) ? outcome.exitCode : 1,
      timedOut: Boolean(outcome.timedOut),
      output: safeText(outcome.output, MAX_OUTPUT_BYTES)
    };
    const receipt = await scheduler.finish({
      jobId: job.id,
      leaseToken: job.leaseToken,
      outcome: safeOutcome
    });
    const result = { jobId: job.id, ...safeOutcome, receipt };
    try { onResult(result); } catch { /* observers must not change job state */ }
    return result;
  }

  return {
    async runOnce() {
      if (typeof scheduler.registerWorker === "function") {
        await scheduler.registerWorker({ workerId: worker.id, tenantId, capabilities: [NODE_TEMPLATE] });
      }
      if (typeof scheduler.heartbeatWorker === "function") {
        await scheduler.heartbeatWorker({ workerId: worker.id, tenantId });
      }

      const job = await scheduler.leaseNext({
        workerId: worker.id,
        tenantId,
        capabilities: [NODE_TEMPLATE]
      });
      if (!job) return { status: "idle" };

      const invalidReason = validateJob(job);
      if (invalidReason) {
        try { onLog({ jobId: job.id, level: "error", message: invalidReason }); } catch {}
        return finish(job, { status: "failed", exitCode: 1, output: invalidReason });
      }

      let materialized;
      try {
        materialized = await sourceProvider.materialize({
          repository: job.repository,
          commitSha: job.commitSha,
          jobId: job.id,
          tenantId
        });
      } catch (error) {
        const message = safeText(error?.code || error?.message || "Source materialization failed.");
        return finish(job, { status: "failed", exitCode: 1, output: message });
      }

      try {
        const run = await sandbox.run({
          sourceDirectory: materialized?.sourceDirectory ?? materialized?.path,
          repository: job.repository,
          commitSha: job.commitSha,
          packageManager: job.input.packageManager,
          script: job.input.script,
          timeoutSeconds: Number(job.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS)
        });
        const timedOut = Boolean(run?.timedOut);
        const exitCode = timedOut ? 124 : Number.isInteger(run?.exitCode) ? run.exitCode : 1;
        return finish(job, {
          status: exitCode === 0 ? "succeeded" : "failed",
          exitCode,
          timedOut,
          output: safeText(run?.output ?? "")
        });
      } catch (error) {
        const message = safeText(error?.code || error?.message || "Sandbox execution failed.");
        return finish(job, { status: "failed", exitCode: 1, output: message });
      }
    }
  };
}

/**
 * Docker-backed sandbox for Node test jobs. The image must be pinned by digest;
 * the container has no network, is read-only, drops Linux capabilities, runs
 * unprivileged, and receives only the selected source directory as a read-only
 * bind mount. The caller remains responsible for materializing trusted source.
 */
export function createDockerNodeSandbox({
  image,
  spawnProcess = spawn,
  memory = "512m",
  cpus = "1",
  pidsLimit = "64",
  outputLimitBytes = MAX_OUTPUT_BYTES
} = {}) {
  if (typeof image !== "string" || !/^[A-Za-z0-9._/:+-]+@sha256:[a-f0-9]{64}$/i.test(image)) {
    throw new TypeError("Docker image must be pinned by sha256 digest");
  }
  if (typeof spawnProcess !== "function") throw new TypeError("spawnProcess must be a function");
  if (!/^[1-9][0-9]*[mMgG]$/.test(memory)) throw new TypeError("Invalid memory limit");
  if (!/^[0-9]+(?:\.[0-9]+)?$/.test(cpus)) throw new TypeError("Invalid CPU limit");
  if (!/^[1-9][0-9]*$/.test(String(pidsLimit))) throw new TypeError("Invalid PID limit");

  return {
    async run({ sourceDirectory, script, packageManager = "npm", timeoutSeconds = DEFAULT_TIMEOUT_SECONDS } = {}) {
      if (packageManager !== "npm") throw new TypeError("Unsupported package manager");
      if (typeof script !== "string" || !/^[A-Za-z0-9:_-]{1,64}$/.test(script)) throw new TypeError("Invalid npm script");
      if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > 3600) throw new TypeError("Invalid timeout");
      if (typeof sourceDirectory !== "string" || !path.isAbsolute(sourceDirectory)) throw new TypeError("An absolute materialized source directory is required");

      const resolved = await realpath(sourceDirectory);
      const info = await stat(resolved);
      if (!info.isDirectory()) throw new TypeError("Materialized source path must be a directory");

      const args = [
        "run", "--rm",
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--pids-limit", String(pidsLimit),
        "--memory", memory,
        "--cpus", cpus,
        "--user", "10001:10001",
        "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=64m",
        "--mount", `type=bind,src=${resolved},dst=/workspace,readonly`,
        "--workdir=/workspace",
        image,
        "npm", "run", script
      ];

      return new Promise((resolve, reject) => {
        let child;
        let settled = false;
        let timedOut = false;
        let outputBytes = 0;
        const chunks = [];
        const append = chunk => {
          if (outputBytes >= outputLimitBytes) return;
          const text = Buffer.from(chunk).toString("utf8");
          const remaining = outputLimitBytes - outputBytes;
          const accepted = text.slice(0, remaining);
          chunks.push(accepted);
          outputBytes += Buffer.byteLength(accepted, "utf8");
        };
        let timer;
        const settle = (error, result) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (error) reject(error);
          else resolve({ ...result, output: boundedOutput(chunks) });
        };

        try {
          child = spawnProcess("docker", args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
        } catch (error) {
          settle(error);
          return;
        }
        child.stdout?.on("data", append);
        child.stderr?.on("data", append);
        child.once("error", error => settle(error));
        child.once("close", (code, signal) => {
          const exitCode = timedOut ? 124 : Number.isInteger(code) ? code : signal ? 1 : 1;
          settle(null, { exitCode, timedOut, signal: signal ?? null });
        });

        timer = setTimeout(() => {
          timedOut = true;
          try { child.kill("SIGKILL"); } catch {}
          // A process implementation should emit close after kill. This fallback
          // prevents a stuck adapter from retaining the worker indefinitely.
          setTimeout(() => settle(null, { exitCode: 124, timedOut: true, signal: "SIGKILL" }), 1000).unref?.();
        }, timeoutSeconds * 1000);
        timer.unref?.();
      });
    }
  };
}
