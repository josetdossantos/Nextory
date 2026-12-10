import { OrchestratorError } from "./core.js";

const OWNER = "josetdossantos";
const REPO = "Nextory";
const REPOSITORY = `${OWNER}/${REPO}`;

function positiveInteger(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new OrchestratorError("INVALID_WORKFLOW_ID", `${name} must be a positive integer.`);
  return value;
}

function pageArgs({ page = 1, perPage = 50 } = {}) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw new OrchestratorError("INVALID_PAGINATION", "Page is outside the supported range.");
  if (!Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) throw new OrchestratorError("INVALID_PAGINATION", "perPage must be between 1 and 100.");
  return { page, per_page: perPage };
}

function redactLogs(value, maxChars) {
  if (typeof value !== "string") throw new Error("GitHub did not return a text log payload.");
  const redacted = value
    .replace(/(authorization:\s*bearer\s+)[^\s]+/gi, "$1[REDACTED]")
    .replace(/\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g, "[REDACTED_GITHUB_TOKEN]")
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[REDACTED_GITHUB_TOKEN]")
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]")
    .replace(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]");
  return {
    text: redacted.slice(0, maxChars),
    truncated: redacted.length > maxChars,
    originalLength: redacted.length
  };
}

export function createWorkflowManager({ identityProvider, permissionManager, operationGateway, github, store, maxLogChars = 100000 }) {
  if (!identityProvider || !permissionManager || !operationGateway || !github || !store) throw new Error("Workflow Manager dependencies are incomplete.");
  if (!Number.isSafeInteger(maxLogChars) || maxLogChars < 1000 || maxLogChars > 500000) {
    throw new Error("maxLogChars must be between 1000 and 500000.");
  }

  async function authorize(credential, capability = "workflow:read") {
    const actor = await identityProvider.authenticate(credential);
    if (!actor?.id || actor.active !== true) {
      const error = new Error("A valid active identity is required.");
      error.code = "UNAUTHENTICATED"; error.status = 401; throw error;
    }
    if (!Array.isArray(actor.roles) || !actor.roles.includes(capability)) {
      const error = new Error("Identity is not authorized for this workflow operation.");
      error.code = "WORKFLOW_PERMISSION_DENIED"; error.status = 403; throw error;
    }
    const authorization = await permissionManager.authorize({ actor, capability, resource: REPOSITORY, scope: { repository: REPOSITORY } });
    if (authorization?.allow !== true) {
      const error = new Error("Permission Manager denied this workflow operation.");
      error.code = "WORKFLOW_PERMISSION_DENIED"; error.status = 403; throw error;
    }
    return { actor, authorization };
  }

  async function execute(actor, capability, authorization, operation) {
    return operationGateway.execute({ actor, capability, resource: REPOSITORY, authorization, operation });
  }

  async function audit(actor, type, metadata = {}) {
    await store.recordAudit({
      actorId: actor.id,
      type,
      decision: "allow",
      metadata: { repository: REPOSITORY, ...metadata }
    });
  }

  return Object.freeze({
    async listWorkflows({ credential, page = 1, perPage = 50 }) {
      const { actor, authorization } = await authorize(credential);
      const result = await execute(actor, "workflow:read", authorization, () => github.listWorkflows(pageArgs({ page, perPage })));
      await audit(actor, "workflow.catalog_read", { page, perPage, count: result.workflows.length });
      return result;
    },

    async listWorkflowRuns({ credential, workflowId, branch, status, page = 1, perPage = 50 }) {
      const { actor, authorization } = await authorize(credential);
      if (workflowId !== undefined) positiveInteger(workflowId, "workflowId");
      if (branch !== undefined && (typeof branch !== "string" || branch.length < 1 || branch.length > 255)) {
        throw new OrchestratorError("INVALID_BRANCH_FILTER", "branch is invalid.");
      }
      const allowedStatuses = new Set(["queued", "in_progress", "completed", "requested", "waiting", "pending"]);
      if (status !== undefined && !allowedStatuses.has(status)) throw new OrchestratorError("INVALID_STATUS_FILTER", "status is invalid.");
      const result = await execute(actor, "workflow:read", authorization, () => github.listWorkflowRuns({
        ...(workflowId === undefined ? {} : { workflowId }),
        ...(branch === undefined ? {} : { branch }),
        ...(status === undefined ? {} : { status }),
        ...pageArgs({ page, perPage })
      }));
      await audit(actor, "workflow.runs_read", { workflowId: workflowId ?? null, branch: branch ?? null, status: status ?? null, page, perPage, count: result.runs.length });
      return result;
    },

    async getWorkflowRun({ credential, runId }) {
      const { actor, authorization } = await authorize(credential);
      positiveInteger(runId, "runId");
      const result = await execute(actor, "workflow:read", authorization, () => github.getWorkflowRun({ runId }));
      await audit(actor, "workflow.run_read", { runId });
      return result;
    },

    async listWorkflowJobs({ credential, runId, page = 1, perPage = 50 }) {
      const { actor, authorization } = await authorize(credential);
      positiveInteger(runId, "runId");
      const result = await execute(actor, "workflow:read", authorization, () => github.listWorkflowJobs({ runId, ...pageArgs({ page, perPage }) }));
      await audit(actor, "workflow.jobs_read", { runId, page, perPage, count: result.jobs.length });
      return result;
    },

    async getWorkflowJobLogs({ credential, jobId }) {
      const { actor, authorization } = await authorize(credential, "workflow:logs:read");
      positiveInteger(jobId, "jobId");
      const raw = await execute(actor, "workflow:logs:read", authorization, () => github.getWorkflowJobLogs({ jobId, maxChars: maxLogChars }));
      const result = redactLogs(raw.text, maxLogChars);
      await audit(actor, "workflow.logs_read", { jobId, truncated: result.truncated, returnedLength: result.text.length });
      return result;
    }
  });
}
