const TASK_TYPES = new Set(["build.monitor", "build.diagnose", "build.verify", "test.run", "report.generate"]);
const TASK_STATES = new Set(["queued", "leased", "succeeded", "failed", "cancelled"]);

export class AgentManagerError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "AgentManagerError";
    this.code = code;
    this.status = status;
  }
}

const clone = value => structuredClone(value);
const validId = value => typeof value === "string" && /^[a-zA-Z0-9._:-]{3,128}$/.test(value);

export function createAgentManager({ now = () => Date.now(), leaseMs = 60_000, heartbeatMs = 15_000, maxAttempts = 3 } = {}) {
  if (!Number.isSafeInteger(leaseMs) || leaseMs < 5_000 ||
      !Number.isSafeInteger(heartbeatMs) || heartbeatMs < 1_000 ||
      heartbeatMs >= leaseMs ||
      !Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
    throw new TypeError("Invalid agent manager timing or retry configuration.");
  }

  const workers = new Map();
  const tasks = new Map();
  const idempotency = new Map();

  function expireWorkers() {
    const timestamp = now();
    for (const worker of workers.values()) {
      if (worker.status === "online" && timestamp - worker.lastSeenAt > heartbeatMs * 3) worker.status = "offline";
    }
  }

  function recoverExpiredLeases() {
    const timestamp = now();
    for (const task of tasks.values()) {
      if (task.state === "leased" && task.leaseExpiresAt <= timestamp) {
        task.workerId = null;
        task.leaseExpiresAt = null;
        task.state = task.attempts >= maxAttempts ? "failed" : "queued";
        task.updatedAt = timestamp;
        task.lastError = "WORKER_LEASE_EXPIRED";
      }
    }
  }

  function registerWorker({ workerId, capabilities, labels = [] }) {
    if (!validId(workerId) || !Array.isArray(capabilities) || capabilities.length === 0 ||
        capabilities.some(item => !TASK_TYPES.has(item)) || new Set(capabilities).size !== capabilities.length ||
        !Array.isArray(labels) || labels.some(item => typeof item !== "string" || item.length > 64)) {
      throw new AgentManagerError("INVALID_WORKER", "Worker identity, capabilities or labels are invalid.");
    }
    const previous = workers.get(workerId);
    const worker = { workerId, capabilities: [...capabilities], labels: [...new Set(labels)], status: "online",
      registeredAt: previous?.registeredAt ?? now(), lastSeenAt: now() };
    workers.set(workerId, worker);
    return clone(worker);
  }

  function heartbeat({ workerId }) {
    expireWorkers();
    const worker = workers.get(workerId);
    if (!worker || worker.status !== "online") throw new AgentManagerError("WORKER_NOT_ONLINE", "Worker is not registered as online.", 409);
    worker.lastSeenAt = now();
    return clone(worker);
  }

  function enqueueTask({ taskId, type, projectId, payload, idempotencyKey }) {
    if (!validId(taskId) || !TASK_TYPES.has(type) || !validId(projectId) ||
        !payload || typeof payload !== "object" || Array.isArray(payload) ||
        typeof idempotencyKey !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      throw new AgentManagerError("INVALID_TASK", "Task metadata is invalid.");
    }
    const fingerprint = JSON.stringify({ type, projectId, payload });
    const previous = idempotency.get(idempotencyKey);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new AgentManagerError("IDEMPOTENCY_CONFLICT", "Idempotency key belongs to a different task.", 409);
      return clone(tasks.get(previous.taskId));
    }
    if (tasks.has(taskId)) throw new AgentManagerError("TASK_EXISTS", "Task ID already exists.", 409);
    const timestamp = now();
    const task = { taskId, type, projectId, payload: clone(payload), state: "queued", attempts: 0, workerId: null,
      createdAt: timestamp, updatedAt: timestamp, leaseExpiresAt: null, lastError: null };
    tasks.set(taskId, task);
    idempotency.set(idempotencyKey, { fingerprint, taskId });
    return clone(task);
  }

  function claimTask({ workerId }) {
    expireWorkers();
    recoverExpiredLeases();
    const worker = workers.get(workerId);
    if (!worker || worker.status !== "online") throw new AgentManagerError("WORKER_NOT_ONLINE", "Worker must be online to claim tasks.", 409);
    const task = [...tasks.values()].filter(item => item.state === "queued" && worker.capabilities.includes(item.type))
      .sort((a, b) => a.createdAt - b.createdAt || a.taskId.localeCompare(b.taskId))[0];
    if (!task) return null;
    const timestamp = now();
    task.state = "leased"; task.workerId = workerId; task.attempts += 1;
    task.leaseExpiresAt = timestamp + leaseMs; task.updatedAt = timestamp; worker.lastSeenAt = timestamp;
    return clone(task);
  }

  function renewLease({ workerId, taskId }) {
    const task = tasks.get(taskId);
    if (!task || task.state !== "leased" || task.workerId !== workerId) throw new AgentManagerError("LEASE_NOT_OWNED", "Worker does not own an active task lease.", 409);
    const timestamp = now();
    if (task.leaseExpiresAt <= timestamp) {
      recoverExpiredLeases();
      throw new AgentManagerError("LEASE_EXPIRED", "Task lease has expired.", 409);
    }
    task.leaseExpiresAt = timestamp + leaseMs; task.updatedAt = timestamp;
    const worker = workers.get(workerId);
    if (worker) worker.lastSeenAt = timestamp;
    return clone(task);
  }

  function finishTask({ workerId, taskId, outcome, errorCode = null }) {
    const task = tasks.get(taskId);
    if (!task || task.state !== "leased" || task.workerId !== workerId) throw new AgentManagerError("LEASE_NOT_OWNED", "Worker does not own this task.", 409);
    if (!["succeeded", "failed"].includes(outcome)) throw new AgentManagerError("INVALID_OUTCOME", "Task outcome must be succeeded or failed.");
    const timestamp = now();
    if (task.leaseExpiresAt <= timestamp) {
      recoverExpiredLeases();
      throw new AgentManagerError("LEASE_EXPIRED", "Task lease has expired.", 409);
    }
    task.state = outcome === "succeeded" ? "succeeded" : task.attempts >= maxAttempts ? "failed" : "queued";
    task.lastError = outcome === "failed" ? (typeof errorCode === "string" ? errorCode.slice(0, 100) : "WORKER_FAILED") : null;
    task.workerId = null; task.leaseExpiresAt = null; task.updatedAt = timestamp;
    return clone(task);
  }

  function getSnapshot() {
    expireWorkers(); recoverExpiredLeases();
    const counts = Object.fromEntries([...TASK_STATES].map(state => [state, 0]));
    for (const task of tasks.values()) counts[task.state] += 1;
    return { workers: [...workers.values()].map(clone), tasks: [...tasks.values()].map(clone), counts, generatedAt: now() };
  }

  return Object.freeze({ registerWorker, heartbeat, enqueueTask, claimTask, renewLease, finishTask, getSnapshot });
}
