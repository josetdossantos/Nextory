import pg from "pg";
import { createOidcIdentityProvider, createOidcWorkerIdentityProvider, createDatabasePermissionManager, createDatabaseOperationGateway } from "./identity-provider.js";
import { PostgresBuildStore } from "./postgres-store.js";
import { PostgresNativeExecutionStore } from "./native-execution-store.js";
import { createNativeExecutionScheduler } from "./native-execution.js";
import { createNativeExecutionHttpServer } from "./native-execution-server.js";
import { createGitHubAppAdapter } from "./github-app.js";
import { createPersistentOrchestrator } from "./persistent-service.js";
import { createOrchestratorHttpServer } from "./server.js";
import { createWorkflowManager } from "./workflow-manager.js";
import {createAndroidArtifactVerifier} from "./artifact-verifier.js";
import {createPrivateS3ArtifactStore} from "./private-artifact-store.js";
import {createArtifactManager} from "./artifact-manager.js";

const required=["DATABASE_URL","OIDC_ISSUER","OIDC_AUDIENCE","OIDC_JWKS_URL","OIDC_ALLOWED_SUBJECTS","GITHUB_APP_ID","GITHUB_APP_INSTALLATION_ID","GITHUB_APP_PRIVATE_KEY_PEM","GITHUB_WEBHOOK_SECRET","GITHUB_WORKFLOW_ID","ARTIFACT_BUCKET","AWS_REGION","AAPT_PATH","APKSIGNER_PATH"];
for (const key of required) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);

const appId=Number(process.env.GITHUB_APP_ID);
const installationId=Number(process.env.GITHUB_APP_INSTALLATION_ID);
const workflowId=Number(process.env.GITHUB_WORKFLOW_ID);
if(!Number.isSafeInteger(appId)||appId<=0||!Number.isSafeInteger(installationId)||installationId<=0||!Number.isSafeInteger(workflowId)||workflowId<=0) {
  throw new Error("GitHub App and workflow identifiers must be positive integers.");
}
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==="true"?{rejectUnauthorized:true}:undefined,max:10});
const store=new PostgresBuildStore(pool);
const nativeExecutionStore=new PostgresNativeExecutionStore(pool);
if (process.env.MIGRATE_ON_START === "true") { await store.migrate(); await nativeExecutionStore.migrate(); }
await pool.query("SELECT 1");
const identityProvider=createOidcIdentityProvider({
  issuer:process.env.OIDC_ISSUER,audience:process.env.OIDC_AUDIENCE,
  jwksUrl:process.env.OIDC_JWKS_URL,
  allowedSubjects:process.env.OIDC_ALLOWED_SUBJECTS.split(",").map(x=>x.trim()).filter(Boolean),
  requiredClientId:process.env.OIDC_CLIENT_ID
});
const permissionManager=createDatabasePermissionManager(pool);
const operationGateway=createDatabaseOperationGateway(pool);
const github=createGitHubAppAdapter({
  appId,
  installationId,
  privateKey:process.env.GITHUB_APP_PRIVATE_KEY_PEM.replace(/\\n/g,"\n")
});
const artifactStorage=createPrivateS3ArtifactStore({
  bucket:process.env.ARTIFACT_BUCKET,region:process.env.AWS_REGION,
  endpoint:process.env.ARTIFACT_S3_ENDPOINT,
  forcePathStyle:process.env.ARTIFACT_S3_FORCE_PATH_STYLE==="true"
});
const artifactVerifier=createAndroidArtifactVerifier({
  aaptPath:process.env.AAPT_PATH,apksignerPath:process.env.APKSIGNER_PATH,
  expectedPackages:{
    nexora:process.env.EXPECTED_ANDROID_PACKAGE_NEXORA ?? "com.nexora.superapp",
    "ninja-shobu-godot":process.env.EXPECTED_ANDROID_PACKAGE_NINJA ?? "com.ninjashobu.game3d"
  },
  expectedCertificateSha256:process.env.EXPECTED_ANDROID_CERT_SHA256 || undefined
});
const artifactManager=createArtifactManager({github,store,storage:artifactStorage,verifier:artifactVerifier,operationGateway,retentionDays:Number(process.env.ARTIFACT_RETENTION_DAYS ?? 30)});
const orchestrator=createPersistentOrchestrator({
  store,identityProvider,permissionManager,operationGateway,github,artifactManager,artifactStorage,
  webhookSecret:process.env.GITHUB_WEBHOOK_SECRET,
  workflowId
});
const workflowManager=createWorkflowManager({identityProvider,permissionManager,operationGateway,github,store});
const server=createOrchestratorHttpServer({...orchestrator,...workflowManager});
let nativeServer=null;
let nativeReaper=null;
if (process.env.NATIVE_EXECUTION_ENABLED === "true") {
  const requiredNative=["NATIVE_WORKER_PORT","NATIVE_WORKER_SUBJECT_BINDINGS_JSON"];
  for (const key of requiredNative) if (!process.env[key]) throw new Error(`Missing native execution setting: ${key}`);
  let subjectBindings;
  try { subjectBindings=JSON.parse(process.env.NATIVE_WORKER_SUBJECT_BINDINGS_JSON); } catch { throw new Error("NATIVE_WORKER_SUBJECT_BINDINGS_JSON must be valid JSON."); }
  const workerIdentityProvider=createOidcWorkerIdentityProvider({
    issuer:process.env.OIDC_ISSUER,audience:process.env.OIDC_AUDIENCE,jwksUrl:process.env.OIDC_JWKS_URL,
    subjectBindings,requiredClientId:process.env.OIDC_CLIENT_ID
  });
  const nativeScheduler=createNativeExecutionScheduler({
    store:nativeExecutionStore,
    authorize:async ({actor,tenantId,projectId,resource,scope})=>{
      const grant=await pool.query(
        `SELECT 1 FROM native_execution_policy_grants
         WHERE tenant_id=$1 AND project_id=$2 AND actor_id=$3 AND repository=$4 AND git_ref=$5 AND template=$6
         AND active=true AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`,
        [tenantId,projectId,actor.id,resource,scope.ref,scope.template]
      );
      return grant.rowCount?{allow:true,grant:"active"}:{allow:false,reason:"native_execution_grant_required"};
    }
  });
  nativeServer=createNativeExecutionHttpServer({scheduler:nativeScheduler,userIdentityProvider:identityProvider,workerIdentityProvider});
  const nativePort=Number(process.env.NATIVE_WORKER_PORT);
  if(!Number.isInteger(nativePort)||nativePort<1024||nativePort>65535) throw new Error("NATIVE_WORKER_PORT must be a valid TCP port.");
  nativeReaper=setInterval(()=>nativeScheduler.reapExpiredLeases({limit:100}).catch(error=>process.stderr.write(`Native lease reaper failed: ${error.message}\n`)),15000);
  nativeReaper.unref();
  nativeServer.listen(nativePort,"0.0.0.0",()=>process.stdout.write(`NEXORA Native Execution API listening on ${nativePort}\n`));
}
const port=Number(process.env.PORT ?? 8080);
server.listen(port,"0.0.0.0",()=>process.stdout.write(`NEXORA Build Orchestrator listening on ${port}\n`));
for (const signal of ["SIGINT","SIGTERM"]) process.on(signal,()=>server.close(async()=>{if(nativeReaper) clearInterval(nativeReaper);if(nativeServer) await new Promise(resolve=>nativeServer.close(resolve));await pool.end();await artifactStorage.close();process.exit(0);}));
