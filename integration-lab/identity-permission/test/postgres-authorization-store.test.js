import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresAuthorizationStore } from "../src/postgres-authorization-store.js";
import { IdentityManager } from "../src/identity-manager.js";
import { IdentityBoundGateway } from "../src/identity-bound-gateway.js";
import { PersistentIdentityBoundary } from "../src/persistent-identity-boundary.js";
import { PersistentPermissionManager } from "../src/persistent-permission-manager.js";
import { OperationGateway } from "../src/operation-gateway.js";
import { AuditLog } from "../src/audit-log.js";
import { fingerprintPayload } from "../src/permission-manager.js";
import { IsolatedWorkerSupervisor } from "../src/isolated-worker-supervisor.js";

const enabled = Boolean(process.env.DATABASE_URL);
const digest = "a".repeat(64);
const migration = await readFile(new URL("../db/migrations/001_authorization_store.sql", import.meta.url), "utf8");
const worker = fileURLToPath(new URL("./postgres-consumer-worker.js", import.meta.url));
const stateWorker = fileURLToPath(new URL("./postgres-state-worker.js", import.meta.url));

async function fixture() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const store = new PostgresAuthorizationStore(pool);
  await store.migrate(migration);
  return store;
}
function runStateWorker(tenant, principal, grantId) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [stateWorker, tenant, principal, grantId], { env: process.env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", b => out += b);
    child.stderr.on("data", b => err += b);
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(JSON.parse(out)) : reject(new Error(err)));
  });
}
function runWorker(tenant, approval) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [worker, tenant, approval, digest], {
      env: process.env, stdio: ["ignore", "pipe", "pipe"]
    });
    let out = "", err = "";
    child.stdout.on("data", b => out += b);
    child.stderr.on("data", b => err += b);
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(JSON.parse(out)) : reject(new Error(err)));
  });
}

test("PostgreSQL atomic approval consumption is single-use across processes", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-cross-process";
  const approval = "approval-" + randomUUID();
  await store.putApproval({
    tenantId: tenant, approvalId: approval, requestId: "cross-process-op",
    actorId: "actor-cross-process", capability: "build.run", resource: "project:alpha",
    access: "execute", purpose: "cross-process approval", risk: "R2",
    operationDigest: digest, expiresAt: new Date(Date.now() + 60_000), approvedBy: "human:test"
  });
  assert.equal(await store.consumeApproval({
    tenantId: tenant, approvalId: approval, operationDigest: "b".repeat(64)
  }), null);
  await store.close();
  const results = await Promise.all([runWorker(tenant, approval), runWorker(tenant, approval)]);
  assert.equal(results.filter(x => x.consumed).length, 1);
  assert.equal(results.filter(x => !x.consumed).length, 1);
});

test("revocation and consumed approval survive process restart", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-restart";
  const principal = "principal-restart";
  const grantId = "grant-restart-" + randomUUID();
  const approvalId = "approval-restart-" + randomUUID();
  await store.putGrant({
    tenantId: tenant, grantId, actorId: principal, capability: "build.run",
    resource: "project:alpha", access: "execute",
    expiresAt: new Date(Date.now() + 60_000)
  });
  await store.putApproval({
    tenantId: tenant, approvalId, requestId: "restart-op", actorId: principal,
    capability: "build.run", resource: "project:alpha", access: "execute",
    purpose: "restart approval", risk: "R2", operationDigest: digest,
    expiresAt: new Date(Date.now() + 60_000), approvedBy: "human:test"
  });
  await store.consumeApproval({tenantId:tenant,approvalId,operationDigest:digest});
  await store.revokeGrant(tenant, grantId);
  await store.revokePrincipal(tenant, principal);
  await store.close();

  const restarted = await fixture();
  assert.equal(await restarted.isGrantActive(tenant, grantId), false);
  assert.equal(await restarted.isPrincipalRevoked(tenant, principal), true);
  assert.equal(await restarted.consumeApproval({tenantId:tenant,approvalId,operationDigest:digest}), null);
  await restarted.close();
  const independentProcessState = await runStateWorker(tenant, principal, grantId);
  assert.deepEqual(independentProcessState, { principalRevoked: true, grantActive: false });
});

