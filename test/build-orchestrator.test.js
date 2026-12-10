import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHandler, loadConfig } from '../services/build-orchestrator/src/server.mjs';

const secret = 'test-secret-that-is-at-least-thirty-two-characters';
const now = Math.floor(Date.now() / 1000);
function token(subject = 'test-user') {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ sub: subject, iss: 'nexora-test-issuer', aud: 'nexora-build-orchestrator', iat: now, exp: now + 300 });
  const unsigned = header + '.' + payload;
  return unsigned + '.' + createHmac('sha256', secret).update(unsigned).digest('base64url');
}
async function withServer(handler, run) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try { await run(`http://127.0.0.1:${address.port}`); }
  finally { await new Promise((resolve) => server.close(resolve)); }
}
function harness(overrides = {}) {
  const records = new Map();
  const calls = { dispatch: [], branch: [] };
  const store = {
    async findByIdempotency(owner, key) {
      return [...records.values()].find((item) => item.owner_sub === owner && item.idempotency_key === key) ?? null;
    },
    async insertOrGet(record) {
      const previous = [...records.values()].find((item) => item.owner_sub === record.owner_sub && item.idempotency_key === record.idempotency_key);
      if (previous) return { record: previous, inserted: false };
      records.set(record.request_id, { ...record });
      return { record: records.get(record.request_id), inserted: true };
    },
    async update(id, owner, patch) {
      const row = records.get(id);
      if (!row || row.owner_sub !== owner) return null;
      Object.assign(row, patch);
      return row;
    },
    async get(id, owner) {
      const row = records.get(id);
      return row?.owner_sub === owner ? row : null;
    },
    ...overrides.store
  };
  const github = {
    async getBranchHead(branch) { calls.branch.push(branch); return 'a'.repeat(40); },
    async dispatchWorkflow(args) { calls.dispatch.push(args); },
    async findRun() { return null; },
    ...overrides.github
  };
  const handler = createHandler({
    config: { authSecret: secret, authIssuer: 'nexora-test-issuer', allowedOrigins: [] },
    store, github,
    ...overrides.dependencies
  });
  return { handler, records, calls };
}
const validRequest = (overrides = {}) => ({
  projectId: 'ninja-shobu-godot',
  branch: 'feat/ninja-shobu-next-architecture',
  commitSha: 'a'.repeat(40),
  target: 'android-debug',
  idempotencyKey: 'test-idempotency-key-0001',
  consentReceipt: { approved: true, action: 'remote_build', projectId: 'ninja-shobu-godot', commitSha: 'a'.repeat(40), target: 'android-debug', acceptedAt: new Date().toISOString() },
  ...overrides
});

test('health endpoint is public and reports the orchestrator service', async () => {
  const { handler } = harness();
  await withServer(handler, async (base) => {
    const response = await fetch(base + '/healthz');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).service, 'nexora-build-orchestrator');
  });
});

test('build submission requires an authenticated user', async () => {
  const { handler } = harness();
  await withServer(handler, async (base) => {
    const response = await fetch(base + '/v1/build-requests', { method: 'POST', body: '{}' });
    assert.equal(response.status, 401);
  });
});

test('build submission dispatches only an explicitly approved pinned project', async () => {
  const { handler, calls, records } = harness();
  await withServer(handler, async (base) => {
    const response = await fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest())
    });
    const result = await response.json();
    assert.equal(response.status, 202);
    assert.equal(result.dispatchStatus, 'dispatched');
    assert.equal(calls.dispatch.length, 1);
    assert.equal(calls.dispatch[0].commitSha, 'a'.repeat(40));
    assert.equal(records.get(result.requestId).owner_sub, 'test-user');
  });
});

test('repeated idempotency keys reuse the prior request without a second dispatch', async () => {
  const { handler, calls } = harness();
  await withServer(handler, async (base) => {
    const submit = () => fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest())
    });
    const first = await submit();
    const second = await submit();
    const firstBody = await first.json();
    const secondBody = await second.json();
    assert.equal(first.status, 202);
    assert.equal(second.status, 200);
    assert.equal(secondBody.reused, true);
    assert.equal(firstBody.requestId, secondBody.requestId);
    assert.equal(calls.dispatch.length, 1);
  });
});

test('disallowed branches and missing consent are rejected before dispatch', async () => {
  const { handler, calls } = harness();
  await withServer(handler, async (base) => {
    const submit = async (body) => fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const branch = await submit(validRequest({ branch: 'main' }));
    const consent = await submit(validRequest({ idempotencyKey: 'another-idempotency-key-001', consentReceipt: null }));
    assert.equal(branch.status, 400);
    assert.equal(consent.status, 403);
    assert.equal(calls.dispatch.length, 0);
  });
});

test('a request is visible only to its authenticated owner', async () => {
  const { handler } = harness();
  await withServer(handler, async (base) => {
    const created = await fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token('owner-a'), 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest())
    });
    const { requestId } = await created.json();
    const response = await fetch(base + '/v1/build-requests/' + requestId, {
      headers: { Authorization: 'Bearer ' + token('owner-b') }
    });
    assert.equal(response.status, 404);
  });
});

test('configuration rejects weak or missing backend secrets', () => {
  assert.throws(() => loadConfig({}), /missing_env/);
  assert.throws(() => loadConfig({
    NEXORA_AUTH_SECRET: 'short', NEXORA_AUTH_ISSUER: 'nexora-test-issuer', GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: 'key',
    GITHUB_INSTALLATION_ID: '2', SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'secret'
  }), /at_least_32/);
});


