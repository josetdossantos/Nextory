import test from "node:test";
import assert from "node:assert/strict";
import { createNativeExecutionHttpServer } from "../src/native-execution-server.js";

async function withServer(server, run) {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run(`http://127.0.0.1:${address.port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

function setup() {
  const calls = [];
  const scheduler = {
    enqueue: async value => { calls.push(["enqueue", value]); return { id: "job-created", status: "queued" }; },
    registerWorker: async value => { calls.push(["register", value]); return { id: value.worker.id, status: "online" }; },
    heartbeatWorker: async value => { calls.push(["worker-heartbeat", value]); return { status: "online" }; },
    leaseNext: async value => { calls.push(["lease", value]); return { id: "job-1", leaseToken: "one-time-token" }; },
    heartbeat: async value => { calls.push(["heartbeat", value]); return { status: "running" }; },
    finish: async value => { calls.push(["finish", value]); return { status: value.outcome.status }; }
  };
  const userIdentityProvider = { authenticate: async token => token === "user-token" ? { id: "user-1", tenantId: "tenant-trusted", active: true, roles: ["native:execute"] } : null };
  const workerIdentityProvider = { authenticate: async token => token === "worker-token" ? { id: "worker-bound", tenantId: "tenant-bound", active: true } : null };
  const server = createNativeExecutionHttpServer({ scheduler, userIdentityProvider, workerIdentityProvider, permissionManager: {} });
  return { server, calls };
}

test("native job endpoint derives actor and tenant from authenticated identity", async () => {
  const f = setup();
  await withServer(f.server, async base => {
    const response = await fetch(base + "/v1/native/jobs", {
      method: "POST",
      headers: { authorization: "Bearer user-token", "content-type": "application/json", "idempotency-key": "native-test-0001" },
      body: JSON.stringify({ tenantId: "attacker-tenant", actorId: "attacker", projectId: "project-1", repository: "josetdossantos/Nextory", ref: "feat/test", commitSha: "a".repeat(40), template: "node-test-v1", input: { packageManager: "npm", script: "test" } })
    });
    assert.equal(response.status, 202);
    const submitted = f.calls.find(x => x[0] === "enqueue")[1];
    assert.equal(submitted.actor.id, "user-1");
    assert.equal(submitted.actor.tenantId, "tenant-trusted");
    assert.equal(submitted.input.tenantId, "tenant-trusted");
    assert.equal(submitted.input.actorId, "user-1");
    assert.equal(submitted.input.idempotencyKey, "native-test-0001");
  });
});

test("worker registration ignores caller-supplied worker and tenant IDs", async () => {
  const f = setup();
  await withServer(f.server, async base => {
    const response = await fetch(base + "/v1/native/worker/register", {
      method: "POST", headers: { authorization: "Bearer worker-token", "content-type": "application/json" },
      body: JSON.stringify({ workerId: "attacker-worker", tenantId: "attacker-tenant" })
    });
    assert.equal(response.status, 200);
    const registration = f.calls.find(x => x[0] === "register")[1];
    assert.equal(registration.worker.id, "worker-bound");
    assert.equal(registration.tenantId, "tenant-bound");
    assert.deepEqual(registration.capabilities, ["node-test-v1"]);
  });
});

test("worker API rejects missing workload identity", async () => {
  const f = setup();
  await withServer(f.server, async base => {
    const response = await fetch(base + "/v1/native/worker/lease", { method: "POST" });
    assert.equal(response.status, 401);
  });
});

test("worker lease token is passed only to the authenticated worker", async () => {
  const f = setup();
  await withServer(f.server, async base => {
    const response = await fetch(base + "/v1/native/worker/lease", { method: "POST", headers: { authorization: "Bearer worker-token" } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.job.leaseToken, "one-time-token");
    assert.equal(f.calls.find(x => x[0] === "lease")[1].worker.id, "worker-bound");
  });
});
