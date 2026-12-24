import { createHash, randomUUID } from "node:crypto";
import { copyFile, link, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { gateResult, isNotFinishedRow } from "../regression-record.mjs";

// Application composition supplies execution, graph and shared work services.
export function createTestRecord({ runBounded, reportDegrade = () => {} }) {
// THE TEST RECORD — milestone 190 / story 00 (ADR-001, ADR-002 §1, §4). FF-19001 and FF-19004 are
// its controls.
//
// A run of the suite on content that has not changed tells nobody anything new. The build
// terminator, three review lanes and the story verify each ask `aof test` the same question about
// the same diff, so a story used to pay for roughly seven runs to learn one fact. This leaf is how
// `aof test` remembers the first answer: every run it launches leaves one record, keyed to the
// exact content it ran on, and a repeat on that content is answered from the record.
//
// ── ONE WRITER, AND IT IS THE COMMAND (ADR-001 §1, FF-19001) ─────────────────────────────────
//
// The evidence is produced by the party that ran the suite, never by the party being checked —
// 96's rule, carried down to every run. So this module is the ONLY writer under
// `<git common dir>/aof/test-records/`, and nothing here takes a result from a caller: `write`
// is handed what the RUNNER observed, by `runTest`, after the runner returned.
//
// ── THE KEY IS THE CONTENT, UNTRACKED FILES INCLUDED (ADR-001 §2, FF-19004) ──────────────────
//
// m167/01 R1 is the near-miss this key exists to refuse: a stat-shaped fingerprint reused as a
// cache key served a new folder stale. So the key is the tree id git computes for the working
// tree with every untracked, non-ignored file added — built in a THROWAWAY index, because
// `git add -A` into the real one stages the operator's work (m40 R4). The throwaway starts as a
// copy of the real index so git's stat cache spares it re-hashing unchanged files.
//
// What the key does NOT see, named so it is a decision rather than a surprise: anything
// `.gitignore` excludes. A dependency changes the key through its lockfile; a hand edit inside
// `node_modules` does not, and `--fresh` is the repair for that.
//
// ── WHERE RECORDS LIVE (ADR-001 §5) ──────────────────────────────────────────────────────────
//
// Under the git COMMON dir: outside the tree, so writing one never changes a key, and shared by
// every worktree of one clone, so a review lane in a dispatched worktree is answered by a run
// its sibling made on the same content.

const VCS = "git";

// A key is a handful of sub-second git calls on any tree an inner loop runs in. A minute is a
// generous ceiling, named so there is no unbounded call.
const KEY_DEADLINE_MS = 60_000;

// The store's place under the git common dir, and how much of it is kept (ADR-001 §6). Records
// are evidence for one story's or one milestone's doors, not history: the history of a
// milestone's whole-tree runs stays in its `REGRESSION.md`.
const RECORD_DIR = Object.freeze(["aof", "test-records"]);
const RECORD_LIMIT = 200;


// How often a caller waiting on an in-flight run looks again.
const WAIT_POLL_MS = 250;

// A selection that ran everything. Spelled once, because "ran everything" and "ran these files"
// are the two shapes the match rule distinguishes.
const ALL = "all";

const posix = (file) => String(file).replaceAll("\\", "/");

// ── THE KEY ──────────────────────────────────────────────────────────────────────────────────

async function git(args, { cwd, launch, env }) {
  return await launch({ command: VCS, args, cwd, env, deadlineMs: KEY_DEADLINE_MS });
}

const answered = (observed) => observed.outcome === "exited" && observed.exitCode === 0;

// The content key for `projectRoot`, and the store it is filed under. `{ ok: false, reason }`
// outside a git repository: the run then happens exactly as it always did, and is not recorded.
async function treeKey({ projectRoot, launch = runBounded, env = process.env, item = null } = {}) {
  const located = await git(["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], { cwd: projectRoot, launch, env });
  if (!answered(located)) return Object.freeze({ ok: false, reason: "no git" });
  const [gitDir, commonDir] = String(located.stdout).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!gitDir || !commonDir) return Object.freeze({ ok: false, reason: "no git" });

  // A private directory, so the throwaway index never lands inside the git directory and a
  // killed process leaves nothing there to explain.
  const scratch = await mkdtemp(path.join(os.tmpdir(), "aof-tree-key-"));
  const index = path.join(scratch, "index");
  try {
    // The copy keeps the index's own timestamps (210/05): git trusts an entry's cached stat only
    // when the file is older than the index, so a copy stamped "now" would hide an edit made in the
    // same second as the last index write, at the same size — a stale key, answered as a match.
    await copyFile(path.join(gitDir, "index"), index).then(async () => {
      const { atime, mtime } = await stat(path.join(gitDir, "index"));
      await utimes(index, atime, mtime);
    }, (error) => {
      // A repository with nothing staged yet has no index; an empty throwaway is the same thing.
      if (error?.code !== "ENOENT") throw error;
    });
    const keyed = { cwd: projectRoot, launch, env: { ...env, GIT_INDEX_FILE: index } };
    const added = await git(["add", "-A"], keyed);
    if (!answered(added)) return Object.freeze({ ok: false, reason: "the working tree could not be read" });
    const written = await git(["write-tree"], keyed);
    const key = String(written.stdout ?? "").trim();
    if (!answered(written) || !/^[0-9a-f]{40,64}$/u.test(key)) {
      return Object.freeze({ ok: false, reason: "the working tree could not be read" });
    }
    const ledger = { ok: true, key, worktree: gitDir, store: path.join(commonDir, ...RECORD_DIR) };
    if (item != null) ledger.content = await testedTree(keyed, item, key);
    return Object.freeze(ledger);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

// Compute the evidence key from the very same private index as the ordinary
// ledger key. Only this owner's generated bookkeeping can change between
// testing and publication. SPEC, the plan, decisions and OUTCOME stay in scope.
async function testedTree(keyed, item, key) {
  // The ordinary review snapshot has no dependency on spec publication.
  const { specPaths } = await import("../plan-store.mjs");
  const { isCaseFile } = await import("../acceptor/spec-tests.mjs");
  const relative = posix(path.relative(keyed.cwd, item.dir));
  if (relative === ".." || relative.startsWith("../") || path.isAbsolute(relative)) {
    throw new Error("The tested milestone must be inside the project.");
  }
  const prefix = relative ? relative + "/" : "";
  const names = ["runs", specPaths.evidence, specPaths.pending, "REGRESSION.md"];
  const listed = await git(["--literal-pathspecs", "ls-files", "-z", "--", ...names.map(name => prefix + name)], keyed);
  if (!answered(listed)) throw new Error("Could not inspect the tested milestone.");
  const generated = listed.stdout.split("\0").filter(file => {
    if (!file.startsWith(prefix)) return false;
    const name = file.slice(prefix.length);
    return name === "REGRESSION.md" || name === specPaths.pending
      || (path.posix.dirname(name) === specPaths.tests && isCaseFile(path.posix.basename(name)))
      || ((/^runs\/(?:[^/]+\/)?[^/]+$/u.test(name) || path.posix.dirname(name) === specPaths.evidence)
        && /^(?:\d+|\d{8}T\d{9}Z-\d{4,})\.json$/u.test(path.posix.basename(name)));
  });
  if (generated.length === 0) return key;
  for (let start = 0; start < generated.length; start += 200) {
    const removed = await git(["update-index", "--force-remove", "--", ...generated.slice(start, start + 200)], keyed);
    if (!answered(removed)) throw new Error("Could not isolate the tested content.");
  }
  const written = await git(["write-tree"], keyed);
  const content = written.stdout?.trim();
  if (!answered(written) || !/^[0-9a-f]{40,64}$/u.test(content)) throw new Error("Could not identify the tested content.");
  return content;
}

async function specContent({ projectRoot, item }) {
  if (!item?.dir) throw new Error("The tested milestone needs a local checkout.");
  const tree = await treeKey({ projectRoot, item });
  if (!tree.ok) throw new Error(tree.reason);
  return tree.content;
}

// ── THE ENVIRONMENT IS PART OF THE MATCH, NOT THE KEY (ADR-001 §3) ───────────────────────────

function currentEnvironment(host = process) {
  const major = Number.parseInt(String(host.versions?.node ?? host.version ?? "").replace(/^v/u, ""), 10);
  return Object.freeze({ platform: host.platform, arch: host.arch, node: Number.isFinite(major) ? major : null });
}

const sameEnvironment = (a, b) => a?.platform === b?.platform && a?.arch === b?.arch && a?.node === b?.node;

// ── THE MATCH RULE (ADR-002 §1) ──────────────────────────────────────────────────────────────

// A selection is `"all"` or a sorted, de-duplicated list of suite files.
function selectionOf(files) {
  if (files === ALL) return ALL;
  return Object.freeze([...new Set((files ?? []).map(posix))].sort());
}

const covers = (ran, asked) => ran === ALL || (asked !== ALL && asked.every((file) => ran.includes(file)));
const identical = (ran, asked) => (ran === ALL || asked === ALL)
  ? ran === asked
  : ran.length === asked.length && ran.every((file, index) => file === asked[index]);

// A covering red can answer a subset only when all its failures name a suite.
// Exit-only reds and contradictory reports have no safely attributable failure set.
const attributedRed = (record) => record.failures?.length > 0
  && record.failures.every((failure) => typeof failure.file === "string" && failure.file.length > 0)
  && record.report?.contradiction !== true && record.report?.ok !== false;

function recordAnswers(record, { key, environment, selection }) {
  if (record?.key !== key || !sameEnvironment(record.environment, environment)) return false;
  const ran = selectionOf(record.selected);
  const asked = selectionOf(selection);
  if (isNotFinishedRow(record)) return false;
  if (record.result === GREEN) return covers(ran, asked);
  if (record.result === RED) return identical(ran, asked) || (attributedRed(record) && covers(ran, asked));
  return false;
}

// What a run's outcome was, in the gate's own words and by its own precedence (160/ADR-006 §4):
// the gate's rows become records in 190/02 (ADR-005 §4), and two vocabularies for one result
// would be two answers. A failing case is red; a deadline, or a runner that never started, is
// `not-finished` — neither is a verdict about the code; otherwise the exit code decides.
function resultOf({ outcome, exit, failures = [] }) {
  return gateResult({ failures: failures.length, notFinished: outcome !== "exited", passed: exit === 0 });
}

const GREEN = gateResult({ passed: true });
const RED = gateResult({ passed: false });

// ── THE STORE ────────────────────────────────────────────────────────────────────────────────

// `20261109T233038039Z`: fixed width, so a name sort is a time sort.
const compactInstant = (iso) => iso.replaceAll("-", "").replaceAll(":", "").replace(".", "");

const isRecordName = (name) => name.endsWith(".json");

async function recordNames(store) {
  try {
    return (await readdir(store)).filter(isRecordName).sort();
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
}

// Old records remain readable; unknown metadata and unattributed failures are explicit.
async function readRecord(file) {
  const record = await readJson(file);
  if (record == null) return null;
  return { ...record, reason: record.reason ?? null, mode: record.mode ?? null,
    worktree: record.worktree ?? null, parent: record.parent ?? null, round: record.round ?? null,
    item: record.item ?? null, baseline: record.baseline ?? null, stopped: record.stopped ?? null,
    failures: (record.failures ?? []).map((failure) => ({ ...failure, file: failure.file ?? null, preExisting: failure.preExisting ?? null })) };
}

// Every record on this key, newest first. The short key in the name spares parsing the rest.
async function recordsFor(store, key) {
  const short = key.slice(0, 12);
  const names = (await recordNames(store)).filter((name) => name.includes(`-${short}-`)).reverse();
  const records = [];
  for (const name of names) {
    const record = await readRecord(path.join(store, name));
    if (record?.key === key) records.push(record);
  }
  return records;
}

// The newest record that answers, or null. Newest first, so a flake that turned a green red on
// the same question answers red rather than with the older green.
async function findAnswer({ key, store, environment }, selection) {
  for (const record of await recordsFor(store, key)) {
    if (!recordAnswers(record, { key, environment, selection })) continue;
    const asked = selectionOf(selection);
    if (record.result !== RED || identical(selectionOf(record.selected), asked)) return record;
    const failures = record.failures.filter((failure) => asked === ALL || asked.includes(posix(failure.file)));
    return { ...record, failures, result: failures.length ? RED : GREEN, exit: failures.length ? record.exit : 0 };
  }
  return null;
}

// Raw history for selection and diagnostics, newest first. Crossing snapshots and
// hosts is intentional. Callers using it as evidence must validate provenance.
async function itemHistory({ store }, ref) {
  const matches = [];
  for (const name of (await recordNames(store)).reverse()) {
    const row = await readRecord(path.join(store, name));
    if (row?.item === ref && (row.source === "test" || row.source === "gate")) matches.push(row);
  }
  return matches;
}

// The keys are trees from the private index, including untracked work.
// A collected tree, a truncated answer or a failed comparison proves nothing.
async function changedInputs(projectRoot, base, content) {
  if (![base, content].every(key => /^[a-f0-9]{40,64}$/u.test(key))) return null;
  const diff = await git(["diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--name-only", "-z",
    base, content, "--"], { cwd: projectRoot, launch: runBounded, env: process.env }).catch(() => null);
  if (!diff || !answered(diff) || !diff.stdout?.endsWith("\0") || diff.truncated) return null;
  return diff.stdout.slice(0, -1).split("\0");
}

// What a plan says of its own assessment. The decisions these fields copy live in ARCHITECTURE.md
// and SECURITY.md, which are compared as files, so a reassessment that only catches up with them
// changes nothing the gate tested. The delivery method and the steps are not bookkeeping.
const ASSESSMENT_BOOKKEEPING = Object.freeze(["at", "stage", "judgement", "adrs", "security", "revision"]);

// A rebase can preserve a green row while replacing the code it tested.
// Compare trees, including local edits, without depending on a local run cache.
async function gateChanges(projectRoot, item, commit) {
  const read = async args => {
    const result = await git(args, { cwd: projectRoot, launch: runBounded, env: process.env });
    if (!answered(result) || result.truncated) throw new Error("Incomplete git comparison");
    return result.stdout;
  };
  try {
    if (!/^[a-f0-9]{7,64}$/u.test(commit)) return null;
    const base = (await read(["rev-parse", "--verify", commit + "^{commit}"])).trim();
    const { key } = await treeKey({ projectRoot });
    if (!key) return null;
    const files = await changedInputs(projectRoot, base, key);
    if (!files) return (await read(["rev-parse", base + "^{tree}"])).trim() === key ? [] : null;
    const prefix = posix(path.relative(projectRoot, item.dir)) + "/";
    const changed = [];
    for (const file of files) {
      const name = file.startsWith(prefix) ? file.slice(prefix.length) : "";
      if (/^(?:REGRESSION|VERIFICATION|RETROSPECTIVE|STATE|OUTCOME)\.md$|^FEEDBACK\.ndjson$/u.test(name) ||
          /^(?:runs\/(?:[^/]+\/)?\d{8}T\d{9}Z-\d{4,}\.json|observability\/snapshots\/[^/]+\/(?:agents\.json|report\.md))$/u.test(name)) continue;
      if (name === "SPEC.md" || name === "execution/plan.json") {
        const content = async tree => {
          const text = await read(["cat-file", "blob", tree + ":" + file]);
          if (name === "SPEC.md") return text.replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/u,
            header => header.replace(/^(?:status|updated):[^\r\n]*/gmu, ""));
          const plan = JSON.parse(text);
          for (const key of ASSESSMENT_BOOKKEEPING) delete plan.assessed[key];
          return JSON.stringify(plan);
        };
        if (await content(base) === await content(key)) continue;
      }
      changed.push(file);
    }
    return changed;
  } catch {
    return null;
  }
}

// Owner evidence survives publication bookkeeping only. The complete tested
// input, including the suite list, plan, config and decisions, must still match.
async function itemTests(ledger, ref) {
  return (await itemHistory(ledger, ref)).filter(row => row.source === "test" &&
    row.testedContent === ledger.content && Array.isArray(row.selected) &&
    sameEnvironment(row.environment, ledger.environment));
}

// One record by its id, or null: how a fix chain walks its `parent` links back (210/ADR-005).
async function readRecordById({ store }, id) {
  if (typeof id !== "string" || !/^[\w.-]+$/u.test(id)) return null;
  return await readRecord(path.join(store, `${id}.json`));
}

// Fix rounds start from this worktree's newest red in this environment, on any content.
async function findNewestRed({ store, worktree, environment }, { includeIncomplete = false } = {}) {
  if (!worktree) return null;
  for (const name of (await recordNames(store)).reverse()) {
    const record = await readRecord(path.join(store, name));
    if ((record?.result === RED || (includeIncomplete && record && isNotFinishedRow(record))) && record.worktree === worktree && sameEnvironment(record.environment, environment)) return record;
  }
  return null;
}

// Write a file whole or not at all: a reader can never see half a record or half a lock. `link`
// refuses an existing target, so the same call is the lock's exclusive create.
async function placeExclusive(target, text) {
  const staged = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(staged, text, "utf8");
  try {
    await link(staged, target);
  } finally {
    await unlink(staged).catch((error) => reportDegrade("test-record-staged-cleanup", error));
  }
}

// Write one record and prune the store to its newest RECORD_LIMIT. `fields` is what the runner
// observed, assembled by `runTest` — never a result handed in from outside the command.
//
// `instant` (190/ADR-005 §4) names the instant a regression gate stamped on its row, so the gate's
// record and its `REGRESSION.md` row name one moment, and a resume finds the one from the other.
async function writeRecord({ key, store, environment, worktree }, fields, { now = () => new Date(), pid = process.pid, instant: stamped = null, reserve = 0 } = {}) {
  await mkdir(store, { recursive: true });
  const instant = stamped ?? now().toISOString();
  const stem = `${compactInstant(instant)}-${key.slice(0, 12)}-${pid}`;
  const result = resultOf(fields);
  for (let attempt = 0; ; attempt += 1) {
    const id = attempt === 0 ? stem : `${stem}-${attempt}`;
    const record = Object.freeze({
      schema: 1,
      id,
      key,
      environment,
      instant,
      reason: fields.reason ?? null,
      mode: fields.mode ?? null,
      worktree: worktree ?? null,
      parent: fields.parent ?? null,
      round: fields.round ?? null,
      // 210/ADR-006, ADR-005 — the item a gate record was run for, the base a red was measured
      // against, and the latch a fix chain stopped on. Null when they did not apply.
      item: fields.item ?? null,
      ...(fields.testedContent ? { testedContent: fields.testedContent, binding: fields.binding, verifiedCount: fields.verifiedCount,
        skippedCount: fields.skippedCount ?? 0 } : {}),
      ...(fields.spec ? { spec: fields.spec } : {}),
      baseline: fields.baseline ?? null,
      stopped: fields.stopped ?? null,
      scope: fields.scope,
      askedScope: fields.askedScope ?? fields.scope,
      story: fields.story ?? null,
      selected: fields.scope === ALL ? ALL : selectionOf(fields.selected),
      widened: Object.freeze([...(fields.widened ?? [])]),
      gate: fields.gate === true,
      result,
      failures: Object.freeze((fields.failures ?? []).map((entry) => Object.freeze({ case: entry.case, message: entry.message ?? "", file: entry.file ?? null, preExisting: entry.preExisting ?? null }))),
      runner: fields.runner ?? null,
      report: fields.report ?? null,
      exit: fields.exit,
      wallMs: fields.wallMs ?? null,
      fresh: fields.fresh === true,
      // Which command ran the suite: `test`, or the regression `gate` (190/ADR-005 §4).
      source: fields.source ?? "test",
    });
    try {
      await placeExclusive(path.join(store, `${id}.json`), `${JSON.stringify(record, null, 2)}\n`);
      // A preflight can need one named receipt per suite, even for an
      // inventory larger than the ordinary 200-run history.
      await prune(store, RECORD_LIMIT + reserve);
      return record;
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
    }
  }
}

async function prune(store, limit) {
  const names = await recordNames(store);
  const pruned = names.slice(0, Math.max(0, names.length - limit));
  if (pruned.length === 0) return;
  // A pruned record takes its attachments with it: a stored report whose record is gone is a
  // report nobody can find again, and a resume must refuse rather than read it.
  const stems = pruned.map((name) => name.slice(0, -".json".length));
  const attachments = (await readdir(store)).filter((name) => stems.some((stem) => name.startsWith(`${stem}.`) && name.endsWith(ATTACHMENT_SUFFIX)));
  for (const name of [...pruned, ...attachments]) {
    await unlink(path.join(store, name)).catch((error) => {
      if (error?.code !== "ENOENT") reportDegrade("test-record-prune", error);
    });
  }
}

// ── ATTACHMENTS (190/ADR-005 §2) ─────────────────────────────────────────────────────────────
//
// What a gate run that did not finish leaves for its resume: the program's own report — each
// unit, and which were killed or never started — stored beside its record and pruned with it. Not
// a `.json` name, so a record listing never mistakes one for a record.
const ATTACHMENT_SUFFIX = ".attachment";
const attachmentPath = (store, record, name) => path.join(store, `${record.id}.${name}${ATTACHMENT_SUFFIX}`);

async function writeAttachment({ store }, record, name, value) {
  await placeExclusive(attachmentPath(store, record, name), `${JSON.stringify(value)}\n`);
}

async function readAttachment({ store }, record, name) {
  return await readJson(attachmentPath(store, record, name));
}

// The newest record a regression gate wrote with this row instant, ON ANY KEY: a resume needs to
// tell "the tree changed since that run" from "that run's record is gone", and only a search that
// ignores the key can.
async function findGateRun({ store }, instant) {
  const names = (await recordNames(store)).reverse();
  for (const name of names) {
    const record = await readRecord(path.join(store, name));
    if (record?.source === "gate" && record.instant === instant) return record;
  }
  return null;
}

// ── SINGLE-FLIGHT (ADR-002 §4) ───────────────────────────────────────────────────────────────
//
// The review lanes start together on one diff, so without this three runners start before any
// record exists. A caller that finds a run in flight that WOULD answer its question waits for
// that run's record instead. The wait is bounded by the toolchain's own deadline, a lock whose
// owner has gone or that is older than that deadline is reclaimed, and neither a reclaim nor a
// timeout is ever reported as a pass: the caller then runs the suite itself.

const selectionDigest = (environment, selection) => createHash("sha256")
  .update(JSON.stringify({ environment, selection: selectionOf(selection) }))
  .digest("hex")
  .slice(0, 16);

const lockPath = ({ key, store, environment }, selection) => path.join(store, `${key}.${selectionDigest(environment, selection)}.lock`);

function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}

async function locksFor({ key, store }) {
  let names;
  try {
    names = (await readdir(store)).filter((name) => name.startsWith(`${key}.`) && name.endsWith(".lock"));
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const locks = [];
  for (const name of names) {
    const file = path.join(store, name);
    locks.push({ file, owner: await readJson(file) });
  }
  return locks;
}

// Take the lock for this question, or say it is taken. Never waits.
async function tryLock(ledger, selection, { now = () => new Date(), pid = process.pid } = {}) {
  await mkdir(ledger.store, { recursive: true });
  const file = lockPath(ledger, selection);
  const owner = { pid, startedAt: now().toISOString(), token: randomUUID(), key: ledger.key, environment: ledger.environment, selected: selectionOf(selection) };
  try {
    await placeExclusive(file, JSON.stringify(owner));
    return Object.freeze({ ok: true, file, token: owner.token });
  } catch (error) {
    return Object.freeze({ ok: false, code: error?.code ?? "unknown", file });
  }
}

// Release a lock only while it is still ours: a waiter may have reclaimed it as stale and taken
// it, and unlinking that one would let a third caller start a runner beside the second.
async function releaseLock(lock) {
  if (lock?.ok !== true) return;
  const owner = await readJson(lock.file);
  if (owner?.token === lock.token) await unlink(lock.file).catch((error) => reportDegrade("test-record-lock-release", error));
}

// Reclaim through rename-then-unlink, so two reclaimers cannot both win, and a lock that was
// replaced between the read and the rename is put back. `false` when the lock could not be moved
// — on Windows a file a dead process held can refuse for a while — and the caller then runs
// without single-flight rather than looping on it.
async function reclaim(file, token) {
  const tomb = `${file}.${process.pid}.${randomUUID()}.reclaimed`;
  try {
    await rename(file, tomb);
  } catch (error) {
    return error?.code === "ENOENT";
  }
  const moved = await readJson(tomb);
  // EEXIST is the ordinary race: a successor already holds the path, and its lock is the live one.
  if (moved?.token !== token) {
    await link(tomb, file).catch((error) => {
      if (error?.code !== "EEXIST") reportDegrade("test-record-lock-restore", error);
    });
  }
  await unlink(tomb).catch((error) => reportDegrade("test-record-lock-reclaim", error));
  return true;
}

const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Before a run: an answering record, or the lock for this run, or — when single-flight could not
// be had — leave to run without it. Returns `{ answer }`, `{ lock, reclaimed }` or
// `{ lock: null, reclaimed, unlocked }`.
async function acquire(ledger, selection, {
  deadlineMs,
  now = () => new Date(),
  sleep = sleepFor,
  isAlive = processAlive,
  pid = process.pid,
  pollMs = WAIT_POLL_MS,
  ignoreAnswer = null,
} = {}) {
  const asked = selectionOf(selection);
  const began = now().getTime();
  let reclaimed = false;
  for (;;) {
    const answer = await findAnswer(ledger, asked);
    if (answer != null && answer.id !== ignoreAnswer) return Object.freeze({ answer, reclaimed });

    let waiting = false;
    for (const { file, owner } of await locksFor(ledger)) {
      const age = now().getTime() - Date.parse(owner?.startedAt ?? "");
      const stale = owner == null || !isAlive(owner.pid) || !(age <= deadlineMs);
      if (stale) {
        if (!(await reclaim(file, owner?.token))) {
          return Object.freeze({ lock: null, reclaimed, unlocked: "a stale lock could not be reclaimed" });
        }
        reclaimed = true;
        continue;
      }
      if (sameEnvironment(owner.environment, ledger.environment) && covers(selectionOf(owner.selected), asked)) waiting = true;
    }

    if (!waiting) {
      const lock = await tryLock(ledger, asked, { now, pid });
      if (lock.ok) return Object.freeze({ lock, reclaimed });
      if (lock.code === "EEXIST") continue;
      return Object.freeze({ lock: null, reclaimed, unlocked: `the lock could not be taken (${lock.code})` });
    }
    if (now().getTime() - began >= deadlineMs) {
      return Object.freeze({ lock: null, reclaimed, unlocked: "the run in flight outlived the deadline" });
    }
    await sleep(pollMs);
  }
}

// The git common dir of `projectRoot`, or null when git cannot name one.
async function commonDirectory(projectRoot) {
  const found = await git(["rev-parse", "--path-format=absolute", "--git-common-dir"],
    { cwd: projectRoot, launch: runBounded, env: process.env });
  const dir = String(found.stdout ?? "").trim();
  return answered(found) && path.isAbsolute(dir) ? dir : null;
}

// Keep operator holds outside the tested tree and common to all worktrees.
async function decisionDirectory(projectRoot) {
  const common = await commonDirectory(projectRoot);
  return common == null ? path.join(projectRoot, ".tmp", "gate-requests") : path.join(common, "aof", "gate-requests");
}

// The output of a gate run that failed without saying what failed. It sits beside the records, so
// keeping it neither dirties the tested tree nor changes a content key, and it outlives the worktree
// the gate ran in. Output can hold secrets: the file is the user's alone, and only `name` — relative
// to the clone, with no home directory in it — is fit for a committed row. Throws when it cannot write.
const GATE_OUTPUT_LIMIT = 20;

async function keepGateOutput(projectRoot, { instant, commit, text }) {
  const common = await commonDirectory(projectRoot);
  if (common == null) throw new Error("git named no common directory to keep it in");
  const dir = path.join(common, "aof", "gate-output");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${compactInstant(instant)}-${commit.slice(0, 7)}-${process.pid}.log`);
  await writeFile(file, text, { encoding: "utf8", flag: "wx", mode: 0o600 });
  try {
    const names = (await readdir(dir)).filter((name) => name.endsWith(".log")).sort();
    for (const name of names.slice(0, -GATE_OUTPUT_LIMIT)) await unlink(path.join(dir, name));
  } catch (error) {
    reportDegrade("gate-output-prune", error);
  }
  return Object.freeze({ file, name: posix(path.relative(path.dirname(common), file)) });
}

// The one entry `runTest` needs: the key, the store and the environment, bundled.
async function openLedger({ projectRoot, launch, env, host, item } = {}) {
  const keyed = await treeKey({ projectRoot, launch, env, item });
  if (!keyed.ok) return keyed;
  return Object.freeze({ ...keyed, environment: currentEnvironment(host) });
}

return { ALL, KEY_DEADLINE_MS, RECORD_DIR, RECORD_LIMIT, WAIT_POLL_MS, acquire, decisionDirectory, changedInputs, gateChanges, currentEnvironment, findAnswer, findGateRun, findNewestRed, itemHistory, itemTests, keepGateOutput, openLedger, readRecordById, readAttachment, recordAnswers, recordsFor, releaseLock, resultOf, specContent, treeKey, tryLock, writeAttachment, writeRecord };
}