test('idempotency keys are scoped to the authenticated user', async () => {
  const { handler, calls } = harness();
  await withServer(handler, async (base) => {
    const submit = (subject) => fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(subject), 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest())
    });
    const owner = await submit('owner-one');
    const other = await submit('owner-two');
    const ownerBody = await owner.json();
    const otherBody = await other.json();
    assert.equal(owner.status, 202);
    assert.equal(other.status, 202);
    assert.notEqual(ownerBody.requestId, otherBody.requestId);
    assert.equal(calls.dispatch.length, 2);
  });
});

test('stale branch commits are rejected before a workflow is dispatched', async () => {
  const { handler, calls } = harness({ github: { async getBranchHead() { return 'b'.repeat(40); } } });
  await withServer(handler, async (base) => {
    const response = await fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest())
    });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error, 'commit_not_current_branch_head');
    assert.equal(calls.dispatch.length, 0);
  });
});

test('browser origins must be explicitly allowlisted', async () => {
  const { handler } = harness({ dependencies: { config: { authSecret: secret, authIssuer: 'nexora-test-issuer', allowedOrigins: ['https://studio.example'] } } });
  await withServer(handler, async (base) => {
    const response = await fetch(base + '/healthz', { headers: { Origin: 'https://untrusted.example' } });
    assert.equal(response.status, 403);
  });
});


test('consent must be recent and bound to the exact project, commit and target', async () => {
  const { handler, calls } = harness();
  await withServer(handler, async (base) => {
    const body = validRequest({
      consentReceipt: {
        approved: true, action: 'remote_build', projectId: 'ninja-shobu-godot',
        commitSha: 'a'.repeat(40), target: 'android-debug',
        acceptedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString()
      }
    });
    const response = await fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    assert.equal(response.status, 403);
    assert.equal(calls.dispatch.length, 0);
  });
});

test('workflow supports explicit project selection and immutable commit checkout', async () => {
  const workflow = await readFile(new URL('../.github/workflows/android-apk.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes('project_id:'));
  assert.ok(workflow.includes('commit_sha:'));
  assert.ok(workflow.includes('REQUESTED_SHA'));
  assert.ok(workflow.includes('test "$REQUESTED_SHA" = "$GITHUB_SHA"'));
  assert.ok(workflow.includes('ref: ${{ inputs.commit_sha || github.sha }}'));
  assert.ok(workflow.includes("inputs.project_id == 'nexora'"));
  assert.ok(workflow.includes("inputs.project_id == 'ninja-shobu-godot'"));
});


test('remote status includes CI job results and artifact metadata without exposing download credentials', async () => {
  const run = {
    id: 987, event: 'workflow_dispatch', head_sha: 'a'.repeat(40),
    display_title: 'NEXORA ninja-shobu-godot • request', status: 'completed',
    conclusion: 'success', html_url: 'https://github.com/josetdossantos/Nextory/actions/runs/987',
    created_at: new Date().toISOString(), updated_at: new Date().toISOString()
  };
  const { handler } = harness({
    github: {
      async findRun() { return run; },
      async getRunJobs() { return [{ name: 'godot-android', status: 'completed', conclusion: 'success' }]; },
      async getRunArtifacts() { return [{ id: 123, name: 'Ninja-Shobu-Godot4-Android-debug', size_in_bytes: 4096, expired: false }]; }
    }
  });
  await withServer(handler, async (base) => {
    const created = await fetch(base + '/v1/build-requests', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest())
    });
    const { requestId } = await created.json();
    const status = await fetch(base + '/v1/build-requests/' + requestId, {
      headers: { Authorization: 'Bearer ' + token() }
    });
    const result = await status.json();
    assert.equal(result.status, 'completed');
    assert.equal(result.conclusion, 'success');
    assert.equal(result.jobs[0].name, 'godot-android');
    assert.equal(result.artifacts[0].name, 'Ninja-Shobu-Godot4-Android-debug');
    assert.equal(Object.hasOwn(result.artifacts[0], 'archive_download_url'), false);
  });
});


test('remote orchestrator deployment assets exclude credentials and persist requests', async () => {
  const [dockerfile, dockerignore, schema, envExample, readme] = await Promise.all([
    readFile(new URL('../services/build-orchestrator/Dockerfile', import.meta.url), 'utf8'),
    readFile(new URL('../.dockerignore', import.meta.url), 'utf8'),
    readFile(new URL('../services/build-orchestrator/schema.sql', import.meta.url), 'utf8'),
    readFile(new URL('../services/build-orchestrator/.env.example', import.meta.url), 'utf8'),
    readFile(new URL('../services/build-orchestrator/README.md', import.meta.url), 'utf8')
  ]);
  assert.ok(dockerfile.includes('FROM node:20-alpine'));
  assert.ok(dockerfile.includes('USER node'));
  assert.ok(dockerignore.includes('.env'));
  assert.ok(dockerignore.includes('*.keystore'));
  assert.ok(schema.includes('unique (owner_sub, idempotency_key)'));
  assert.ok(schema.includes('enable row level security'));
  assert.ok(envExample.includes('GITHUB_APP_PRIVATE_KEY='));
  assert.ok(readme.includes('not bundled in the Android APK'));
});
