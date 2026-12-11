import { createSign } from 'node:crypto';

const b64url = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

export class GitHubAppClient {
  constructor({ appId, privateKey, installationId, repository, fetchImpl = fetch }) {
    this.appId = appId;
    this.privateKey = privateKey.replace(/\\n/g, '\n');
    this.installationId = installationId;
    this.repository = repository;
    this.fetch = fetchImpl;
    this.cachedToken = null;
  }

  createAppJwt(nowSeconds = Math.floor(Date.now() / 1000)) {
    const header = b64url({ alg: 'RS256', typ: 'JWT' });
    const payload = b64url({ iat: nowSeconds - 30, exp: nowSeconds + 8 * 60, iss: this.appId });
    const unsigned = header + '.' + payload;
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    return unsigned + '.' + signer.sign(this.privateKey).toString('base64url');
  }

  async installationToken() {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 60_000) return this.cachedToken.value;
    const response = await this.fetch(`https://api.github.com/app/installations/${this.installationId}/access_tokens`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.createAppJwt()}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: JSON.stringify({ repository_names: [this.repository.split('/')[1]], permissions: { actions: 'write', contents: 'read' } })
    });
    if (!response.ok) throw new Error(`github_installation_token_failed_${response.status}`);
    const data = await response.json();
    this.cachedToken = { value: data.token, expiresAt: Date.parse(data.expires_at) };
    return data.token;
  }

  async request(path, options = {}) {
    const token = await this.installationToken();
    const response = await this.fetch(`https://api.github.com/repos/${this.repository}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`github_api_failed_${response.status}:${detail.slice(0, 300)}`);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  async getBranchHead(branch) {
    const data = await this.request(`/git/ref/heads/${encodeURIComponent(branch)}`);
    return data.object.sha;
  }

  async dispatchWorkflow({ workflowId, branch, commitSha, projectId, target, requestId }) {
    await this.request(`/actions/workflows/${encodeURIComponent(workflowId)}/dispatches`, {
      method: 'POST',
      body: JSON.stringify({
        ref: branch,
        inputs: { commit_sha: commitSha, project_id: projectId, target, request_id: requestId }
      })
    });
    return { dispatched: true };
  }

  async getRunJobs(runId) {
    const data = await this.request(`/actions/runs/${encodeURIComponent(runId)}/jobs?per_page=100`);
    return data.jobs ?? [];
  }

  async getRunArtifacts(runId) {
    const data = await this.request(`/actions/runs/${encodeURIComponent(runId)}/artifacts?per_page=100`);
    return data.artifacts ?? [];
  }

  async downloadArtifact(artifactId) {
    const token = await this.installationToken();
    const response = await this.fetch(
      `https://api.github.com/repos/${this.repository}/actions/artifacts/${encodeURIComponent(artifactId)}/zip`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        redirect: 'follow'
      }
    );
    if (!response.ok || !response.body) throw new Error(`github_artifact_download_failed_${response.status}`);
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > 1024 * 1024 * 1024) throw new Error('github_artifact_too_large');
    return response;
  }

  async cancelRun(runId) {
    await this.request(`/actions/runs/${encodeURIComponent(runId)}/cancel`, { method: 'POST' });
  }

  async findRun({ workflowId, branch, commitSha, requestId }) {
    const data = await this.request(`/actions/workflows/${encodeURIComponent(workflowId)}/runs?branch=${encodeURIComponent(branch)}&head_sha=${encodeURIComponent(commitSha)}&per_page=20`);
    return data.workflow_runs?.find((run) => run.event === 'workflow_dispatch' && run.head_sha === commitSha && String(run.display_title || '').includes(requestId)) ?? null;
  }
}
