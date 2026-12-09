import pg from "pg";
import { createOidcIdentityProvider, createDatabasePermissionManager, createDatabaseOperationGateway } from "./identity-provider.js";
import { PostgresBuildStore } from "./postgres-store.js";
import { createGitHubAppAdapter } from "./github-app.js";
import { createPersistentOrchestrator } from "./persistent-service.js";
import { createOrchestratorHttpServer } from "./server.js";

const required=["DATABASE_URL","OIDC_ISSUER","OIDC_AUDIENCE","OIDC_JWKS_URL","OIDC_ALLOWED_SUBJECTS","GITHUB_APP_ID","GITHUB_APP_INSTALLATION_ID","GITHUB_APP_PRIVATE_KEY_PEM","GITHUB_WEBHOOK_SECRET","GITHUB_WORKFLOW_ID"];
for (const key of required) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);

const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==="true"?{rejectUnauthorized:true}:undefined,max:10});
const store=new PostgresBuildStore(pool);
await store.migrate();
const identityProvider=createOidcIdentityProvider({
  issuer:process.env.OIDC_ISSUER,audience:process.env.OIDC_AUDIENCE,
  jwksUrl:process.env.OIDC_JWKS_URL,
  allowedSubjects:process.env.OIDC_ALLOWED_SUBJECTS.split(",").map(x=>x.trim()).filter(Boolean),
  requiredClientId:process.env.OIDC_CLIENT_ID
});
const permissionManager=createDatabasePermissionManager(pool);
const operationGateway=createDatabaseOperationGateway(pool);
const github=createGitHubAppAdapter({
  appId:process.env.GITHUB_APP_ID,
  installationId:Number(process.env.GITHUB_APP_INSTALLATION_ID),
  privateKey:process.env.GITHUB_APP_PRIVATE_KEY_PEM.replace(/\\n/g,"\n")
});
const orchestrator=createPersistentOrchestrator({
  store,identityProvider,permissionManager,operationGateway,github,
  webhookSecret:process.env.GITHUB_WEBHOOK_SECRET,
  workflowId:Number(process.env.GITHUB_WORKFLOW_ID)
});
const server=createOrchestratorHttpServer(orchestrator);
const port=Number(process.env.PORT ?? 8080);
server.listen(port,"0.0.0.0",()=>process.stdout.write(`NEXORA Build Orchestrator listening on ${port}\n`));
for (const signal of ["SIGINT","SIGTERM"]) process.on(signal,()=>server.close(async()=>{await pool.end();process.exit(0);}));
