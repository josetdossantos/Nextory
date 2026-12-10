import test from "node:test";
import assert from "node:assert/strict";
import { createAgentManager, AgentManagerError } from "../src/agent-manager.js";

function setup() {
  let clock = 1_000_000;
  const manager = createAgentManager({ now: () => clock, leaseMs: 10_000, heartbeatMs: 2_000, maxAttempts: 2 });
  return { manager, advance: ms => { clock += ms; } };
}

test("dispatches only tasks matching worker capabilities", () => {
  const { manager } = setup();
  manager.registerWorker({ workerId: "worker-godot", capabilities: ["test.run"] });
  manager.registerWorker({ workerId: "worker-android", capabilities: ["build.verify"] });
  manager.enqueueTask({ taskId: "task-001", type: "build.verify", projectId: "ninja-shobu", payload: {}, idempotencyKey: "verify-0001" });
  assert.equal(manager.claimTask({ workerId: "worker-godot" }), null);
  assert.equal(manager.claimTask({ workerId: "worker-android" }).taskId, "task-001");
});

test("prevents a worker from completing another worker's lease", () => {
  const { manager } = setup();
  manager.registerWorker({ workerId: "worker-one", capabilities: ["test.run"] });
  manager.enqueueTask({ taskId: "task-002", type: "test.run", projectId: "nexora", payload: {}, idempotencyKey: "test-run-002" });
  manager.claimTask({ workerId: "worker-one" });
  assert.throws(() => manager.finishTask({ workerId: "worker-two", taskId: "task-002", outcome: "succeeded" }),
    error => error instanceof AgentManagerError && error.code === "LEASE_NOT_OWNED");
});

test("requeues expired leases and fails after retry limit", () => {
  const { manager, advance } = setup();
  manager.registerWorker({ workerId: "worker-one", capabilities: ["test.run"] });
  manager.enqueueTask({ taskId: "task-003", type: "test.run", projectId: "nexora", payload: {}, idempotencyKey: "test-run-003" });
  manager.claimTask({ workerId: "worker-one" });
  advance(10_001);
  assert.equal(manager.getSnapshot().tasks[0].state, "queued");
  manager.claimTask({ workerId: "worker-one" });
  advance(10_001);
  assert.equal(manager.getSnapshot().tasks[0].state, "failed");
});

test("uses idempotency keys and rejects conflicting reuse", () => {
  const { manager } = setup();
  const input = { taskId: "task-004", type: "test.run", projectId: "nexora", payload: { suite: "unit" }, idempotencyKey: "idempotent-004" };
  const first = manager.enqueueTask(input);
  assert.equal(manager.enqueueTask({ ...input, taskId: "ignored-task" }).taskId, first.taskId);
  assert.throws(() => manager.enqueueTask({ ...input, payload: { suite: "integration" } }),
    error => error.code === "IDEMPOTENCY_CONFLICT");
});

test("marks workers offline when heartbeats stop", () => {
  const { manager, advance } = setup();
  manager.registerWorker({ workerId: "worker-one", capabilities: ["test.run"] });
  advance(6_001);
  assert.equal(manager.getSnapshot().workers[0].status, "offline");
  assert.throws(() => manager.claimTask({ workerId: "worker-one" }), /online/);
});

test("rejects arbitrary task types and malformed metadata", () => {
  const { manager } = setup();
  assert.throws(() => manager.enqueueTask({ taskId: "task-005", type: "shell.exec", projectId: "nexora", payload: {}, idempotencyKey: "unsafe-0005" }),
    error => error.code === "INVALID_TASK");
});
