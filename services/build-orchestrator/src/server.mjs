import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { GitHubAppClient } from './github-app.mjs';
import { SupabaseBuildStore } from './store.mjs';

const PROJECTS = Object.freeze({
  nexora: { branch: 'feat/ninja-shobu-next-architecture', workflow: 'android-apk.yml' },
  'ninja-shobu-godot': { branch: 'feat/ninja-shobu-next-architecture', workflow: 'android-apk.yml' }
});
const REPOSITORY = 'josetdossantos/Nextory';
const TARGETS = new Set(['android-debug']);
const ARTIFACT_NAMES = Object.freeze({ nexora: 'NEXORA-Android-debug', 'ninja-shobu-godot': 'Ninja-Shobu-Godot4-Android-debug' });
const MAX_ARTIFACT_BYTES = 1024 * 1024 * 1024;

function verifyAccessToken(token, secret, issuer, now = Math.floor(Date.now() / 1000)) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('invalid_access_token');
  let header;
  try { header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { throw new Error('invalid_access_token_header'); }
  if (header.alg !== 'HS256' || header.typ !== 'JWT') throw new Error('invalid_access_token_algorithm');
  const unsigned = parts[0] + '.' + parts[1];
  const expected = createHmac('sha256', secret).update(unsigned).digest();
  let supplied;
  try { supplied = Buffer.from(parts[2], 'base64url'); } catch { throw new Error('invalid_access_token'); }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new Error('invalid_access_token');
  let claims;
  try { claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch { throw new Error('invalid_access_token'); }
  if (!claims.sub || claims.aud !== 'nexora-build-orchestrator' || claims.iss !== issuer ||
      !Number.isInteger(claims.iat) || claims.iat > now + 30 || !Number.isInteger(claims.exp) ||
      claims.exp <= now || claims.exp <= claims.iat || claims.exp - claims.iat > 15 * 60) {
    throw new Error('invalid_access_token_claims');
  }
  return claims;
}

async function readJson(request, maxBytes = 16 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error('request_too_large'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('invalid_json'), { status: 400 }); }
}

function send(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  response.end(JSON.stringify(body));
}

function validateBuildRequest(body) {
  if (!body || !Object.hasOwn(PROJECTS, body.projectId)) throw Object.assign(new Error('project_not_allowed'), { status: 400 });
  if (!TARGETS.has(body.target)) throw Object.assign(new Error('target_not_allowed'), { status: 400 });
  const project = PROJECTS[body.projectId];
  if (body.branch !== project.branch) throw Object.assign(new Error('branch_not_allowed'), { status: 400 });
  if (!/^[a-f0-9]{40}$/i.test(body.commitSha || '')) throw Object.assign(new Error('invalid_commit_sha'), { status: 400 });
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(body.idempotencyKey || '')) throw Object.assign(new Error('invalid_idempotency_key'), { status: 400 });
  const consent = body.consentReceipt;
  const acceptedAt = Date.parse(consent?.acceptedAt || '');
  if (consent?.approved !== true || consent?.action !== 'remote_build' ||
      consent.projectId !== body.projectId || consent.commitSha !== body.commitSha || consent.target !== body.target ||
      !Number.isFinite(acceptedAt) || acceptedAt > Date.now() + 30_000 || acceptedAt < Date.now() - 15 * 60_000) {
    throw Object.assign(new Error('explicit_consent_required'), { status: 403 });
  }
  return project;
}

