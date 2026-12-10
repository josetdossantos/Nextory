import test from "node:test";
import assert from "node:assert/strict";
import { createApprovalCenter, ApprovalCenterError, DRAFT_PULL_REQUEST_OPERATION } from "../services/nexora-approval-center/src/approval-center.js";

const SHA = "a".repeat(40);
function setup() {
  let clock = 1_700_000_000_000;
  const center = createApprovalCenter({ now: () => clock, ttlMs: 60_000, authorize: () => true });
  const input = { requestId: "draft-request-001", requesterId: "agent.nexora", repository: "josetdossantos/Nextory",
    baseRef: "main", headRef: "feat/nexora-example", headSha: SHA, title: "NEXORA: exemplo de Draft PR",
    body: "Alterações propostas para revisão." };
  return { center, input, advance: ms => { clock += ms; } };
}

test("creates a pending Draft PR approval request without calling GitHub", () => {
  const { center, input } = setup();
  const request = center.requestDraftPullRequest(input);
  assert.equal(request.status, "pending");
  assert.equal(request.operation, DRAFT_PULL_REQUEST_OPERATION);
  assert.equal(request.payload.headSha, SHA);
  assert.equal(request.payloadDigest.length, 64);
  assert.throws(() => center.requestDraftPullRequest(input), error => error.code === "REQUEST_EXISTS");
});

test("requires a different approver and exact reviewed payload digest", () => {
  const { center, input } = setup();
  const request = center.requestDraftPullRequest(input);
  assert.throws(() => center.approve({ requestId: input.requestId, approverId: input.requesterId, expectedDigest: request.payloadDigest }),
    error => error.code === "SELF_APPROVAL");
  assert.throws(() => center.approve({ requestId: input.requestId, approverId: "human.reviewer", expectedDigest: "0".repeat(64) }),
    error => error.code === "PAYLOAD_MISMATCH");
  assert.equal(center.approve({ requestId: input.requestId, approverId: "human.reviewer", expectedDigest: request.payloadDigest }).status, "approved");
});

test("does not allow the gateway to claim an unapproved or altered operation", () => {
  const { center, input } = setup();
  const request = center.requestDraftPullRequest(input);
  assert.throws(() => center.claimApprovedOperation({ requestId: input.requestId, executorId: "gateway.worker", expectedDigest: request.payloadDigest }),
    error => error.code === "NOT_APPROVED");
  center.approve({ requestId: input.requestId, approverId: "human.reviewer", expectedDigest: request.payloadDigest });
  assert.throws(() => center.claimApprovedOperation({ requestId: input.requestId, executorId: "gateway.worker", expectedDigest: "f".repeat(64) }),
    error => error.code === "EXECUTION_CONTEXT_MISMATCH");
});

test("claims an approved operation once and records a verified Draft PR result", () => {
  const { center, input } = setup();
  const request = center.requestDraftPullRequest(input);
  center.approve({ requestId: input.requestId, approverId: "human.reviewer", expectedDigest: request.payloadDigest });
  const operation = center.claimApprovedOperation({ requestId: input.requestId, executorId: "gateway.worker", expectedDigest: request.payloadDigest });
  assert.equal(operation.draft, true);
  assert.equal(operation.headSha, SHA);
  assert.throws(() => center.claimApprovedOperation({ requestId: input.requestId, executorId: "gateway.worker", expectedDigest: request.payloadDigest }),
    error => error.code === "NOT_APPROVED");
  const completed = center.completeExecution({ requestId: input.requestId, executorId: "gateway.worker",
    pullRequestNumber: 42, pullRequestUrl: "https://github.com/josetdossantos/Nextory/pull/42", draft: true, headSha: SHA });
  assert.equal(completed.status, "executed");
  assert.equal(completed.execution.pullRequestNumber, 42);
});

test("rejects a GitHub result that is not a draft or points at another commit", () => {
  const { center, input } = setup();
  const request = center.requestDraftPullRequest(input);
  center.approve({ requestId: input.requestId, approverId: "human.reviewer", expectedDigest: request.payloadDigest });
  center.claimApprovedOperation({ requestId: input.requestId, executorId: "gateway.worker", expectedDigest: request.payloadDigest });
  assert.throws(() => center.completeExecution({ requestId: input.requestId, executorId: "gateway.worker",
    pullRequestNumber: 42, pullRequestUrl: "https://github.com/josetdossantos/Nextory/pull/42", draft: false, headSha: SHA }),
    error => error.code === "GITHUB_RESULT_MISMATCH");
  assert.equal(center.getRequest({ requestId: input.requestId }).status, "failed");
});

test("supports rejection, revocation and expiration", () => {
  const { center, input, advance } = setup();
  const first = center.requestDraftPullRequest(input);
  center.reject({ requestId: input.requestId, actorId: "human.reviewer", reason: "Precisa de mais testes." });
  assert.equal(center.getRequest({ requestId: input.requestId }).status, "rejected");
  const secondInput = { ...input, requestId: "draft-request-002" };
  const second = center.requestDraftPullRequest(secondInput);
  center.approve({ requestId: secondInput.requestId, approverId: "human.reviewer", expectedDigest: second.payloadDigest });
  center.revoke({ requestId: secondInput.requestId, actorId: "human.owner", reason: "Mudança de escopo." });
  assert.equal(center.getRequest({ requestId: secondInput.requestId }).status, "revoked");
  const thirdInput = { ...input, requestId: "draft-request-003" };
  center.requestDraftPullRequest(thirdInput);
  advance(60_001);
  assert.equal(center.getRequest({ requestId: thirdInput.requestId }).status, "expired");
  assert.equal(first.status, "pending");
});

test("validates repository, refs and immutable source SHA", () => {
  const { center, input } = setup();
  assert.throws(() => center.requestDraftPullRequest({ ...input, repository: "attacker/repo", headSha: "latest" }),
    error => error.code === "INVALID_REQUEST");
});

test("denies all operations by default and enforces capability authorization", () => {
  const center = createApprovalCenter();
  const input = { requestId: "draft-request-999", requesterId: "agent.nexora", repository: "josetdossantos/Nextory",
    baseRef: "main", headRef: "feat/nexora-example", headSha: SHA, title: "NEXORA: permissão negada", body: "" };
  assert.throws(() => center.requestDraftPullRequest(input), error => error.code === "PERMISSION_DENIED");
  const restricted = createApprovalCenter({ authorize: ({ capability }) => capability.endsWith(":request") });
  const request = restricted.requestDraftPullRequest(input);
  assert.throws(() => restricted.approve({ requestId: input.requestId, approverId: "human.reviewer", expectedDigest: request.payloadDigest }),
    error => error.code === "PERMISSION_DENIED");
});