test("transaction rollback keeps grant state and audit atomic", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-transaction";
  const grantId = "grant-rollback-" + randomUUID();
  await store.putGrant({
    tenantId: tenant, grantId, actorId: "actor", capability: "test",
    resource: "test:resource", access: "write", expiresAt: new Date(Date.now()+60_000)
  });
  await assert.rejects(store.transaction(async tx => {
    await tx.revokeGrant(tenant, grantId);
    await tx.appendAudit({
      tenantId: tenant, outcome: "revoked", decisionCode: "REVOKED",
      metadata: { test: true }
    });
    throw new Error("force rollback");
  }));
  assert.equal(await store.isGrantActive(tenant, grantId), true);
  await store.close();
});

test("tenant boundary prevents reading another tenant's grant", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenantA = "tenant-isolation-a";
  const tenantB = "tenant-isolation-b";
  const grantId = "grant-isolation-" + randomUUID();
  await store.putGrant({
    tenantId: tenantA, grantId, actorId: "actor-a", capability: "test",
    resource: "resource:a", access: "read", expiresAt: new Date(Date.now()+60_000)
  });
  assert.equal(await store.isGrantActive(tenantA, grantId), true);
  assert.equal(await store.isGrantActive(tenantB, grantId), false);
  await store.close();
});

test("database failure is fail-closed and never returns an authorization", async () => {
  const unavailablePool = {
    query: async () => { throw new Error("database unavailable"); },
    connect: async () => { throw new Error("database unavailable"); },
    end: async () => {}
  };
  const store = new PostgresAuthorizationStore(unavailablePool);
  await assert.rejects(store.isPrincipalRevoked("tenant", "principal"));
});

test("persistent identity revocation is enforced by the identity-bound gateway", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-boundary-" + randomUUID();
  const identity = new IdentityManager({
    verifyProof: async proof => proof,
    trustedIssuers: ["nexora.test"]
  });
  const principal = await identity.authenticate({
    principalId: "principal:durable",
    principalType: "human",
    issuer: "nexora.test",
    authMethod: "test-verifier",
    assurance: "AAL2",
    authenticatedAt: Date.now()
  });
  const boundary = new PersistentIdentityBoundary({
    identityManager: identity, authorizationStore: store, tenantId: tenant
  });
  let operationCalls = 0;
  const bound = new IdentityBoundGateway({
    identityManager: boundary,
    operationGateway: { execute: async () => { operationCalls += 1; return { ok: true }; } }
  });
  await boundary.revoke(principal, "TEST_REVOKE");
  const result = await bound.execute(principal, { id: "op", capability: "test" }, {});
  assert.equal(result.ok, false);
  assert.equal(result.decision.code, "IDENTITY_REVOKED");
  assert.equal(operationCalls, 0);
  await store.close();
});

