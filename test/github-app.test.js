import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { GitHubAppClient } from '../services/build-orchestrator/src/github-app.mjs';

test('GitHub App creates a short-lived signed JWT and caches its installation token', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const calls = [];
  let tokenRequests = 0;
  const requestId = '4a52f4b8-78a0-4d4a-bf15-a7f3c6a2d111';
  const client = new GitHubAppClient({
    appId: '12345', privateKey: pem, installationId: '67890',
    repository: 'josetdossantos/Nextory',
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      if (String(url).includes('/access_tokens')) {
        tokenRequests++;
        return new Response(JSON.stringify({ token: 'installation-token', expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString() }), { status: 201 });
      }
      if (String(url).includes('/git/ref/heads/')) {
        return new Response(JSON.stringify({ object: { sha: 'a'.repeat(40) } }), { status: 200 });
      }
      if (String(url).includes('/dispatches')) return new Response(null, { status: 204 });
      if (String(url).includes('/jobs?')) return new Response(JSON.stringify({ jobs: [{ name: 'godot-android', conclusion: 'success' }] }), { status: 200 });
      if (String(url).includes('/artifacts?')) return new Response(JSON.stringify({ artifacts: [{ id: 123, name: 'debug-apk', expired: false }] }), { status: 200 });
      if (String(url).includes('/runs?')) {
        return new Response(JSON.stringify({ workflow_runs: [{
          event: 'workflow_dispatch', head_sha: 'a'.repeat(40), display_title: 'NEXORA ninja-shobu-godot • ' + requestId, id: 777
        }] }), { status: 200 });
      }
      throw new Error('unexpected_github_endpoint');
    }
  });

  const jwt = client.createAppJwt();
  const [header, payload, signature] = jwt.split('.');
  assert.equal(JSON.parse(Buffer.from(header, 'base64url')).alg, 'RS256');
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.equal(claims.iss, '12345');
  assert.ok(claims.exp - claims.iat <= 9 * 60);
  const verifier = createVerify('RSA-SHA256');
  verifier.update(header + '.' + payload);
  verifier.end();
  assert.equal(verifier.verify(publicKey, Buffer.from(signature, 'base64url')), true);

  assert.equal(await client.getBranchHead('feat/ninja-shobu-next-architecture'), 'a'.repeat(40));
  await client.dispatchWorkflow({
    workflowId: 'android-apk.yml', branch: 'feat/ninja-shobu-next-architecture',
    commitSha: 'a'.repeat(40), projectId: 'ninja-shobu-godot', target: 'android-debug', requestId
  });
  const run = await client.findRun({
    workflowId: 'android-apk.yml', branch: 'feat/ninja-shobu-next-architecture',
    commitSha: 'a'.repeat(40), requestId
  });
  assert.equal(run.id, 777);
  const tokenCall = calls.find((call) => call.url.includes('/access_tokens'));
  const tokenBody = JSON.parse(tokenCall.options.body);
  assert.deepEqual(tokenBody.repository_names, ['Nextory']);
  assert.deepEqual(tokenBody.permissions, { actions: 'write', contents: 'read' });
  assert.equal((await client.getRunJobs(777))[0].name, 'godot-android');
  assert.equal((await client.getRunArtifacts(777))[0].id, 123);
  assert.equal(tokenRequests, 1);
  const dispatch = calls.find((call) => call.url.includes('/dispatches'));
  const payloadSent = JSON.parse(dispatch.options.body);
  assert.equal(payloadSent.inputs.commit_sha, 'a'.repeat(40));
  assert.equal(payloadSent.inputs.request_id, requestId);
  assert.ok(dispatch.options.headers.Authorization.includes('installation-token'));
});
