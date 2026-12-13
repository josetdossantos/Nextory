import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const NODE_TEMPLATE = "node-test-v1";
const IMAGE_DIGEST = /^[^\\s@]+@sha256:[a-f0-9]{64}$/i;
const SAFE_SCRIPT = /^[a-zA-Z0-9:_-]{1,80}$/;
const text = (value, name) => {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(name + " is required");
  return value;
};
const tail = value => String(value ?? "").slice(-65536);

export function createDockerNodeSandbox({ image, spawnProcess = spawn } = {}) {
  if (typeof image !== "string" || !IMAGE_DIGEST.test(image)) {
    throw new TypeError("Docker image must be pinned by sha256 digest");
  }
  return {
    async run({ sourceDirectory, script = "test", timeoutSeconds = 120 } = {}) {
      text(sourceDirectory, "sourceDirectory");
      if (!SAFE_SCRIPT.test(script)) throw new TypeError("Invalid npm script name");
      if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > 900) {
        throw new RangeError("timeoutSeconds must be between 1 and 900");
      }
      const args = [
        "run", "--rm", "--network=none", "--read-only", "--cap-drop=ALL",
        "--security-opt=no-new-privileges", "--pids-limit=128", "--memory=512m",
        "--cpus=1", "--user=10001:10001", "--tmpfs", "/tmp:rw,noexec,nosuid,size=64m",
        "--mount", "type=bind,src=" + sourceDirectory + ",dst=/workspace,readonly",
        "--workdir=/workspace", image, "npm", "run", script
      ];
      return await new Promise((resolve, reject) => {
        let stdout = "", stderr = "", timedOut = false, settled = false, timer, killTimer;
        const finish = (error, value) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer); clearTimeout(killTimer);
          error ? reject(error) : resolve(value);
        };
        let child;
        try {
          child = spawnProcess("docker", args, {
            shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"]
          });
        } catch (error) { finish(error); return; }
        child.stdout?.on("data", chunk => { stdout = tail(stdout + chunk); });
        child.stderr?.on("data", chunk => { stderr = tail(stderr + chunk); });
        child.once("error", error => finish(error));
        child.once("close", (code, signal) => finish(null, {
          exitCode: timedOut ? 124 : (Number.isInteger(code) ? code : 1),
          timedOut, signal: signal ?? null,
          output: tail([stdout, stderr].filter(Boolean).join("\\n"))
        }));
        timer = setTimeout(() => {
          timedOut = true;
          child.kill("SIGTERM");
          killTimer = setTimeout(() => child.kill("SIGKILL"), 1500);
        }, timeoutSeconds * 1000);
        timer.unref?.();
      });
    }
  };
}

export function createNodeWorker({
  worker, tenantId, scheduler, sourceProvider, sandbox,
  onLog = () => {}, onResult = () => {}, heartbeatIntervalMs = 15000
} = {}) {
  if (!worker || typeof worker.id !== "string" || !worker.id) throw new TypeError("worker.id is required");
  text(tenantId, "tenantId");
  for (const [name, service] of Object.entries({ scheduler, sourceProvider, sandbox })) {
    if (!service || typeof service !== "object") throw new TypeError(name + " is required");
  }
  for (const method of ["registerWorker", "heartbeatWorker", "leaseNext", "heartbeat", "finish"]) {
    if (typeof scheduler[method] !== "function") throw new TypeError("scheduler." + method + " is required");
  }
  if (typeof sourceProvider.materialize !== "function" || typeof sandbox.run !== "function") {
    throw new TypeError("sourceProvider.materialize and sandbox.run are required");
  }
  let registered = false;
  async function register() {
    if (registered) return;
    await scheduler.registerWorker({ workerId: worker.id, tenantId, kind: "node" });
    registered = true;
  }
  async function runOnce() {
    await register();
    await scheduler.heartbeatWorker({ workerId: worker.id, tenantId });
    const lease = await scheduler.leaseNext({ workerId: worker.id, tenantId, template: NODE_TEMPLATE });
    if (!lease) return { status: "idle" };
    const startedAt = Date.now();
    let heartbeatTimer, outcome;
    try {
      if (lease.template !== NODE_TEMPLATE) {
        outcome = { status: "failed", exitCode: 1, errorCode: "UNSUPPORTED_TEMPLATE" };
      } else if (!/^[a-f0-9]{40}$/i.test(lease.commitSha ?? "")) {
        outcome = { status: "failed", exitCode: 1, errorCode: "INVALID_COMMIT_SHA" };
      } else {
        heartbeatTimer = setInterval(() => {
          scheduler.heartbeat({
            workerId: worker.id, tenantId, jobId: lease.id, leaseToken: lease.leaseToken
          }).catch(error => onLog({
            level: "warn", event: "lease_heartbeat_failed", jobId: lease.id,
            message: String(error?.message ?? "heartbeat failed")
          }));
        }, heartbeatIntervalMs);
        heartbeatTimer.unref?.();
        const materialized = await sourceProvider.materialize({
          repository: lease.repository, commitSha: lease.commitSha,
          tenantId, jobId: lease.id
        });
        const sourceDirectory = typeof materialized === "string"
          ? materialized : materialized?.sourceDirectory ?? materialized?.path;
        if (!sourceDirectory) throw Object.assign(new Error("No materialized source directory"), { code: "SOURCE_UNAVAILABLE" });
        const run = await sandbox.run({
          sourceDirectory, script: lease.input?.script ?? "test",
          timeoutSeconds: lease.timeoutSeconds ?? 120,
          packageManager: lease.input?.packageManager ?? "npm"
        });
        const exitCode = run?.timedOut ? 124 : (Number.isInteger(run?.exitCode) ? run.exitCode : 1);
        outcome = {
          status: exitCode === 0 ? "succeeded" : "failed",
          exitCode, output: tail(run?.output), durationMs: Date.now() - startedAt,
          ...(run?.timedOut ? { errorCode: "TIMEOUT" } : {})
        };
      }
    } catch (error) {
      outcome = {
        status: "failed", exitCode: 1,
        errorCode: typeof error?.code === "string" ? error.code : "WORKER_EXECUTION_FAILED",
        durationMs: Date.now() - startedAt
      };
      onLog({ level: "error", event: "job_failed", jobId: lease.id, errorCode: outcome.errorCode });
    } finally {
      clearInterval(heartbeatTimer);
    }
    const schedulerResult = await scheduler.finish({
      workerId: worker.id, tenantId, jobId: lease.id,
      leaseToken: lease.leaseToken, outcome
    });
    const result = { ...outcome, jobId: lease.id, schedulerResult };
    onResult(result);
    return result;
  }
  async function start({ signal } = {}) {
    await register();
    while (!signal?.aborted) {
      const result = await runOnce();
      if (result.status === "idle") await delay(1000, undefined, { signal }).catch(() => {});
    }
  }
  return Object.freeze({ register, runOnce, start });
}
