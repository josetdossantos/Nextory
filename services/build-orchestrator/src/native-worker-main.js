import { readFile } from "node:fs/promises";
import pg from "pg";
import { createGitHubAppAdapter } from "./github-app.js";
import { createGitHubCommitSourceProvider } from "./github-source-provider.js";
import { createDockerNodeSandbox, createNodeWorker } from "./node-worker.js";
import { createNativeWorkerSchedulerClient } from "./native-worker-client.js";

const required = [
  "NEXORA_WORKER_ID", "NEXORA_WORKER_TENANT_ID", "NEXORA_WORKER_OIDC_TOKEN_FILE",
  "NEXORA_NATIVE_API_URL", "NEXORA_NODE_RUNNER_IMAGE", "NEXORA_NPM_CACHE_DIR",
  "GITHUB_APP_ID", "GITHUB_APP_INSTALLATION_ID", "GITHUB_APP_PRIVATE_KEY_PEM"
];
for (const key of required) if (!process.env[key]) throw new Error(`Missing required worker setting: ${key}`);

const appId = Number(process.env.GITHUB_APP_ID);
const installationId = Number(process.env.GITHUB_APP_INSTALLATION_ID);
if (!Number.isSafeInteger(appId) || appId < 1 || !Number.isSafeInteger(installationId) || installationId < 1) {
  throw new Error("GitHub App identifiers must be positive integers.");
}

// The token file is refreshed by the host workload-identity agent; it is never mounted into build containers.
const tokenProvider = async () => (await readFile(process.env.NEXORA_WORKER_OIDC_TOKEN_FILE, "utf8")).trim();
const scheduler = createNativeWorkerSchedulerClient({
  baseUrl: process.env.NEXORA_NATIVE_API_URL,
  tokenProvider
});
const github = createGitHubAppAdapter({
  appId, installationId,
  privateKey: process.env.GITHUB_APP_PRIVATE_KEY_PEM.replace(/\\n/g, "\n")
});
const sourceProvider = createGitHubCommitSourceProvider({ github });
const sandbox = createDockerNodeSandbox({
  image: process.env.NEXORA_NODE_RUNNER_IMAGE,
  npmCacheDirectory: process.env.NEXORA_NPM_CACHE_DIR
});
const worker = createNodeWorker({
  worker: { id: process.env.NEXORA_WORKER_ID },
  tenantId: process.env.NEXORA_WORKER_TENANT_ID,
  scheduler, sourceProvider, sandbox,
  onResult: result => process.stdout.write(JSON.stringify({ type: "worker.result", ...result }) + "\n"),
  onLog: entry => process.stdout.write(JSON.stringify({ type: "worker.log", ...entry }) + "\n")
});
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { if (!stopping) { stopping = true; worker.stop(); } });
await worker.start();
