import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createNodeWorker, createDockerNodeSandbox } from "../src/node-worker.js";

const job = {
  id: "job-123", template: "node-test-v1", repository: "example/project",
  commitSha: "a".repeat(40), timeoutSeconds: 120,
  input: { packageManager: "npm", script: "test" }, leaseToken: "opaque-lease-token"
};

function fixture({ lease = job, sandboxResult = { exitCode: 0, output: "ok" }, materializeError, sleep } = {}) {
  const calls = [], logs = [], results = [];
  const scheduler = {
    registerWorker: async x => calls.push(["register", x]),
    heartbeatWorker: async x => calls.push(["worker-heartbeat", x]),
    leaseNext: async x => { calls.push(["lease", x]); return lease; },
    heartbeat: async x => calls.push(["lease-heartbeat", x]),
    finish: async x => { calls.push(["finish", x]); return { jobId: x.jobId, status: x.outcome.status }; }
  };
  const sourceProvider = { materialize: async x => { calls.push(["materialize", x]); if (materializeError) throw materializeError; } };
  const sandbox = { run: async x => { calls.push(["sandbox", x]); return sandboxResult; } };
  const worker = createNodeWorker({ worker: { id: "node-worker-1" }, tenantId: "tenant-a", scheduler, sourceProvider, sandbox, onLog: x => logs.push(x), onResult: x => results.push(x), sleep });
  return { worker, calls, logs, results };
}

test("start registers the worker with only node-test-v1 capability", async () => {
  const f = fixture({ sleep: async () => f.worker.stop() });
  await f.worker.start();
  const registration = f.calls.find(x => x[0] === "register");
  assert.deepEqual(registration[1].capabilities, ["node-test-v1"]);
  assert.equal(registration[1].maxConcurrency, 1);
});

test("runOnce materializes the immutable commit and reports success", async () => {
  const f = fixture();
  const result = await f.worker.runOnce();
  assert.equal(result.status, "succeeded");
  assert.ok(f.calls.some(x => x[0] === "materialize" && x[1].commitSha === job.commitSha));
  assert.ok(f.calls.some(x => x[0] === "finish" && x[1].outcome.exitCode === 0));
});

test("worker refuses non-Node templates and never invokes sandbox", async () => {
  const f = fixture({ lease: { ...job, template: "android-debug-v1" } });
  await f.worker.runOnce();
  assert.equal(f.calls.some(x => x[0] === "sandbox"), false);
  assert.equal(f.calls.find(x => x[0] === "finish")[1].outcome.status, "failed");
});

test("materialization failure is reported as a failed job", async () => {
  const f = fixture({ materializeError: Object.assign(new Error("source unavailable"), { code: "SOURCE_UNAVAILABLE" }) });
  await f.worker.runOnce();
  assert.equal(f.calls.find(x => x[0] === "finish")[1].outcome.status, "failed");
});

test("sandbox timeout is converted to non-zero exit status", async () => {
  const f = fixture({ sandboxResult: { exitCode: 143, timedOut: true, output: "" } });
  await f.worker.runOnce();
  const outcome = f.calls.find(x => x[0] === "finish")[1].outcome;
  assert.equal(outcome.status, "failed");
  assert.equal(outcome.exitCode, 124);
});

test("Docker sandbox requires immutable image digest", () => {
  assert.throws(() => createDockerNodeSandbox({ image: "node:20" }), /pinned by sha256 digest/);
});

test("Docker sandbox applies network, filesystem, privilege and resource restrictions", async () => {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = () => {};
  let invoked;
  const fakeSpawn = (binary, args) => { invoked = { binary, args }; queueMicrotask(() => child.emit("close", 0, null)); return child; };
  const fs = await import("node:fs/promises");
  const os = await import("node:os");
  const directory = await fs.mkdtemp(os.tmpdir() + "/nexora-worker-test-");
  const cache = await fs.mkdtemp(os.tmpdir() + "/nexora-npm-cache-");
  const sandbox = createDockerNodeSandbox({ image: "registry.example/nexora/node@sha256:" + "b".repeat(64), npmCacheDirectory: cache, spawnProcess: fakeSpawn });
  try {
    const result = await sandbox.run({ sourceDirectory: directory, script: "test", timeoutSeconds: 30 });
    assert.equal(result.exitCode, 0);
    assert.ok(invoked.args.includes("--network=none"));
    assert.ok(invoked.args.includes("--read-only"));
    assert.ok(invoked.args.includes("--cap-drop=ALL"));
    assert.ok(invoked.args.includes("--pids-limit"));
    assert.ok(invoked.args.includes("10001:10001"));
    assert.ok(!invoked.args.some(x => x.includes("npm run ") && x.includes(";")));
  } finally { await fs.rm(directory, { recursive: true, force: true }); await fs.rm(cache, { recursive: true, force: true }); }
});
