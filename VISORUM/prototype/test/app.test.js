import test from "node:test";
import assert from "node:assert/strict";
import "../app.js";
const { calculateProgress, createCourseDraft, scoreQuiz, serializeDemoState } = globalThis.VISORUM;

test("quiz scoring returns exact score and percentage", () => {
  assert.deepEqual(scoreQuiz({ q1: "b", q2: "a" }), { score: 2, total: 2, percentage: 100, passed: true });
  assert.equal(scoreQuiz({ q1: "a", q2: "b" }).percentage, 0);
});

test("progress counts unique completed units and caps at total", () => {
  assert.deepEqual(calculateProgress([0, 0, 1, 8], 3), { completed: 3, total: 3, percentage: 100 });
  assert.equal(calculateProgress([], 3).percentage, 0);
});

test("course drafts require content and are never published automatically", () => {
  assert.throws(() => createCourseDraft({ title: " ", description: "x" }), /required/);
  const draft = createCourseDraft({ title: "  Curso  ", description: " Objetivo " });
  assert.equal(draft.title, "Curso");
  assert.equal(draft.status, "draft");
  assert.equal(draft.published, false);
});

test("export contains only explicitly supplied demonstration state", () => {
  const data = JSON.parse(serializeDemoState({ completedLessons: [0], drafts: [], quizResult: null }));
  assert.equal(data.dataClassification, "fictional");
  assert.deepEqual(data.completedLessons, [0]);
  assert.deepEqual(data.drafts, []);
});