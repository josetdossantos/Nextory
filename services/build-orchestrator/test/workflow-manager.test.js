import test from "node:test";
import assert from "node:assert/strict";
import { createWorkflowManager } from "../src/workflow-manager.js";

function setup({ roles = ["workflow:read", "workflow:logs:read"] } = {}) {
  const calls = [];
  const audit = [];
  const identityProvider = {
    authenticate: async token => token === "valid" ? { id: "operator-1", active: true, roles } : null
  };
  const github = {
    listWorkflows: async args => { calls.push(["workflows", args]); return { totalCount: 1, workflows: [{ id: 10, name: "Android APK" }] }; },
    listWorkflowRuns: async args => { calls.push(["runs", args]); return { totalCount: 1, runs: [{ id: 20, status: "queued" }] }; },
    getWorkflowRun: async args => { calls.push(["run", args]); return { id: args.runId, status: "queued" }; },
    listWorkflowJobs: async args => { calls.push(["jobs", args]); return { totalCount: 1, jobs: [{ id: 30, status: "queued", steps: [] }] }; },
    getWorkflowJobLogs: async args => { calls.push(["logs", args]); return { text: "safe output", truncated: false, originalLength: 11 }; }
  };
  const store = { recordAudit: async event => { audit.push(event); } };
  const permissionManager = { authorize: async ({ capability }) => ({ allow: roles.includes(capability) }) };
  const operationGateway = { execute: async ({ operation }) => operation() };
  return { manager: createWorkflowManager({ identityProvider, permissionManager, operationGateway, github, store }), calls, audit };
}

test("workflow catalog and runs require workflow:read and are audited", async () => {
  const f = setup();
  const workflows = await f.manager.listWorkflows({ credential: "valid", page: 2, perPage: 25 });
  assert.equal(workflows.workflows[0].id, 10);
  const runs = await f.manager.listWorkflowRuns({ credential: "valid", workflowId: 10, branch: "main", page: 1, perPage: 10 });
  assert.equal(runs.runs[0].id, 20);
  assert.deepEqual(f.calls[0], ["workflows", { page: 2, per_page: 25 }]);
  assert.deepEqual(f.calls[1], ["runs", { workflowId: 10, branch: "main", page: 1, per_page: 10 }]);
  assert.equal(f.audit.length, 2);
  assert.equal(f.audit[0].type, "workflow.catalog_read");
});

test("workflow read denies missing identity or missing role", async () => {
  const f = setup({ roles: ["build:request"] });
  await assert.rejects(f.manager.listWorkflows({ credential: "invalid" }), error => error.status === 401);
  await assert.rejects(f.manager.listWorkflows({ credential: "valid" }), error => error.status === 403);
});

test("workflow job logs require a separate permission", async () => {
  const f = setup({ roles: ["workflow:read"] });
  await assert.rejects(f.manager.getWorkflowJobLogs({ credential: "valid", jobId: 30 }), error => error.status === 403);
  assert.equal(f.calls.length, 0);
});

test("workflow logs are fetched and access is audited only with log permission", async () => {
  const f = setup();
  const result = await f.manager.getWorkflowJobLogs({ credential: "valid", jobId: 30 });
  assert.equal(result.text, "safe output");
  assert.equal(f.calls[0][0], "logs");
  assert.equal(f.audit[0].type, "workflow.logs_read");
});

test("workflow log response redacts credentials and truncates oversized output", async () => {
  const f = setup();
  f.manager = createWorkflowManager({
    identityProvider: { authenticate: async () => ({ id: "operator-1", active: true, roles: ["workflow:logs:read"] }) },
    permissionManager: { authorize: async () => ({ allow: true }) },
    operationGateway: { execute: async ({ operation }) => operation() },
    github: { getWorkflowJobLogs: async () => ({ text: "Authorization: Bearer abcdefghijklmnop ghp_abcdefghijklmnopqrstuvwxyz1234567890 " + "x".repeat(1200) }) },
    store: { recordAudit: async event => f.audit.push(event) },
    maxLogChars: 1000
  });
  const result = await f.manager.getWorkflowJobLogs({ credential: "valid", jobId: 30 });
  assert.match(result.text, /Authorization: Bearer \[REDACTED\]/);
  assert.match(result.text, /\[REDACTED_GITHUB_TOKEN\]/);
  assert.equal(result.truncated, true);
  assert.equal(result.text.length, 1000);
});

test("Permission Manager can deny an identity that has the OIDC role", async () => {
  const f = setup();
  f.manager = createWorkflowManager({
    identityProvider: { authenticate: async () => ({ id: "operator-1", active: true, roles: ["workflow:read"] }) },
    permissionManager: { authorize: async () => ({ allow: false }) },
    operationGateway: { execute: async ({ operation }) => operation() },
    github: { listWorkflows: async () => { throw new Error("GitHub must not be called"); } },
    store: { recordAudit: async () => {} }
  });
  await assert.rejects(f.manager.listWorkflows({ credential: "valid" }), error => error.status === 403);
});

test("workflow IDs and pagination are validated before GitHub access", async () => {
  const f = setup();
  await assert.rejects(f.manager.getWorkflowRun({ credential: "valid", runId: 0 }));
  await assert.rejects(f.manager.listWorkflows({ credential: "valid", page: 0 }));
  assert.equal(f.calls.length, 0);
});