export function createHandler({ config, store, github, clock = () => new Date() }) {
  const rate = new Map();
  return async (request, response) => {
    try {
      const origin = request.headers.origin;
      if (origin && (!config.allowedOrigins?.length || !config.allowedOrigins.includes(origin))) return send(response, 403, { error: 'origin_not_allowed' });
      if (origin) { response.setHeader('Access-Control-Allow-Origin', origin); response.setHeader('Vary', 'Origin'); }
      if (request.method === 'OPTIONS') {
        response.writeHead(204, { 'Access-Control-Allow-Origin': origin || 'null', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', Vary: 'Origin' });
        return response.end();
      }
      const url = new URL(request.url, 'http://localhost');
      if (request.method === 'GET' && url.pathname === '/healthz') return send(response, 200, { status: 'ok', service: 'nexora-build-orchestrator' });
      const auth = request.headers.authorization || '';
      if (!auth.startsWith('Bearer ')) return send(response, 401, { error: 'authentication_required' });
      let claims;
      try { claims = verifyAccessToken(auth.slice(7), config.authSecret, config.authIssuer); }
      catch { return send(response, 401, { error: 'invalid_access_token' }); }

      const key = claims.sub;
      const bucket = rate.get(key) || { count: 0, resetAt: Date.now() + 60_000 };
      if (bucket.resetAt <= Date.now()) { bucket.count = 0; bucket.resetAt = Date.now() + 60_000; }
      bucket.count++;
      rate.set(key, bucket);
      if (bucket.count > 30) return send(response, 429, { error: 'rate_limit_exceeded' });

      if (request.method === 'POST' && url.pathname === '/v1/build-requests') {
        if (!String(request.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return send(response, 415, { error: 'application_json_required' });
        const body = await readJson(request);
        const project = validateBuildRequest(body);
        const prior = await store.findByIdempotency(claims.sub, body.idempotencyKey);
        if (prior) return send(response, 200, { requestId: prior.request_id, status: prior.status, dispatchStatus: prior.dispatch_status, reused: true });
        const branchHead = await github.getBranchHead(project.branch);
        if (branchHead !== body.commitSha) return send(response, 409, { error: 'commit_not_current_branch_head', expectedCommitSha: branchHead });
        const requestId = randomUUID();
        const now = clock().toISOString();
        const record = {
          request_id: requestId,
          owner_sub: claims.sub,
          repository: REPOSITORY,
          project_id: body.projectId,
          branch: project.branch,
          commit_sha: body.commitSha,
          target: body.target,
          workflow_id: project.workflow,
          idempotency_key: body.idempotencyKey,
          dispatch_status: 'pending',
          status: 'queued',
          consent_accepted_at: body.consentReceipt.acceptedAt,
          created_at: now,
          updated_at: now
        };
        const result = await store.insertOrGet(record);
        if (!result.inserted) return send(response, 200, { requestId: result.record.request_id, status: result.record.status, dispatchStatus: result.record.dispatch_status, reused: true });
        try {
          await github.dispatchWorkflow({
            workflowId: project.workflow, branch: project.branch, commitSha: body.commitSha,
            projectId: body.projectId, target: body.target, requestId
          });
          await store.update(requestId, claims.sub, { dispatch_status: 'dispatched', status: 'dispatched' });
          return send(response, 202, { requestId, status: 'dispatched', dispatchStatus: 'dispatched', commitSha: body.commitSha });
        } catch (error) {
          await store.update(requestId, claims.sub, { dispatch_status: 'failed', status: 'dispatch_failed', error_code: String(error.message).slice(0, 120) });
          return send(response, 502, { requestId, error: 'workflow_dispatch_failed' });
        }
      }

      const artifactMatch = url.pathname.match(/^\\/v1\\/build-requests\\/([0-9a-f-]{36})\\/artifacts\\/(\\d+)\\/download$/i);
      if (request.method === 'GET' && artifactMatch) {
        const record = await store.get(artifactMatch[1], claims.sub);
        if (!record || record.dispatch_status !== 'dispatched' || !record.github_run_id) {
          return send(response, 404, { error: 'verified_artifact_not_found' });
        }
        const artifactId = Number(artifactMatch[2]);
        if (!Number.isSafeInteger(artifactId) || artifactId <= 0) return send(response, 400, { error: 'invalid_artifact_id' });
        const run = await github.findRun({
          workflowId: record.workflow_id, branch: record.branch,
          commitSha: record.commit_sha, requestId: record.request_id
        });
        if (!run || run.status !== 'completed' || run.conclusion !== 'success' || run.id !== record.github_run_id) {
          return send(response, 409, { error: 'build_not_successful' });
        }
        const artifacts = await github.getRunArtifacts(run.id);
        const artifact = artifacts.find((item) =>
          item.id === artifactId && item.name === ARTIFACT_NAMES[record.project_id] &&
          !item.expired && Number(item.size_in_bytes) > 0 &&
          Number(item.size_in_bytes) <= MAX_ARTIFACT_BYTES
        );
        if (!artifact) return send(response, 404, { error: 'artifact_not_available' });
        const archive = await github.downloadArtifact(artifact.id);
        const length = Number(archive.headers.get('content-length') || artifact.size_in_bytes || 0);
        if (length > MAX_ARTIFACT_BYTES) return send(response, 413, { error: 'artifact_too_large' });
        response.writeHead(200, {
          'Content-Type': 'application/zip',
          ...(length > 0 ? { 'Content-Length': String(length) } : {}),
          'Content-Disposition': `attachment; filename="nexora-build-${record.project_id}-${record.commit_sha.slice(0, 12)}.zip"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer'
        });
        Readable.fromWeb(archive.body).on('error', () => response.destroy()).pipe(response);
        return;
      }

      const match = url.pathname.match(/^\/v1\/build-requests\/([0-9a-f-]{36})$/i);
      if (request.method === 'GET' && match) {
        const record = await store.get(match[1], claims.sub);
        if (!record) return send(response, 404, { error: 'build_request_not_found' });
        let jobSummaries = [];
        let artifactSummaries = [];
        if (record.dispatch_status === 'dispatched') {
          const run = await github.findRun({ workflowId: record.workflow_id, branch: record.branch, commitSha: record.commit_sha, requestId: record.request_id });
          if (run) {
            const [jobs, artifacts] = await Promise.all([
              github.getRunJobs(run.id),
              github.getRunArtifacts(run.id)
            ]);
            jobSummaries = jobs.map((job) => ({
              name: job.name, status: job.status, conclusion: job.conclusion || null,
              startedAt: job.started_at || null, completedAt: job.completed_at || null
            }));
            artifactSummaries = artifacts.map((artifact) => ({
              id: artifact.id, name: artifact.name, sizeBytes: artifact.size_in_bytes,
              expired: Boolean(artifact.expired), createdAt: artifact.created_at || null,
              expiresAt: artifact.expires_at || null
            }));
            await store.update(record.request_id, claims.sub, {
              github_run_id: run.id, status: run.status, conclusion: run.conclusion,
              run_url: run.html_url, started_at: run.run_started_at || run.created_at,
              completed_at: run.status === 'completed' ? run.updated_at : null
            });
          }
        }
        const latest = await store.get(match[1], claims.sub);
        return send(response, 200, {
          requestId: latest.request_id, projectId: latest.project_id, commitSha: latest.commit_sha,
          status: latest.status, dispatchStatus: latest.dispatch_status, conclusion: latest.conclusion || null,
          runUrl: latest.run_url || null, jobs: jobSummaries, artifacts: artifactSummaries,
          createdAt: latest.created_at, updatedAt: latest.updated_at
        });
      }
      return send(response, 404, { error: 'route_not_found' });
    } catch (error) {
      return send(response, error.status || 500, { error: error.status ? error.message : 'internal_error' });
    }
  };
}

export function loadConfig(env = process.env) {
  const required = ['NEXORA_AUTH_SECRET', 'NEXORA_AUTH_ISSUER', 'GITHUB_APP_ID', 'GITHUB_APP_PRIVATE_KEY', 'GITHUB_INSTALLATION_ID', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
  for (const name of required) if (!env[name]) throw new Error(`missing_env_${name}`);
  if (Buffer.byteLength(env.NEXORA_AUTH_SECRET, 'utf8') < 32) throw new Error('auth_secret_must_be_at_least_32_bytes');
  if (!/^\\d+$/.test(env.GITHUB_APP_ID) || !/^\\d+$/.test(env.GITHUB_INSTALLATION_ID)) throw new Error('github_app_ids_must_be_numeric');
  let databaseUrl;
  try { databaseUrl = new URL(env.SUPABASE_URL); } catch { throw new Error('invalid_supabase_url'); }
  if (databaseUrl.protocol !== 'https:') throw new Error('supabase_url_must_use_https');
  return {
    authSecret: env.NEXORA_AUTH_SECRET,
    authIssuer: env.NEXORA_AUTH_ISSUER,
    allowedOrigins: (env.NEXORA_ALLOWED_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean)
  };
}

export function start() {
  const config = loadConfig();
  const github = new GitHubAppClient({
    appId: process.env.GITHUB_APP_ID, privateKey: process.env.GITHUB_APP_PRIVATE_KEY,
    installationId: process.env.GITHUB_INSTALLATION_ID, repository: REPOSITORY
  });
  const store = new SupabaseBuildStore({ url: process.env.SUPABASE_URL, serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY });
  const server = createServer(createHandler({ config, store, github }));
  const port = Number(process.env.PORT || 8080);
  server.listen(port, '0.0.0.0', () => process.stdout.write(`NEXORA Build Orchestrator listening on ${port}\\n`));
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) start();
