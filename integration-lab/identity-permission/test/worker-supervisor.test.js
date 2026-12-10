import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { IsolatedWorkerSupervisor } from "../src/isolated-worker-supervisor.js";

const nonCooperative = fileURLToPath(new URL("./non-cooperative-worker.js", import.meta.url));
const echo = fileURLToPath(new URL("./echo-worker.js", import.meta.url));
const supervisor = new IsolatedWorkerSupervisor({
  workers: { "non-cooperative": nonCooperative, "echo": echo }
});

test("allowlisted isolated worker returns structured output", async () => {
  const result = await supervisor.run("echo", { request: { id:"op-1" } });
  assert.deepEqual(result, { accepted:true, requestId:"op-1" });
});

test("worker ignoring cancellation is terminated at process boundary", async () => {
  const controller = new AbortController();
  const pending = supervisor.run("non-cooperative", {}, { signal:controller.signal, timeoutMs:5000 });
  await new Promise(resolve => setTimeout(resolve, 150));
  controller.abort();
  await assert.rejects(pending, error => error.code === "WORKER_ABORTED");
});

test("worker ignoring cancellation is killed on timeout", async () => {
  await assert.rejects(
    supervisor.run("non-cooperative", {}, { timeoutMs:150 }),
    error => error.code === "WORKER_TIMEOUT"
  );
});

test("unregistered worker cannot be started", async () => {
  await assert.rejects(supervisor.run("arbitrary-path", {}), error => error.code === "WORKER_NOT_ALLOWED");
});
