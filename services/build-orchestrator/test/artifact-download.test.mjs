import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { createHandler } from '../src/server.mjs';

const requestId = '11111111-2222-4333-8444-555555555555';
const subject = 'test-user';
const secret = 'test-secret-at-least-32-bytes-long!!';
const commitSha = 'a'.repeat(40);

function token() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: subject, aud: 'nexora-build-orchestrator', iss: 'nexora-tests',
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 300
  });
  const unsigned = header + '.' + payload;
  return unsigned + '.' + createHmac('sha256', secret).update(unsigned).digest('base64url');
}

async function serve({ runConclusion = 'success', owner = subject } = {}) {
  const record = {
    request_id: requestId, owner_sub: owner, project_id: 'ninja-shobu-godot',
    branch: 'feat/ninja-shobu-next-architecture', commit_sha: commitSha,
    workflow_id: 'android-apk.yml', dispatch_status: 'dispatched', github_run_id: 42
  };
  let downloadCalls = 0;
  const store = { async get(id, user) { return id === requestId && user === owner ? record : null; } };
  const github = {
    async findRun() { return { id: 42, status: 'completed', conclusion: runConclusion }; },
    async getRunArtifacts() {
      return [{ id: 77, name: 'Ninja-Shobu-Godot4-Android-debug', expired: false, size_in_bytes: 128 }];
    },
    async downloadArtifact() {
      downloadCalls++;
      return new Response(new Uint8Array([80, 75, 3, 4]), {
        headers: { 'content-type': 'application/zip', 'content-length': '4' }
      });
    }
  };
  const server = createServer(createHandler({
    config: { authSecret: secret, authIssuer: 'nexora-tests', allowedOrigins: [] },
    store, github
  }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    downloadCalls: () => downloadCalls,
    close: () => new Promise((resolve) => server.close(resolve)),
    get: (path) => fetch(`http://127.0.0.1:${address.port}${path}`, {
      headers: { Authorization: `Bearer ${token()}` }
    })
  };
}

test('streams only the successful, allowlisted Ninja Shobu artifact', async (t) => {
  const app = await serve();
  t.after(app.close);
  const response = await app.get(`/v1/build-requests/${requestId}/artifacts/77/download`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/zip');
  assert.match(response.headers.get('content-disposition'), /ninja-shobu-godot/);
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [80, 75, 3, 4]);
  assert.equal(app.downloadCalls(), 1);
});

test('refuses artifact download when the workflow did not succeed', async (t) => {
  const app = await serve({ runConclusion: 'failure' });
  t.after(app.close);
  const response = await app.get(`/v1/build-requests/${requestId}/artifacts/77/download`);
  assert.equal(response.status, 409);
  assert.equal(app.downloadCalls(), 0);
});

test('does not disclose another account build artifact', async (t) => {
  const app = await serve({ owner: 'different-user' });
  t.after(app.close);
  const response = await app.get(`/v1/build-requests/${requestId}/artifacts/77/download`);
  assert.equal(response.status, 404);
  assert.equal(app.downloadCalls(), 0);
});
