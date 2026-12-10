import { spawn } from "node:child_process";

/**
 * Runs only pre-registered worker entrypoints in separate OS processes.
 * Cancellation and timeout terminate the child process, including workers
 * that ignore AbortSignal. This is a process boundary, not a container sandbox.
 */
export class IsolatedWorkerSupervisor {
  #workers;
  #maxOutputBytes;
  #workerEnv;
  constructor({ workers, maxOutputBytes = 1024 * 1024, workerEnv = {} }) {
    if (!workers || typeof workers !== "object" || !Object.keys(workers).length) {
      throw new TypeError("An explicit worker allowlist is required");
    }
    this.#workers = new Map(Object.entries(workers));
    this.#maxOutputBytes = maxOutputBytes;
    this.#workerEnv = Object.freeze({ ...workerEnv });
  }

  run(workerName, payload, { signal, timeoutMs = 30_000 } = {}) {
    const entry = this.#workers.get(workerName);
    if (!entry) return Promise.reject(Object.assign(new Error("Worker is not allowlisted"), { code:"WORKER_NOT_ALLOWED" }));
    if (signal?.aborted) return Promise.reject(Object.assign(new Error("Worker cancelled"), { code:"WORKER_ABORTED" }));
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) {
      return Promise.reject(new TypeError("A positive worker timeout is required"));
    }

    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [entry], {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
        detached: process.platform !== "win32",
        env: { PATH: process.env.PATH ?? "", NODE_ENV: "production", ...this.#workerEnv }
      });
      let stdout = "";
      let stderr = "";
      let settled = false;
      let abortCode = null;
      const finishError = (code, message) => {
        if (settled) return;
        abortCode = code;
        if (process.platform !== "win32" && child.pid) {
          try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
        } else {
          child.kill("SIGKILL");
        }
      };
      const onAbort = () => finishError("WORKER_ABORTED", "Worker cancelled");
      const timer = setTimeout(() => finishError("WORKER_TIMEOUT", "Worker timed out"), timeoutMs);
      signal?.addEventListener("abort", onAbort, { once:true });
      if (signal?.aborted) onAbort();

      child.stdout.on("data", chunk => {
        stdout += chunk.toString();
        if (Buffer.byteLength(stdout) > this.#maxOutputBytes) finishError("WORKER_OUTPUT_LIMIT", "Worker output limit exceeded");
      });
      child.stderr.on("data", chunk => {
        stderr += chunk.toString();
        if (Buffer.byteLength(stderr) > this.#maxOutputBytes) finishError("WORKER_OUTPUT_LIMIT", "Worker error output limit exceeded");
      });
      child.on("error", error => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(Object.assign(new Error("Worker process could not start"), { code:"WORKER_START_FAILED", cause:error }));
      });
      const cleanup = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      };
      child.on("close", code => {
        if (settled) return;
        settled = true;
        cleanup();
        if (abortCode) {
          reject(Object.assign(new Error(abortCode === "WORKER_ABORTED" ? "Worker cancelled" :
            abortCode === "WORKER_TIMEOUT" ? "Worker timed out" : "Worker output limit exceeded"), { code:abortCode }));
          return;
        }
        if (code !== 0) {
          reject(Object.assign(new Error("Worker failed"), { code:"WORKER_FAILED", exitCode:code }));
          return;
        }
        try { resolve(JSON.parse(stdout)); }
        catch { reject(Object.assign(new Error("Worker returned invalid JSON"), { code:"WORKER_INVALID_OUTPUT" })); }
      });
      child.stdin.end(JSON.stringify(payload ?? {}));
    });
  }

  adapter(workerName, options = {}) {
    return async ({ request, payload, signal }) =>
      this.run(workerName, { request, payload }, { ...options, signal });
  }
}
