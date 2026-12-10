import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGitHubCommitSourceProvider } from "../src/github-source-provider.js";

const validZip = Buffer.from("UEsDBBQAAAAIABMdil27q1aOFAAAABIAAAAbAAAATmV4dG9yeS1hYmNkZWYvcGFja2FnZS5qc29uq1bKS8xNVbJSSsusKCktSlWqBQBQSwECFAMUAAAACAATHYpdu6tWjhQAAAASAAAAGwAAAAAAAAAAAAAAgAEAAAAATmV4dG9yeS1hYmNkZWYvcGFja2FnZS5qc29uUEsFBgAAAAABAAEASQAAAE0AAAAAAA==", "base64");
const traversalZip = Buffer.from("UEsDBBQAAAAIABUdil37OSuCBQAAAAMAAAAZAAAAcmVwby1hYmNkZWYvLi4vZXNjYXBlLnR4dEtKTAEAUEsBAhQDFAAAAAgAFR2KXfs5K4IFAAAAAwAAABkAAAAAAAAAAAAAAIABAAAAAHJlcG8tYWJjZGVmLy4uL2VzY2FwZS50eHRQSwUGAAAAAAEAAQBHAAAAPAAAAAAA", "base64");

test("GitHub source provider extracts files for the exact immutable commit", async () => {
  const commitSha = "a".repeat(40);
  let requested;
  const provider = createGitHubCommitSourceProvider({ github: { downloadSourceArchive: async args => { requested = args; return validZip; } } });
  const directory = await mkdtemp(join(tmpdir(), "nexora-source-test-"));
  try {
    const result = await provider.materialize({ repository: "josetdossantos/Nextory", ref: "main", commitSha, destination: directory });
    assert.equal(requested.commitSha, commitSha);
    assert.equal(requested.ref, "main");
    assert.equal(result.commitSha, commitSha);
    assert.equal(await readFile(join(directory, "package.json"), "utf8"), '{"name":"fixture"}');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("GitHub source provider rejects archive path traversal", async () => {
  const provider = createGitHubCommitSourceProvider({ github: { downloadSourceArchive: async () => traversalZip } });
  const directory = await mkdtemp(join(tmpdir(), "nexora-source-traversal-"));
  try {
    await assert.rejects(provider.materialize({ repository: "josetdossantos/Nextory", ref: "main", commitSha: "b".repeat(40), destination: directory }), /Unsafe archive path|escapes repository root/);
    assert.deepEqual(await readdir(directory), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("GitHub source provider rejects mutable refs and other repositories", async () => {
  const provider = createGitHubCommitSourceProvider({ github: { downloadSourceArchive: async () => validZip } });
  const directory = await mkdtemp(join(tmpdir(), "nexora-source-invalid-"));
  try {
    await assert.rejects(provider.materialize({ repository: "other/repo", ref: "main", commitSha: "main", destination: directory }), /allowlisted repository/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
