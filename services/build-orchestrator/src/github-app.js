import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/rest";

const OWNER="josetdossantos";
const REPO="Nextory";
const WORKFLOW="android-apk.yml";

export function createGitHubAppAdapter({appId,privateKey,installationId}) {
  if (!appId || !privateKey || !installationId) throw new Error("GitHub App configuration is incomplete.");
  const auth=createAppAuth({appId,privateKey,installationId});
  async function client() {
    const result=await auth({
      type:"installation",
      repositoryNames:[REPO],
      permissions:{actions:"write"}
    });
    if (!result.token || !result.expiresAt) throw new Error("GitHub App did not issue a temporary installation token.");
    return new Octokit({auth:result.token});
  }
  return {
    async dispatch({repository,workflow,ref,inputs}) {
      if (repository!==`${OWNER}/${REPO}` || workflow!==WORKFLOW) throw new Error("GitHub target is not allowlisted.");
      const octokit=await client();
      const result=await octokit.rest.actions.createWorkflowDispatch({
        owner:OWNER,repo:REPO,workflow_id:WORKFLOW,ref,inputs
      });
      const runId=result.data?.workflow_run_id;
      if (!Number.isSafeInteger(runId)) throw new Error("GitHub dispatch response did not include workflow_run_id.");
      return {workflowRunId:runId};
    },
    async getRunStatus({repository,runId}) {
      if (repository!==`${OWNER}/${REPO}`) throw new Error("GitHub repository is not allowlisted.");
      const octokit=await client();
      const {data}=await octokit.rest.actions.getWorkflowRun({owner:OWNER,repo:REPO,run_id:runId});
      return {
        repository:data.repository?.full_name,
        status:data.status, conclusion:data.conclusion,
        headSha:data.head_sha, headBranch:data.head_branch,
        workflowId:data.workflow_id, runAttempt:data.run_attempt
      };
    }
  };
}
