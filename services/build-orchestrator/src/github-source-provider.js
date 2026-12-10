import yauzl from "yauzl";
import { createWriteStream } from "node:fs";
import { mkdir, lstat, readdir } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { join, resolve, sep } from "node:path";

const MAX_ENTRIES = 20000;
const MAX_EXPANDED_BYTES = 500 * 1024 * 1024;

function openZip(buffer) {
  return new Promise((resolvePromise, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true, decodeStrings: true, validateEntrySizes: true }, (error, zip) => {
      if (error) reject(error); else resolvePromise(zip);
    });
  });
}

/** Extracts only regular files and directories from the GitHub ZIP for the exact commit. */
export function createGitHubCommitSourceProvider({ github, maxArchiveBytes = 100 * 1024 * 1024 } = {}) {
  if (!github?.downloadSourceArchive) throw new Error("GitHub App source archive adapter is required.");
  return Object.freeze({
    async materialize({ repository, ref, commitSha, destination }) {
      if (repository !== "josetdossantos/Nextory" || typeof ref !== "string" || !/^[a-f0-9]{40}$/i.test(commitSha)) {
        throw new Error("Only the allowlisted repository and immutable full commit SHA are accepted.");
      }
      const root = resolve(destination);
      const rootInfo = await lstat(root);
      if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink() || (await readdir(root)).length !== 0) throw new Error("Source destination must be a real empty directory.");
      const archive = await github.downloadSourceArchive({ repository, ref, commitSha: commitSha.toLowerCase(), maxBytes: maxArchiveBytes });
      if (!Buffer.isBuffer(archive) || archive.length === 0 || archive.length > maxArchiveBytes) throw new Error("GitHub source archive is invalid or exceeds its size limit.");
      const zip = await openZip(archive);
      return await new Promise((resolvePromise, reject) => {
        let entries = 0, expanded = 0, prefix = null, settled = false;
        const seen = new Set();
        const fail = error => { if (settled) return; settled = true; zip.close(); reject(error); };
        zip.on("error", fail);
        zip.on("end", () => { if (!settled) { settled = true; resolvePromise({ commitSha: commitSha.toLowerCase(), files: entries, expandedBytes: expanded }); } });
        zip.on("entry", entry => {
          (async () => {
            entries++;
            if (entries > MAX_ENTRIES) throw new Error("Source archive contains too many entries.");
            const raw = entry.fileName;
            if (typeof raw !== "string" || raw.includes("\\") || raw.startsWith("/") || /^[A-Za-z]:/.test(raw)) throw new Error("Unsafe archive path.");
            const parts = raw.split("/");
            if (parts[0] && !prefix) prefix = parts[0];
            if (!prefix || parts[0] !== prefix || parts.some(part => part === ".." || part === ".")) throw new Error("Archive path escapes repository root.");
            const relative = parts.slice(1).filter(Boolean).join("/");
            if (!relative) { zip.readEntry(); return; }
            const target = resolve(root, relative);
            if (target !== root && !target.startsWith(root + sep)) throw new Error("Archive entry escapes extraction directory.");
            const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
            const isDirectory = raw.endsWith("/");
            if (mode === 0o120000 || mode === 0o060000 || mode === 0o020000 || mode === 0o010000) throw new Error("Source archive contains a non-regular file.");
            if (seen.has(relative)) throw new Error("Source archive contains duplicate paths.");
            seen.add(relative);
            if (isDirectory) {
              await mkdir(target, { recursive: true, mode: 0o700 });
              zip.readEntry(); return;
            }
            expanded += entry.uncompressedSize;
            if (expanded > MAX_EXPANDED_BYTES) throw new Error("Expanded source archive exceeds size limit.");
            await mkdir(join(target, ".."), { recursive: true, mode: 0o700 });
            const stream = await new Promise((resolveStream, rejectStream) => zip.openReadStream(entry, (error, value) => error ? rejectStream(error) : resolveStream(value)));
            await pipeline(stream, createWriteStream(target, { flags: "wx", mode: 0o600 }));
            zip.readEntry();
          })().catch(fail);
        });
        zip.readEntry();
      });
    }
  });
}
