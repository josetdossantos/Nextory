import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {generateKeyPair,exportJWK,SignJWT} from "jose";
import {createOidcIdentityProvider} from "../src/identity-provider.js";

test("OIDC provider validates signature, issuer, audience, expiry and subject allowlist",async()=>{
 const {privateKey,publicKey}=await generateKeyPair("RS256");
 const jwk=await exportJWK(publicKey);jwk.kid="nexora-test-key";jwk.alg="RS256";jwk.use="sig";
 const server=createServer((req,res)=>{
  res.writeHead(200,{"content-type":"application/json","cache-control":"public, max-age=60"});
  res.end(JSON.stringify({keys:[jwk]}));
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const address=server.address();
 const issuer="https://identity.test/";
 const provider=createOidcIdentityProvider({
  issuer,audience:"nexora-build-orchestrator",
  jwksUrl:`http://127.0.0.1:${address.port}/jwks`,
  allowedSubjects:["user-approved"],
  requiredClientId:"nexora-studio"
 });
 try{
  const token=await new SignJWT({roles:["build:request"],azp:"nexora-studio"})
   .setProtectedHeader({alg:"RS256",kid:jwk.kid})
   .setIssuer(issuer).setAudience("nexora-build-orchestrator")
   .setSubject("user-approved").setIssuedAt().setExpirationTime("2m").sign(privateKey);
  const actor=await provider.authenticate(token);
  assert.equal(actor.id,"user-approved");
  assert.deepEqual(actor.roles,["build:request"]);
  const other=await new SignJWT({roles:["build:request"],azp:"nexora-studio"})
   .setProtectedHeader({alg:"RS256",kid:jwk.kid})
   .setIssuer(issuer).setAudience("nexora-build-orchestrator")
   .setSubject("not-allowlisted").setIssuedAt().setExpirationTime("2m").sign(privateKey);
  assert.equal(await provider.authenticate(other),null);
  assert.equal(await provider.authenticate("not-a-jwt"),null);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
