import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, realpath, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { commandError } from "@aof/contracts/error";
import { writeText } from "@aof/foundation/fs";
import { closesEpoch } from "../lifecycle.mjs";
import { specPaths } from "../plan-store.mjs";
import { isSpecSignOff, parseFrontmatter, recordDoc, specReceipt as marker } from "../records.mjs";

const hash = value => createHash("sha256").update(value).digest("hex");
const pendingFile = item => path.join(item.dir, specPaths.pending);
const outcomeFile = item => path.join(item.dir, "OUTCOME.md");
const specFile = item => path.join(item.dir, "SPEC.md");
const optional = file => readFile(file, "utf8").catch(error => {
  if (error.code === "ENOENT") return null;
  throw error;
});
function refuse(message, code = "spec-close-conflict") {
  throw commandError(message, code, 409);
}

// Publish a nonempty directory by rename. A stale owner can be reclaimed by unlinking
// only its own token, never a successor's. An active owner never expires during a gate.
async function reclaim(lock) {
  try {
    const [owner] = await readdir(lock);
    if (owner) {
      const pid = /^(?<pid>[1-9]\d*)-[a-f0-9-]{36}$/u.exec(owner)?.groups.pid;
      if (!pid) return;
      try { process.kill(Number(pid), 0); return; }
      catch (error) { if (error.code !== "ESRCH") return; }
      await rm(path.join(lock, owner), { force: true });
    }
    await rmdir(lock);
  } catch (error) {
    if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(error.code)) throw error;
  }
}

export async function withSpecClose(item, fn) {
  const lock = path.join(tmpdir(), "aof-spec-close-" + hash(await realpath(item.dir)));
  const candidate = await mkdtemp(lock + "-");
  const owner = process.pid + "-" + randomUUID();
  const deadline = Date.now() + 30_000;
  try {
    await writeFile(path.join(candidate, owner), "");
    for (;;) {
      try { await rename(candidate, lock); break; }
      catch (error) {
        if (!["EEXIST", "ENOTEMPTY", "EPERM", "EACCES"].includes(error.code)) throw error;
        if (Date.now() >= deadline) refuse("Another process is closing " + item.ref + ". Retry shortly.", "spec-close-busy");
        await reclaim(lock);
        await sleep(25);
      }
    }
  } finally {
    await rm(candidate, { recursive: true, force: true });
  }
  try { return await fn(); }
  finally {
    await rm(path.join(lock, owner));
    await rmdir(lock).catch(error => {
      if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(error.code)) throw error;
    });
  }
}

const newline = text => text.includes("\r\n") ? "\r\n" : "\n";
const digest = text => text === null ? null : hash(text);

// The surgical writer changes exactly these two header lines. Keep the rest of
// the header and the full signed body in recovery's comparison, including whitespace.
function signedDigest(text) {
  return hash(text.replace(/^---\r?\n[\s\S]*?\r?\n---/u, header =>
    header.replace(/^(status|updated):[^\r\n]*/gmu, "$1:")));
}

function renderOutcome(snapshot, receipt) {
  const { ref, runId, at, revision, content, body } = snapshot;
  const eol = newline(body);
  const accepted = "[Accepted " + ref + "](SPEC.md#sign-off) at " + at + " · verify run " + runId
    + " · revision " + revision + " · content " + content + ".";
  const note = accepted + eol + marker(receipt) + eol + eol;
  const heading = /^## Delivered[ \t]*\r?$/mu.exec(body);
  return heading ? body.slice(0, heading.index) + note + body.slice(heading.index) : note + body;
}