test("real identity-bound Gateway authorizes and consumes persisted approval atomically", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-real-gateway-" + randomUUID();
  const principalId = "principal:gateway-" + randomUUID();
  const identity = new IdentityManager({
    verifyProof: async proof => proof,
    trustedIssuers: ["nexora.test"]
  });
  const principal = await identity.authenticate({
    principalId, principalType: "human", issuer: "nexora.test",
    authMethod: "test-verifier", assurance: "AAL2", authenticatedAt: Date.now()
  });
  const payload = { target:"project:alpha", revision:"a1b2c3" };
  const request = {
    id:"persistent-gateway-op", capability:"build.run", resource:"project:alpha",
    access:"execute", purpose:"Run approved build", risk:"R2",
    approvalId:"persistent-gateway-approval"
  };
  await store.putGrant({
    tenantId:tenant, grantId:"persistent-gateway-grant", actorId:principalId,
    capability:request.capability, resource:request.resource, access:request.access,
    expiresAt:new Date(Date.now()+60_000)
  });
  await store.putApproval({
    tenantId:tenant, approvalId:request.approvalId, requestId:request.id,
    actorId:principalId, capability:request.capability, resource:request.resource,
    access:request.access, purpose:request.purpose, risk:request.risk,
    operationDigest:fingerprintPayload(payload),
    expiresAt:new Date(Date.now()+60_000), approvedBy:"human:explicit-test"
  });

  const permissions = new PersistentPermissionManager({ authorizationStore:store, tenantId:tenant });
  const audit = new AuditLog();
  let adapterCalls = 0;
  const operation = new OperationGateway({
    permissionManager:permissions, auditLog:audit,
    adapters:{ "build.run":async ({payload}) => { adapterCalls += 1; return {built:payload.revision}; } }
  });
  const identityBoundary = new PersistentIdentityBoundary({
    identityManager:identity, authorizationStore:store, tenantId:tenant
  });
  const gateway = new IdentityBoundGateway({identityManager:identityBoundary,operationGateway:operation});

  const tampered = await gateway.execute(principal,request,{...payload,revision:"changed-after-approval"});
  assert.equal(tampered.ok,false);
  assert.equal(tampered.decision.code,"APPROVAL_MISMATCH");
  assert.equal(adapterCalls,0);
  const first = await gateway.execute(principal,request,payload);
  assert.equal(first.ok,true);
  assert.deepEqual(first.result,{built:"a1b2c3"});
  const replay = await gateway.execute(principal,request,payload);
  assert.equal(replay.ok,false);
  assert.equal(replay.decision.code,"APPROVAL_REPLAYED");
  assert.equal(adapterCalls,1);
  await store.close();
});

test("authorization database outage blocks Gateway before adapter execution", async () => {
  const audit = new AuditLog();
  let adapterCalls = 0;
  const operation = new OperationGateway({
    permissionManager:{ authorize:async () => { throw new Error("database unavailable"); } },
    auditLog:audit,
    adapters:{ "build.run":async () => { adapterCalls += 1; } }
  });
  const result = await operation.execute({
    id:"db-outage",actorId:"actor",capability:"build.run",resource:"project:alpha",
    access:"execute",purpose:"outage test",risk:"R2"
  },{});
  assert.equal(result.ok,false);
  assert.equal(result.decision.code,"AUTHORIZATION_BACKEND_UNAVAILABLE");
  assert.equal(adapterCalls,0);
});

test("persistent grant revocation from database terminates non-cooperative Gateway worker", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-worker-revoke-" + randomUUID();
  const principalId = "principal:worker-" + randomUUID();
  const identity = new IdentityManager({
    verifyProof: async proof => proof, trustedIssuers:["nexora.test"]
  });
  const principal = await identity.authenticate({
    principalId, principalType:"human", issuer:"nexora.test",
    authMethod:"test-verifier", assurance:"AAL2", authenticatedAt:Date.now()
  });
  const grantId = "worker-grant-" + randomUUID();
  await store.putGrant({
    tenantId:tenant, grantId, actorId:principalId,
    capability:"sandbox.run", resource:"sandbox:long-job",
    access:"read", expiresAt:new Date(Date.now()+60_000)
  });
  const workerPath = fileURLToPath(new URL("./non-cooperative-worker.js", import.meta.url));
  const supervisor = new IsolatedWorkerSupervisor({workers:{"long-job":workerPath}});
  const permissions = new PersistentPermissionManager({authorizationStore:store,tenantId:tenant});
  const audit = new AuditLog();
  const operation = new OperationGateway({
    permissionManager:permissions, auditLog:audit,
    adapters:{"sandbox.run":supervisor.adapter("long-job",{timeoutMs:10_000})}
  });
  const identityBoundary = new PersistentIdentityBoundary({
    identityManager:identity, authorizationStore:store, tenantId:tenant
  });
  const gateway = new IdentityBoundGateway({identityManager:identityBoundary,operationGateway:operation});
  const pending = gateway.execute(principal,{
    id:"persistent-worker-op",capability:"sandbox.run",resource:"sandbox:long-job",
    access:"read",purpose:"persistent revocation test",risk:"R1"
  },{});
  await new Promise(resolve => setTimeout(resolve,250));
  assert.equal(await store.revokeGrant(tenant,grantId),true);
  const result = await pending;
  assert.equal(result.ok,false);
  assert.equal(result.error,"OPERATION_CANCELLED");
  assert.equal(audit.list()[0].outcome,"cancelled");
  await store.close();
});

