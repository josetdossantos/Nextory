import test from "node:test";
import assert from "node:assert/strict";
import { createOrchestratorHttpServer } from "../src/server.js";

async function withServer(server, run) {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run(`http://127.0.0.1:${address.port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("read-only workflow routes call the corresponding manager operations", async () => {
  const calls = [];
  const orchestrator = {
    listWorkflows: async args => { calls.push(["workflows", args]); return { workflows: [] }; },
    listWorkflowRuns: async args => { calls.push(["runs", args]); return { runs: [] }; },
    getWorkflowRun: async args => { calls.push(["run", args]); return { id: args.runId }; },
    listWorkflowJobs: async args => { calls.push(["jobs", args]); return { jobs: [] }; },
    getWorkflowJobLogs: async args => { calls.push(["logs", args]); return { text: "log" }; }
  };
  await withServer(createOrchestratorHttpServer(orchestrator), async base => {
    const headers = { authorization: "Bearer test-token" };
    assert.equal((await fetch(base + "/v1/workflows?page=2&perPage=25", { headers })).status, 200);
    assert.equal((await fetch(base + "/v1/workflow-runs?workflowId=10&branch=main", { headers })).status, 200);
    assert.equal((await fetch(base + "/v1/workflow-runs/20", { headers })).status, 200);
    assert.equal((await fetch(base + "/v1/workflow-runs/20/jobs", { headers })).status, 200);
    assert.equal((await fetch(base + "/v1/workflow-jobs/30/logs", { headers })).status, 200);
  });
  assert.deepEqual(calls.map(x => x[0]), ["workflows", "runs", "run", "jobs", "logs"]);
  assert.equal(calls[0][1].page, 2);
  assert.equal(calls[0][1].perPage, 25);
  assert.equal(calls[1][1].workflowId, 10);
  assert.equal(calls[1][1].branch, "main");
  assert.equal(calls[4][1].jobId, 30);
});