// The status writer alone edits frontmatter. Bind its exact pre-image, the evidence,
// and the staged outcome to the same receipt, without hashing the generated receipt itself.
export async function prepareSpecClose({ item, source, revision, content, signOff, checks = [], at, runId, recheck }) {
  const meta = parseFrontmatter(source);
  if (item.type !== "milestone" || recordDoc(item) !== "SPEC.md" || meta.delivery !== "spec" || closesEpoch(meta.status)
      || ![revision, content, at, runId].every(value => typeof value === "string" && value.trim())
      || typeof recheck !== "function" || typeof signOff !== "string"
      || !signOff.includes("\n") || !isSpecSignOff(signOff.split("\n", 1)[0])) {
    refuse("A spec close requires an open owner, verified revision and generated sign-off.");
  }
  if (source.split("\n").some(isSpecSignOff)) refuse("Remove the existing sign-off from the open SPEC before retrying.");
  if (await optional(specFile(item)) !== source) refuse("The spec changed before staging " + item.ref + ".");
  const draft = await optional(outcomeFile(item));
  const title = meta.title || item.title || item.slug || item.ref;
  const eol = newline(source);
  const delivered = checks.map(check => check.description?.trim()).filter(Boolean).join(" ");
  const fallback = ["# " + item.ref + " · " + title + " — Outcome", "", "## Delivered", "", "### " + title,
    delivered || "The agreed [acceptance results](SPEC.md#sign-off) were verified.", ""].join(eol);
  const body = /^## Delivered[ \t]*\r?$/mu.test(draft ?? "") ? draft : fallback + (draft ? eol + draft : "");
  const summary = (source.endsWith("\n") ? eol : eol + eol) + signOff.trimEnd().replace(/\r?\n/gu, eol) + eol;
  const snapshot = { ref: item.ref, revision, content, at, runId, sourceHash: hash(source),
    draftHash: digest(draft), body, signedHash: signedDigest(source + summary) };
  const receipt = hash(JSON.stringify(snapshot));
  const staged = JSON.stringify({ schema: 1, receipt, snapshot }, null, 2) + "\n";
  await writeText(pendingFile(item), staged);
  return Object.freeze({
    receipt, suffix: summary + marker(receipt) + eol,
    async check(target, observed) {
      if (target.ref !== item.ref || (target.dir && await realpath(target.dir) !== await realpath(item.dir))
          || (observed !== undefined && observed !== source)) {
        refuse("The proposed sign-off does not match the current record for " + item.ref + ".");
      }
      await recheck();
      if (await optional(pendingFile(item)) !== staged
          || await optional(outcomeFile(item)) !== draft || await optional(specFile(item)) !== source) {
        refuse("The spec, outcome draft or pending close changed for " + item.ref + ". Recheck the current revision.");
      }
    },
    publish: () => recoverSpecClose(item),
  });
}

// Called under the owner's lock. A crash before the status write leaves an uncommitted
// proposal. A crash after it can publish only the bytes the signed receipt names.
export async function recoverSpecClose(item) {
  const staged = await optional(pendingFile(item));
  if (staged === null) return null;
  const spec = await readFile(specFile(item), "utf8");
  const meta = parseFrontmatter(spec);
  if (!closesEpoch(meta.status)) return null;
  let proposal;
  try { proposal = JSON.parse(staged); }
  catch { refuse("The pending spec close for " + item.ref + " is unreadable."); }
  const { schema, snapshot, receipt } = proposal ?? {};
  const footer = marker(receipt) + newline(spec);
  if (schema !== 1 || snapshot?.ref !== item.ref || meta.delivery !== "spec"
      || hash(JSON.stringify(snapshot)) !== receipt || !spec.endsWith(footer)
      || signedDigest(spec.slice(0, -footer.length)) !== snapshot.signedHash) {
    refuse("The staged outcome does not match the accepted spec for " + item.ref + ".");
  }
  const outcome = renderOutcome(snapshot, receipt);
  const draft = await optional(outcomeFile(item));
  if (draft !== outcome) {
    if (digest(draft) !== snapshot.draftHash) refuse("OUTCOME.md changed during publication. Preserve the edits and reconcile the draft before retrying.");
    await writeText(outcomeFile(item), outcome);
  }
  await rm(pendingFile(item));
  const { ref, revision, content, at, runId } = snapshot;
  return { ref, revision, content, at, runId, receipt };
}
