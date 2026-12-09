import test from "node:test";
import assert from "node:assert/strict";
import { buildDockerArgs, matchesAllowedPath, validateImage, validateTask } from "../tools/nexora-agent-executor.mjs";
const image = "ghcr.io/nexora/agent-runner@sha256:" + "a".repeat(64);
test("requires immutable image digest", () => {
  assert.equal(validateImage(image), image);
  assert.throws(() => validateImage("ghcr.io/nexora/agent-runner:latest"), /digest/);
});
test("rejects unsafe task paths and malformed task data", () => {
  assert.throws(() => validateTask({ goal: "Implementar teste seguro", allowedPaths: ["../secrets"] }), /Invalid path/);
  assert.throws(() => validateTask({ goal: "curto", allowedPaths: ["src/**"] }), /Goal/);
  assert.throws(() => validateTask({ goal: "Implementar teste seguro", allowedPaths: [] }), /allowedPaths/);
});
test("matches only explicitly allowed paths", () => {
  assert.equal(matchesAllowedPath("src/agent.js", ["src/**"]), true);
  assert.equal(matchesAllowedPath("src/deep/agent.js", ["src/**"]), true);
  assert.equal(matchesAllowedPath("secrets/token.txt", ["src/**"]), false);
});
test("builds restrictive Docker arguments", () => {
  const args = buildDockerArgs({ image, workspace: "/tmp/workspace", taskFile: "/tmp/task.json", uid: 10001, gid: 10001 });
  for (const flag of ["--network=none", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges:true", "--user=10001:10001"]) assert.ok(args.includes(flag));
  assert.equal(args.includes("--privileged"), false);
  assert.equal(args.some(x => x.includes("docker.sock") || x.includes("GITHUB_TOKEN")), false);
});
