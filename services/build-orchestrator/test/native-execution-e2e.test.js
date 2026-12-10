import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { createServer } from "node:http";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PostgresNativeExecutionStore } from "../src/native-execution-store.js";
import { createNativeExecutionScheduler } from "../src/native-execution.js";
import { createNativeExecutionHttpServer } from "../src/native-execution-server.js";
import { createOidcIdentityProvider, createOidcWorkerIdentityProvider } from "../src/identity-provider.js";
import { createNativeWorkerSchedulerClient } from "../src/native-worker-client.js";
import { createGitHubCommitSourceProvider } from "../src/github-source-provider.js";
import { createDockerNodeSandbox, createNodeWorker } from "../src/node-worker.js";

const databaseUrl=process.env.TEST_DATABASE_URL;
const image=process.env.NEXORA_DOCKER_E2E_IMAGE;
const fixtureArchive=Buffer.from("UEsDBBQAAAAIAFIdil2DPQI7ZwAAAHYAAAAYAAAATmV4dG9yeS1lMmUvcGFja2FnZS5qc29uHYxBCoNAEAS/In0xgexicvQtXhbtwBCyIzOjEcS/x+RaRdWOWt5Ej8pNrSQ+mJ6yxWLEDSvNReup77nL3Ul8NJnD0e8IevxCndgkNgNm05Hu2WPSJfLHJHhpawlZ+R/rq70OwHF8AVBLAwQUAAAACABSHYpdlbBx1V0AAACTAAAAHQAAAE5leHRvcnktZTJlL3BhY2thZ2UtbG9jay5qc29ulY07DoAgFATvsjUSP50HsSdmMUQFfYohMdxdLDyAxRYzU+wNb1aih2cKYiq2rKxLZxRC4aIcLviSG13rupgljLN1C4evdArCPTrhgf6USIXNjLOZXr7x7s9DzvkBUEsBAhQDFAAAAAgAUh2KXYM9AjtnAAAAdgAAABgAAAAAAAAAAAAAAIABAAAAAE5leHRvcnktZTJlL3BhY2thZ2UuanNvblBLAQIUAxQAAAAIAFIdil2VsHHVXQAAAJMAAAAdAAAAAAAAAAAAAACAAZ0AAABOZXh0b3J5LWUyZS9wYWNrYWdlLWxvY2suanNvblBLBQYAAAAAAgACAJEAAAA1AQAAAAA=", "base64");
let pool,store;
before(async()=>{if(databaseUrl&&image){pool=new pg.Pool({connectionString:databaseUrl});store=new PostgresNativeExecutionStore(pool);await store.migrate();}});
after(async()=>{if(pool)await pool.end();});

test("PostgreSQL queue -> authenticated worker API -> immutable source -> Docker sandbox -> completion",{skip:!databaseUrl||!image},async()=>{
 const tenantId="e2e-"+randomUUID(),actorId="user-e2e-"+randomUUID(),workerId="worker-e2e-"+randomUUID();
 const scheduler=createNativeExecutionScheduler({store,authorize:async()=>({allow:true})});
 const {publicKey,privateKey}=await generateKeyPair("RS256");
 const jwk=await exportJWK(publicKey);jwk.kid="nexora-e2e-key";jwk.alg="RS256";jwk.use="sig";
 const jwksServer=createServer((req,res)=>{res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});res.end(JSON.stringify({keys:[jwk]}));});
 await new Promise(resolve=>jwksServer.listen(0,"127.0.0.1",resolve));
 const issuer=`http://127.0.0.1:${jwksServer.address().port}`,audience="nexora-native-e2e";
 const userIdentityProvider=createOidcIdentityProvider({issuer,audience,jwksUrl:issuer+"/.well-known/jwks.json",allowedSubjects:[actorId]});
 const workerIdentityProvider=createOidcWorkerIdentityProvider({issuer,audience,jwksUrl:issuer+"/.well-known/jwks.json",subjectBindings:{"worker-subject":{workerId,tenantId}}});
 const userToken=await new SignJWT({tenant_id:tenantId,roles:["native:execute"]}).setProtectedHeader({alg:"RS256",kid:jwk.kid}).setIssuer(issuer).setAudience(audience).setSubject(actorId).setIssuedAt().setExpirationTime("2m").sign(privateKey);
 const workerToken=await new SignJWT({tenant_id:tenantId,roles:["nexora:native-worker"]}).setProtectedHeader({alg:"RS256",kid:jwk.kid}).setIssuer(issuer).setAudience(audience).setSubject("worker-subject").setIssuedAt().setExpirationTime("2m").sign(privateKey);
 const server=createNativeExecutionHttpServer({scheduler,userIdentityProvider,workerIdentityProvider});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const baseUrl=`http://127.0.0.1:${server.address().port}/`;
 const cache=await mkdtemp(join(tmpdir(),"nexora-e2e-cache-"));
 try {
   const commitSha="e".repeat(40);
   const enqueue=await fetch(new URL("/v1/native/jobs",baseUrl),{
     method:"POST",headers:{authorization:"Bearer "+userToken,"content-type":"application/json","idempotency-key":"e2e-"+randomUUID()},
     body:JSON.stringify({projectId:"project-e2e",repository:"josetdossantos/Nextory",ref:"feat/nexora-build-center-agent-manager",commitSha,template:"node-test-v1",input:{packageManager:"npm",script:"test"}})
   });
   assert.equal(enqueue.status,202);
   const queued=await enqueue.json();
   const client=createNativeWorkerSchedulerClient({baseUrl,tokenProvider:async()=>workerToken});
   await client.registerWorker();
   const sourceProvider=createGitHubCommitSourceProvider({github:{downloadSourceArchive:async request=>{
     assert.equal(request.repository,"josetdossantos/Nextory");
     assert.equal(request.commitSha,commitSha);
     assert.equal(request.ref,"feat/nexora-build-center-agent-manager");
     return fixtureArchive;
   }}});
   const worker=createNodeWorker({
     worker:{id:workerId},tenantId,scheduler:client,sourceProvider,
     sandbox:createDockerNodeSandbox({image,npmCacheDirectory:cache})
   });
   const finished=await worker.runOnce();
   assert.equal(finished.status,"succeeded");
   const persisted=await pool.query("SELECT status,result,commit_sha FROM native_jobs WHERE id=$1 AND tenant_id=$2",[queued.id,tenantId]);
   assert.equal(persisted.rows[0].status,"succeeded");
   assert.equal(persisted.rows[0].commit_sha,commitSha);
   assert.match(persisted.rows[0].result.summary,/native-e2e-ok/);
 } finally {
   await new Promise(resolve=>server.close(resolve));
   await new Promise(resolve=>jwksServer.close(resolve));
   await rm(cache,{recursive:true,force:true});
 }
});