test("transactional authorization rejects a principal revoked after identity lookup", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-revoked-authz-" + randomUUID();
  const actorId = "actor-revoked-" + randomUUID();
  await store.putGrant({
    tenantId:tenant, grantId:"revoked-authz-grant", actorId,
    capability:"sandbox.inspect", resource:"sandbox:item", access:"read",
    expiresAt:new Date(Date.now()+60_000)
  });
  await store.revokePrincipal(tenant,actorId,"REVOKED_BEFORE_AUTHZ");
  const permissions = new PersistentPermissionManager({authorizationStore:store,tenantId:tenant});
  const audit = new AuditLog();
  let adapterCalls = 0;
  const gateway = new OperationGateway({
    permissionManager:permissions, auditLog:audit,
    adapters:{"sandbox.inspect":async () => {adapterCalls += 1;}}
  });
  const result = await gateway.execute({
    id:"revoked-before-authz", actorId, capability:"sandbox.inspect",
    resource:"sandbox:item", access:"read", purpose:"revocation race",
    risk:"R1"
  },{});
  assert.equal(result.ok,false);
  assert.equal(result.decision.code,"IDENTITY_REVOKED");
  assert.equal(adapterCalls,0);
  await store.close();
});

test("persistent identity revocation terminates an active non-cooperative worker", {skip: !enabled}, async () => {
  const store = await fixture();
  const tenant = "tenant-identity-worker-" + randomUUID();
  const actorId = "principal:identity-worker-" + randomUUID();
  const identity = new IdentityManager({
    verifyProof: async proof => proof, trustedIssuers:["nexora.test"]
  });
  const principal = await identity.authenticate({
    principalId:actorId, principalType:"human", issuer:"nexora.test",
    authMethod:"test-verifier", assurance:"AAL2", authenticatedAt:Date.now()
  });
  await store.putGrant({
    tenantId:tenant, grantId:"identity-worker-grant", actorId,
    capability:"sandbox.run", resource:"sandbox:identity-job", access:"read",
    expiresAt:new Date(Date.now()+60_000)
  });
  const workerPath = fileURLToPath(new URL("./non-cooperative-worker.js", import.meta.url));
  const supervisor = new IsolatedWorkerSupervisor({workers:{"identity-job":workerPath}});
  const permissions = new PersistentPermissionManager({authorizationStore:store,tenantId:tenant});
  const audit = new AuditLog();
  const operation = new OperationGateway({
    permissionManager:permissions, auditLog:audit,
    adapters:{"sandbox.run":supervisor.adapter("identity-job",{timeoutMs:10_000})}
  });
  const identityBoundary = new PersistentIdentityBoundary({
    identityManager:identity, authorizationStore:store, tenantId:tenant
  });
  const gateway = new IdentityBoundGateway({identityManager:identityBoundary,operationGateway:operation});
  const pending = gateway.execute(principal,{
    id:"identity-worker-op",capability:"sandbox.run",resource:"sandbox:identity-job",
    access:"read",purpose:"identity revocation cancellation",risk:"R1"
  },{});
  await new Promise(resolve => setTimeout(resolve,250));
  await store.revokePrincipal(tenant,actorId,"REVOKED_DURING_EXECUTION");
  const result = await pending;
  assert.equal(result.ok,false);
  assert.equal(result.error,"OPERATION_CANCELLED");
  assert.equal(audit.list()[0].outcome,"cancelled");
  await store.close();
});
