import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/rest";

const OWNER="josetdossantos";
const REPO="Nextory";
const WORKFLOW="android-apk.yml";

export function createGitHubAppAdapter({appId,privateKey,installationId}) {
  if (!appId || !privateKey || !installationId) throw new Error("GitHub App configuration is incomplete.");
  const auth=createAppAuth({appId,privateKey,installationId});
  async function client(permissions={actions:"read"}) {
    const result=await auth({
      type:"installation",
      repositoryNames:[REPO],
      permissions
    });
    if (!result.token || !result.expiresAt) throw new Error("GitHub App did not issue a temporary installation token.");
    return {octokit:new Octokit({auth:result.token}),token:result.token};
  }
  return {
    async dispatch({repository,workflow,ref,inputs}) {
      if (repository!==`${OWNER}/${REPO}` || workflow!==WORKFLOW) throw new Error("GitHub target is not allowlisted.");
      const {octokit}=await client({actions:"write"});
      const result=await octokit.rest.actions.createWorkflowDispatch({
        owner:OWNER,repo:REPO,workflow_id:WORKFLOW,ref,inputs
      });
      const runId=result.data?.workflow_run_id;
      if (!Number.isSafeInteger(runId)) throw new Error("GitHub dispatch response did not include workflow_run_id.");
      return {workflowRunId:runId};
    },

    async downloadSourceArchive({repository,ref,commitSha,maxBytes=100*1024*1024}) {
      if (repository!==`${OWNER}/${REPO}` || !/^[a-f0-9]{40}$/i.test(commitSha) || typeof ref!=="string" || ref.length>255 || ref.startsWith("-") || /[\x00-\x20~^:?*\[\\]/.test(ref) || ref.includes("..")) {
        throw new Error("Source archive requires the allowlisted repository, a valid ref and a full commit SHA.");
      }
      const {token,octokit}=await client({contents:"read"});
      const comparison=await octokit.rest.repos.compareCommits({owner:OWNER,repo:REPO,base:commitSha.toLowerCase(),head:ref});
      if(!["ahead","identical"].includes(comparison.data.status)) throw new Error("Requested commit is not reachable from the authorized ref.");
      const apiUrl=`https://api.github.com/repos/${OWNER}/${REPO}/zipball/${commitSha.toLowerCase()}`;
      const redirect=await fetch(apiUrl,{
        headers:{Authorization:`Bearer ${token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2026-03-10"},
        redirect:"manual",signal:AbortSignal.timeout(30000)
      });
      if (redirect.status!==302) throw new Error(`Source archive did not return a redirect (HTTP ${redirect.status}).`);
      const location=new URL(redirect.headers.get("location") ?? "");
      if(location.protocol!=="https:" || location.hostname!=="codeload.github.com" || location.username || location.password || (location.port && location.port!=="443")) {
        throw new Error("Source archive redirect host is not approved.");
      }
      const response=await fetch(location,{redirect:"error",signal:AbortSignal.timeout(120000)});
      if(!response.ok || !response.body) throw new Error("Immutable source archive download failed.");
      const declared=Number(response.headers.get("content-length") ?? 0);
      if(declared>maxBytes) throw new Error("Source archive exceeds configured size limit.");
      const reader=response.body.getReader(),chunks=[];let total=0;
      while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();throw new Error("Source archive exceeds configured size limit.");}chunks.push(Buffer.from(value));}
      return Buffer.concat(chunks,total);
    },
    async downloadArtifactZip({runId,artifactName,maxBytes=250*1024*1024}) {
      const {octokit,token}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.listWorkflowRunArtifacts({owner:OWNER,repo:REPO,run_id:runId,per_page:100});
      const artifact=data.artifacts.find(x=>x.name===artifactName && x.expired===false);
      if (!artifact) throw new Error("Expected artifact is missing or expired.");
      const apiUrl=`https://api.github.com/repos/${OWNER}/${REPO}/actions/artifacts/${artifact.id}/zip`;
      const redirect=await fetch(apiUrl,{
        headers:{Authorization:`Bearer ${token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2026-03-10"},
        redirect:"manual",signal:AbortSignal.timeout(30000)
      });
      if (redirect.status!==302) throw new Error(`Artifact download did not return a redirect (HTTP ${redirect.status}).`);
      const location=new URL(redirect.headers.get("location") ?? "");
      if (location.protocol!=="https:" || !location.hostname.endsWith(".blob.core.windows.net") ||
          location.username || location.password || (location.port && location.port!=="443")) {
        throw new Error("Artifact redirect host is not an approved GitHub artifact storage host.");
      }
      const response=await fetch(location,{redirect:"error",signal:AbortSignal.timeout(120000)});
      if (!response.ok || !response.body) throw new Error("Artifact archive download failed.");
      const declared=Number(response.headers.get("content-length") ?? 0);
      if (declared>maxBytes) throw new Error("Artifact archive exceeds configured size limit.");
      const reader=response.body.getReader(),chunks=[];
      let total=0;
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        total+=value.byteLength;
        if(total>maxBytes){await reader.cancel();throw new Error("Artifact archive exceeds configured size limit.");}
        chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks,total);
    },
    async listWorkflows({page=1,per_page=50}={}) {
      if (!Number.isSafeInteger(page) || page<1 || page>10000 || !Number.isSafeInteger(per_page) || per_page<1 || per_page>100) throw new Error("Invalid workflow pagination.");
      const {octokit}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.listRepoWorkflows({owner:OWNER,repo:REPO,page,per_page});
      return {
        totalCount:data.total_count ?? 0,
        workflows:(data.workflows ?? []).map(x=>({
          id:x.id,name:x.name,path:x.path,state:x.state,createdAt:x.created_at,updatedAt:x.updated_at,
          htmlUrl:x.html_url,badgeUrl:x.badge_url
        }))
      };
    },
    async listWorkflowRuns({workflowId,branch,status,page=1,per_page=50}={}) {
      if (!Number.isSafeInteger(page) || page<1 || page>10000 || !Number.isSafeInteger(per_page) || per_page<1 || per_page>100) throw new Error("Invalid workflow run pagination.");
      if (workflowId!==undefined && (!Number.isSafeInteger(workflowId) || workflowId<=0)) throw new Error("Invalid workflow ID.");
      if (branch!==undefined && (typeof branch!=="string" || branch.length<1 || branch.length>255)) throw new Error("Invalid branch filter.");
      const {octokit}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.listWorkflowRuns({
        owner:OWNER,repo:REPO, ...(workflowId===undefined?{}:{workflow_id:workflowId}),
        ...(branch===undefined?{}:{branch}), ...(status===undefined?{}:{status}), page,per_page
      });
      return {
        totalCount:data.total_count ?? 0,
        runs:(data.workflow_runs ?? []).map(x=>({
          id:x.id,name:x.name,displayTitle:x.display_title,event:x.event,status:x.status,conclusion:x.conclusion,
          branch:x.head_branch,headSha:x.head_sha,runNumber:x.run_number,runAttempt:x.run_attempt,
          workflowId:x.workflow_id,createdAt:x.created_at,updatedAt:x.updated_at,runStartedAt:x.run_started_at,
          htmlUrl:x.html_url
        }))
      };
    },
    async getWorkflowRun({runId}) {
      if (!Number.isSafeInteger(runId) || runId<=0) throw new Error("Invalid workflow run ID.");
      const {octokit}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.getWorkflowRun({owner:OWNER,repo:REPO,run_id:runId});
      return {
        id:data.id,name:data.name,displayTitle:data.display_title,event:data.event,status:data.status,conclusion:data.conclusion,
        branch:data.head_branch,headSha:data.head_sha,runNumber:data.run_number,runAttempt:data.run_attempt,
        workflowId:data.workflow_id,createdAt:data.created_at,updatedAt:data.updated_at,runStartedAt:data.run_started_at,
        htmlUrl:data.html_url
      };
    },
    async listWorkflowJobs({runId,page=1,per_page=50}={}) {
      if (!Number.isSafeInteger(runId) || runId<=0 || !Number.isSafeInteger(page) || page<1 || page>10000 ||
          !Number.isSafeInteger(per_page) || per_page<1 || per_page>100) throw new Error("Invalid workflow job request.");
      const {octokit}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.listJobsForWorkflowRun({owner:OWNER,repo:REPO,run_id:runId,page,per_page});
      return {
        totalCount:data.total_count ?? 0,
        jobs:(data.jobs ?? []).map(x=>({
          id:x.id,name:x.name,status:x.status,conclusion:x.conclusion,startedAt:x.started_at,completedAt:x.completed_at,
          htmlUrl:x.html_url,steps:(x.steps ?? []).map(step=>({name:step.name,status:step.status,conclusion:step.conclusion,number:step.number}))
        }))
      };
    },
    async getWorkflowJobLogs({jobId,maxChars=100000}={}) {
      if (!Number.isSafeInteger(jobId) || jobId<=0 || !Number.isSafeInteger(maxChars) || maxChars<1000 || maxChars>500000) throw new Error("Invalid workflow log request.");
      const {octokit}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.downloadJobLogsForWorkflowRun({owner:OWNER,repo:REPO,job_id:jobId});
      if (typeof data!=="string") throw new Error("GitHub did not return a text log payload.");
      const redacted=data
        .replace(/(authorization:\\s*bearer\\s+)[^\\s]+/gi,"$1[REDACTED]")
        .replace(/\\bgh[pousr]_[A-Za-z0-9_]{20,}\\b/g,"[REDACTED_GITHUB_TOKEN]")
        .replace(/\\bgithub_pat_[A-Za-z0-9_]{20,}\\b/g,"[REDACTED_GITHUB_TOKEN]")
        .replace(/\\bAKIA[0-9A-Z]{16}\\b/g,"[REDACTED_AWS_KEY]")
        .replace(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\\s\\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,"[REDACTED_PRIVATE_KEY]");
      return {text:redacted.slice(0,maxChars),truncated:redacted.length>maxChars,originalLength:redacted.length};
    },
    async getRunStatus({repository,runId}) {
      if (repository!==`${OWNER}/${REPO}`) throw new Error("GitHub repository is not allowlisted.");
      const {octokit}=await client({actions:"read"});
      const {data}=await octokit.rest.actions.getWorkflowRun({owner:OWNER,repo:REPO,run_id:runId});
      return {
        repository:data.repository?.full_name,
        status:data.status, conclusion:data.conclusion,
        headSha:data.head_sha, headBranch:data.head_branch,
        workflowId:data.workflow_id, event:data.event, runAttempt:data.run_attempt
      };
    }
  };
}
