import test from "node:test";
import assert from "node:assert/strict";
import { createCoverageReport, importChatGPTExport, searchConversations } from "../src/memory-bridge.js";

const fixture = [{
  id: "conv-001",
  title: "NEXA Memory",
  create_time: 1700000000,
  mapping: {
    a: { message: { id: "m1", author: { role: "user" }, create_time: 1700000001, content: { content_type: "text", parts: ["Como preservar nossa memória?"] } } },
    b: { message: { id: "m2", author: { role: "assistant" }, create_time: 1700000002, content: { content_type: "text", parts: ["Com um arquivo pesquisável e auditável."] } } },
  },
}, {
  id: "conv-002",
  title: "Projeto separado",
  messages: [{ id: "m3", role: "user", content: { parts: ["Outro assunto"] } }],
}];

test("imports ChatGPT mapping exports and preserves ids, roles and timestamps", () => {
  const archive = importChatGPTExport(fixture);
  assert.equal(archive.conversationCount, 2);
  assert.equal(archive.messageCount, 3);
  assert.equal(archive.conversations[0].messages[0].id, "m1");
  assert.equal(archive.conversations[0].messages[0].role, "user");
  assert.equal(archive.conversations[0].createdAt, 1700000000);
});

test("search returns matching conversation and source message id", () => {
  const archive = importChatGPTExport(fixture);
  const results = searchConversations(archive, "pesquisável");
  assert.equal(results.length, 1);
  assert.equal(results[0].conversationId, "conv-001");
  assert.equal(results[0].matchingMessages[0].id, "m2");
});

test("search is case-insensitive and bounded", () => {
  const archive = importChatGPTExport(fixture);
  assert.equal(searchConversations(archive, "NEXA", { limit: 1 }).length, 1);
  assert.deepEqual(searchConversations(archive, "   "), []);
});

test("rejects missing and duplicate stable ids", () => {
  assert.throws(() => importChatGPTExport([{ title: "no id" }]), /stable id/);
  assert.throws(() => importChatGPTExport([{ id: "same" }, { id: "same" }]), /Duplicate/);
});

test("coverage report does not claim complete source coverage", () => {
  const report = createCoverageReport(importChatGPTExport(fixture));
  assert.equal(report.importedConversationCount, 2);
  assert.equal(report.sourceCompleteness, "not-verifiable-without-comparing-the-original-export");
});
