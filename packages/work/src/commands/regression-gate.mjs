import { beginVerification, verificationLine } from "../testing/verification-time.mjs";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { writeText } from "@aof/foundation/fs";
import {
  COMMIT_UNKNOWN,
  GATE_SCOPE,
  TARGETED_SCOPE,
  NO_LAUNCH_DETAIL,
  appendRegressionRow,
  detailCell,
  gateInstant,
  gateResult,
  isNotFinishedRow,
  newestRegressionRow,
  parseRegressionRows,
  regressionRecordPath,
  regressionLaunchRows,
  satisfiesDoor,
  scopeCell,
} from "../regression-record.mjs";

// Core supplies configured resolution, execution, notification and transition services.
export function createRegressionGateCommand({ collectAnswers = async () => [], execFile, gateToolchain, headCommit, isRunning, launchRunner, readRuns, reportDegrade = () => {}, requireLocalCheckout, resolveItemExact, resolveTestGate, resolveTestToolchain, runBounded, runTest, testRecord = null, gateScratch = null }) {
// `aof work regression-gate <ref>` — THE GATE RUN (milestone 96 / story 04, ADR-008 §1, §2).
// FF-9606 is its control.
//
// THIS IS NOT A NEW TEST RUN. `aof test --all` already computes the gate boolean (the whole tree
// ran, `src/commands/test.mjs`) and then discards it. This
// verb composes that same command body, records what it proved, and hands the door in
// `src/commands/item-status.mjs` something durable to read. Two seams already existed and this
// story rebuilds neither: the run is `runTest`'s, and the document's shape is
// `src/regression-record.mjs`'s.
//
// IT REFUSES A TREE IT CANNOT TRUST, AND THAT IS THE POINT OF THE VERB (ADR-008 §2). A downstream
// retrospective records two agents red-probing on one checkout and getting silently unreliable
// results; another records worktrees isolating source but not derived artefacts, the database or the
// git index. A gate that runs inside whichever lane happens to hold the tree measures that lane, not
// the milestone — so a dirty checkout is a coded refusal naming what is dirty, and the row names the
// commit the run actually ran against.
//
// THE GIT READS ARE THIS MODULE'S OWN, AND `laneChanges` IS DELIBERATELY NOT REUSED. That helper
// exists for the sweep, where a git fault must not delete a lane, so it swallows a non-zero status
// and answers `[]` — which HERE would render a broken git as a clean tree and let the gate run
// against a checkout nobody measured. Same command, opposite failure direction: this one fails
// CLOSED. The seam is injected all the same, so every row of the contract drives without a
// repository.
//
// THE RECORD'S OWN FILE IS EXCLUDED FROM THE DIRTINESS READ, and it has to be: the gate WRITES
// `REGRESSION.md` as its last act, so a second run would find the tree dirty because of the first
// run's evidence and refuse forever. A gate blocked by its own output is a gate that gets deleted.
// Nothing else is excluded — an untracked file under a source root can change what the suite
// contains, which is exactly the tree state this verb exists to refuse.
//
// PURE OVER ITS SEAMS, in `runTest`'s own idiom: every impure edge is injected and defaults to the
// shipped one, so each row of the contract drives without a repository or a child process and the
// SAME code path runs in production. `deps` is deliberately not part of the input schema — a seam is
// not something a caller of the CLI gets to choose.
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   milestone 96 / story 04 (ADR-008 §1, §2) — THE REGRESSION GATE'S RUN, the other half of the
//   door `work:status` above now holds. It composes the existing `aof test --all` body, refuses a
//   dirty checkout, and appends the run to the milestone's own `REGRESSION.md` — durability over a
//   boolean the test command already computed and discarded.


// THE VERB'S OWN REFUSAL, and the only one it adds: commit your work, or run the gate somewhere
// clean. It is not a test result, so nothing is recorded — a row is written only for a run that
// actually happened. The second refusal it can raise, `COMMIT_UNKNOWN`, belongs to the RECORD (both
// writers meet the same fact), so it is imported from there rather than spelled — or re-exported —
// a second time here.
const DIRTY_TREE = "regression-gate-dirty-tree";

// THE OPERATOR'S SETTINGS (144). The gate runs the project's declared whole-tree program, and the
// operator chooses HOW it runs — `--serial` for the plain test runner, `--jobs N` for the worker
// count — never WHAT it runs: the scope stays `all`, and no setting narrows anything. A setting the
// gate cannot honour is refused before the commit is resolved, so it costs nothing and writes no
// row: it is not a test result. Three codes, three repairs — drop one of two contradictory flags,
// pass a whole number, or declare where the worker count goes.
const SETTINGS_CONFLICT = "regression-gate-settings-conflict";
const JOBS_INVALID = "regression-gate-jobs-invalid";
const JOBS_UNDECLARED = "regression-gate-jobs-undeclared";

// A STOPPED GATE (160/ADR-005 §3): the driven run that launched it stopped, so the gate aborted its suite.
// A stop is not a test result, so nothing is recorded — the repair is to run the gate again.
const STOPPED = "regression-gate-stopped";
// A PROGRAM THAT DECLINED TO RUN (2026-12-21, ai-workforce-platform 22): the gate program refused before
// it ran a unit — a busy host, say — and said so on `# refused - <reason>`. Like a stop, that answers
// nothing about the code, so nothing is recorded and a `not-finished` row stays resumable.
const RUNNER_REFUSED = "regression-gate-runner-refused";
// 190/ADR-005 §1 — a resume's refusals, each its own repair. The tree changed: run the gate again. The
// newest row is not `not-finished`: there is nothing a resume could finish. The record of what finished
// is gone: run the gate again. And the project declares no way to tell its gate program which files to
// run or where to write its report, so a resume could only run the whole tree under a resume's name.
const RESUME_TREE_CHANGED = "regression-gate-resume-tree-changed";
const NOTHING_TO_RESUME = "regression-gate-nothing-to-resume";
const RESUME_REPORT_MISSING = "regression-gate-resume-report-missing";
const RESUME_UNDECLARED = "regression-gate-resume-undeclared";
// The name the stored sharded report goes by, beside the gate run's record.
const SHARDED_REPORT = "sharded-report";

// THE LAUNCH ENVIRONMENT (160/ADR-005 §1, m159/F-2). The suite inherits none of the session's `GIT_*`,
// `CLAUDE*` or `AOF_*` variables — an inherited `GIT_ASKPASS` turned a clone-credential case red — and
// keeps `AOF_GLOBAL_HOME`, the isolated home the suite must write under. Names compare case-insensitively,
// because Windows environment names are. A copy is returned: the gate's own environment is untouched, and
// its keep-alive still reads the driven run from it.
const DENIED_ENV_PREFIXES = Object.freeze(["GIT_", "CLAUDE", "AOF_"]);
const KEPT_ENV = Object.freeze(["AOF_GLOBAL_HOME"]);

function cleanLaunchEnv(env) {
  return Object.fromEntries(Object.entries(env ?? {}).filter(([name]) => {
    const upper = name.toUpperCase();
    return KEPT_ENV.includes(upper) || !DENIED_ENV_PREFIXES.some((prefix) => upper.startsWith(prefix));
  }));
}

// The two ways the gate's program runs, named on every row so a reader of the record can tell a
// sharded sign-off from a serial one without the run's logs.
const SERIAL = "serial";
const SHARDED = "sharded";

// ── THE GIT SEAM ─────────────────────────────────────────────────────────────────────────────

function defaultGit(args, { cwd, timeoutMs = 30000 } = {}) {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, timeout: timeoutMs, windowsHide: true }, (error, stdout, stderr) =>
      resolve({
        stdout: String(stdout ?? ""),
        stderr: String(stderr ?? ""),
        status: error ? (typeof error.code === "number" ? error.code : 1) : 0,
      }));
  });
}

const posix = (value) => String(value).split(path.sep).join("/");

// ── THE DRIVEN-RUN KEEP-ALIVE (2026-10-13) ───────────────────────────────────────────────────
// A driven session's liveness is its PostToolUse hook appending `{runId, at}` to
// `<AOF_RUN_ITEM_DIR>/runs/.heartbeats.ndjson`. A milestone verify that launches this gate and
// waits for it makes no tool call for the gate's whole run (~26 min sharded, longer on a loaded
// host), so the driver read a WORKING session as silent and killed it at `heartbeatMs` — 159's
// verify, three attempts. The gate inherits the session's env, so while the suite runs it appends
// the hook's exact bytes once a minute; outside a driven session nothing is written. The
// attempt's `startToCloseMs` still bounds a gate that never ends.
const KEEP_ALIVE_MS = 60_000;

// THE BEAT ALSO WATCHES THE RUN (160/ADR-005 §3). Each beat reads the driven run's record through the run
// store the core binding injects, and calls `onStopped` once that run is no longer running: a cancel-level
// loop stop killed the session and its driver settled it, or the run was reclaimed. The gate reads no stop
// request of its own — the run record is the one fact — and a drain, which lets the session finish, leaves
// the record running. A read that fails is reported and never read as a stop.
function keepDrivenRunAlive({ env = process.env, intervalMs = KEEP_ALIVE_MS, onStopped = null, readRuns: read = readRuns, isRunning: running = isRunning } = {}) {
  const itemDir = env.AOF_RUN_ITEM_DIR;
  const runId = env.AOF_RUN_ID;
  if (typeof itemDir !== "string" || itemDir.length === 0 || typeof runId !== "string" || runId.length === 0) return () => {};
  const runsDir = path.join(itemDir, "runs");
  const watch = typeof onStopped === "function" && typeof read === "function" && typeof running === "function";
  // Liveness bookkeeping never fails the gate: a beat that cannot be written is reported, not thrown.
  const beat = () => mkdir(runsDir, { recursive: true })
    .then(() => appendFile(path.join(runsDir, ".heartbeats.ndjson"), `${JSON.stringify({ runId, at: new Date().toISOString() })}\n`, "utf8"))
    .catch((error) => reportDegrade("regression-gate-keep-alive", error))
    .then(async () => (watch ? (await read({ dir: itemDir })).find((record) => record.runId === runId) ?? null : null))
    .then((record) => { if (record != null && !running(record)) onStopped(record); })
    .catch((error) => reportDegrade("regression-gate-run-watch", error));
  const first = beat();
  const timer = setInterval(beat, intervalMs);
  timer.unref?.();
  return Object.assign(() => clearInterval(timer), { first });
}

// Every path `git status --porcelain` reports, forward-slashed on every platform. A non-zero status
// — or a throw — is NOT an empty list here: it is `null`, and the caller refuses on it.
async function dirtyPaths(git, cwd) {
  let result;
  try {
    result = await git(["status", "--porcelain"], { cwd });
  } catch {
    return null;
  }
  if (result?.status !== 0) return null;
  return String(result.stdout ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    // porcelain v1: `XY <path>`, and a rename is `XY <old> -> <new>` — the NEW path is the one the
    // tree now holds. `??` marks an untracked file, which counts: a new suite file changes what the
    // run contains, and a gate that ignored it would be measuring a tree it did not have.
    .map((line) => line.slice(2).trim().split(" -> ").pop().replace(/^"|"$/g, ""))
    .filter(Boolean);
}

// ── THE SETTINGS ─────────────────────────────────────────────────────────────────────────────

function settingsRefusal(message, code, detail) {
  const error = commandError(message, code, 400);
  error.detail = detail;
  return error;
}

// `{ serial, jobs }` from the input, or a coded refusal. `jobs` arrives as the CLI's string or as a
// number from a programmatic caller, and only a whole number of at least one is a worker count.
function readSettings(input) {
  const serial = input?.serial === true;
  const raw = input?.jobs;
  if (raw == null) return Object.freeze({ serial, jobs: null });
  if (serial) {
    throw settingsRefusal(
      `--serial and --jobs ${raw} contradict each other: --serial runs the plain test runner, which takes no worker count. Pass one of them.`,
      SETTINGS_CONFLICT,
      { serial, jobs: raw },
    );
  }
  const jobs = typeof raw === "number" ? raw : /^\s*\d+\s*$/.test(String(raw)) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(jobs) || jobs < 1) {
    throw settingsRefusal(
      `--jobs ${JSON.stringify(String(raw))} is not a worker count — pass a whole number of at least 1.`,
      JOBS_INVALID,
      { jobs: raw },
    );
  }
  return Object.freeze({ serial, jobs });
}

// ── THE ROW'S DETAIL ─────────────────────────────────────────────────────────────────────────

// The program's own report lines the gate reads. The runner prints them; the gate parses nothing
// it would have to infer. Both streams, in the order `aof test` reads them.
const NOT_ISOLATED_LINE = /^# not isolated - (.+?)\s*$/gm;
// 160/ADR-006 — the units the runner killed (a stop, the budget, a unit's own limit) and the queue it left.
const NOT_FINISHED_LINE = /^# not finished - (.+?)\s*$/gm;
const NOT_STARTED_LINE = /^# not started: (\d+) units\s*$/m;
const REFUSED_LINE = /^# refused - (.+?)\s*$/m;
const SLOWEST_HEADING = /^# slowest files/;
const LOGS_LINE = /^# logs: (.+?)\s*$/m;

function programReport(observed) {
  const text = `${observed?.stdout ?? ""}\n${observed?.stderr ?? ""}`;
  const notIsolated = [...text.matchAll(NOT_ISOLATED_LINE)].map((match) => match[1]);
  const notFinished = [...text.matchAll(NOT_FINISHED_LINE)].map((match) => match[1]);
  const notStarted = Number(NOT_STARTED_LINE.exec(text)?.[1] ?? 0);
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((line) => SLOWEST_HEADING.test(line));
  const slowest = [];
  if (at >= 0) {
    slowest.push(lines[at]);
    for (const line of lines.slice(at + 1)) {
      if (!/^\s+\S/.test(line)) break;
      slowest.push(line);
    }
  }
  return Object.freeze({
    notIsolated: Object.freeze(notIsolated),
    notFinished: Object.freeze(notFinished),
    notStarted,
    refused: REFUSED_LINE.exec(text)?.[1] ?? null,
    slowest: Object.freeze(slowest),
    logs: LOGS_LINE.exec(text)?.[1] ?? null,
  });
}

// The program's `# refused - ` line is honoured only when its TAP agrees that nothing ran: no unit killed
// or left queued, no case passed, and no failure but the refusal's own point. A runner that printed the
// line after running units cannot use it to erase a real red.
async function ranNothing(printed, tap, read, reportPath) {
  const reason = printed.refused;
  if (!reason || printed.notFinished.length || printed.notIsolated.length || printed.notStarted > 0) return false;
  const cases = tap?.cases ?? [];
  const failures = tap?.failures ?? [];
  const point = "test-gate: " + reason;
  if (cases.length > 1 || failures.length > 1 ||
      cases.some(entry => entry.status !== "failed" || entry.name !== point) ||
      failures.some(failure => failure.case !== point)) return false;
  // A fresh scratch directory cannot contain a report from a prior attempt.
  // Even a partial checkpoint contradicts the runner's claim it never started.
  if (reportPath) {
    for (const file of [reportPath, reportPath + ".progress"]) {
      try { await read(file, "utf8"); return false; }
      catch (error) { if (error.code !== "ENOENT") return false; }
    }
  }
  return true;
}

// `<mode>[ --jobs N] · <min> min[ · over budget (<B> min)]` — how the run ran and how long it took.
// An overrun is LOGGED on the row and never turns it red: the budget is a measurement the next item
// works against, not a verdict on the code.
function runLine({ mode, jobs, minutes, budgetMinutes, overBudget }) {
  return `${mode}${jobs == null ? "" : ` --jobs ${jobs}`} · ${minutes.toFixed(1)} min`
    + `${overBudget ? ` · over budget (${budgetMinutes} min)` : ""}`;
}

// The detail cell, composed in ONE place and in ONE order: what failed, then what did not finish, then
// what is not isolated, then the run line — so a red row still leads with its failures, the units that ran
// out of time are named apart from them, and a green row is never empty.
function rowDetail({ red, outcome, failures, unfinished, notIsolated, run, ended, output = null, resumed = null, confirmation = null }) {
  const parts = [];
  if (outcome.launched === false) parts.push(NO_LAUNCH_DETAIL);
  // 190/ADR-005 §3 — a resumed run's row says what it resumed and how much of it ran again, first,
  // so the accept door's reader sees a combined row as one.
  if (resumed != null) parts.push(`resumed from ${resumed.from}: ${resumed.rerun} of ${resumed.total} units re-run`);
  if (confirmation != null) parts.push(`confirmed ${confirmation.token}: ${confirmation.reason}`);
  if (red) parts.push(failureDetail(outcome, failures, ended));
  if (unfinished != null) parts.push(unfinished);
  // A red row already says how the run ended, and an expired deadline is among the unfinished.
  if (output != null && !red && outcome.runner?.outcome !== "deadline-expired") parts.push(`the runner ${ended}`);
  if (notIsolated.length > 0) parts.push(`not isolated: ${notIsolated.join(", ")}`);
  if (output?.name != null) parts.push(`output: ${output.name}`);
  else if (output?.error != null) parts.push("output not saved");
  if (run != null) parts.push(runLine(run));
  return parts.length === 0 ? null : detailCell(parts.join(" · "));
}

// ── THE OUTPUT OF A RUN THAT NAMED NOTHING ───────────────────────────────────────────────────
//
// A non-zero run whose report names neither a failing case nor an unfinished unit is explained only by
// what its runner printed, and launching it again to watch costs one of the gate's two launches. So the
// captured streams are kept whole in a local file, and the command prints the end of each. The row names
// the file and never quotes it: the row is committed, and output can hold secrets.
const TAIL_LINES = 20;

function lastLines(text) {
  const kept = String(text ?? "").trimEnd();
  return Object.freeze(kept === "" ? [] : kept.split(/\r?\n/).slice(-TAIL_LINES));
}

function howEnded(outcome, observed) {
  if (outcome.runner?.outcome === "not-started") return "could not be started";
  if (observed?.signal != null) return `was killed by ${observed.signal}`;
  return `exited ${outcome.runner?.exitCode ?? "with no verdict"}`;
}

// A file that cannot be saved is reported and costs neither the row nor the verdict.
async function keepOutput({ observed, ended, record, projectRoot, commit, instant }) {
  const tail = Object.freeze({ stdout: lastLines(observed.stdout), stderr: lastLines(observed.stderr) });
  const none = { file: null, name: null, error: null, tail };
  if (record?.keepGateOutput == null) return Object.freeze(none);
  const text = [
    `# regression gate @ ${commit} · ${instant} · the runner ${ended}`,
    `# ${observed.message ?? observed.attempted ?? ""}`,
    "# ── stdout ──", observed.stdout ?? "",
    "# ── stderr ──", observed.stderr ?? "",
  ].join("\n");
  try {
    return Object.freeze({ ...none, ...await record.keepGateOutput(projectRoot, { instant, commit, text }) });
  } catch (error) {
    reportDegrade("regression-gate-output", error);
    return Object.freeze({ ...none, error: error?.message ?? String(error) });
  }
}

function outputLines(output) {
  if (output == null) return "";
  const lines = [];
  if (output.file != null) lines.push(`Output: ${output.file}`);
  else if (output.error != null) lines.push(`The runner's output could not be saved: ${output.error}`);
  for (const stream of ["stdout", "stderr"]) {
    if (output.tail[stream].length > 0) lines.push(`# last lines of ${stream}:`, ...output.tail[stream]);
  }
  return lines.map((line) => `\n${line}`).join("");
}

// ── THE BODY ─────────────────────────────────────────────────────────────────────────────────

/**
 * Run the gate for one item and append its row.
 *
 *   input — `{ ref, now, serial, jobs }`; `now` (ISO-8601 UTC-Z) is the established injected clock,
 *           never a flag; `serial` and `jobs` are the operator's settings for the run
 *   deps  — `{ projectRoot, config, resolve, git, runSuite, launch, clock, read, write, keepAlive,
 *           keepAliveMs, env, bounded, runs }`, every one defaulted to the shipped seam by the command
 *           below; `clock` times the run in ms, `env` is the gate's own environment (the keep-alive reads
 *           it, the suite gets its clean copy) and `runs` reads the driven run's record
 *
 * The order is load-bearing: the tree is checked BEFORE the settings, the settings BEFORE the commit
 * is resolved and the commit BEFORE the suite runs, so the hash the row names and the state the
 * suite saw are one fact, and a refusal costs nothing rather than a whole suite.
 */
async function checkTargeted(item, { projectRoot, config }, record = testRecord) {
  if (item.type !== "milestone" || !item.dir) return null;
  const { readTestingPlan, targetedEvidence } = await import("../testing/targeted.mjs");
  const plan = await readTestingPlan(item);
  if (!plan) return null;
  const policy = resolveTestGate(config);
  if (!policy.ok) throw commandError(policy.message, policy.code, 409);
  if (!policy.allowTargeted) {
    throw commandError("The project disables targeted regression with work.test.gate.allowTargeted. Resolve the Testing strategy before launching a gate.", "targeted-gate-disabled", 409);
  }
  return targetedEvidence({ item, projectRoot, plan, record, config });
}

async function runRegressionGate(input, deps = {}) {
  const requestedAt = Date.now();
  const {
    projectRoot,
    config,
    resolve,
    git = defaultGit,
    runSuite = runTest,
    launch = launchRunner,
    clock = Date.now,
    read = readFile,
    write = writeText,
    keepAlive = keepDrivenRunAlive,
    keepAliveMs = KEEP_ALIVE_MS,
    env = process.env,
    bounded = runBounded,
    runs = readRuns,
    answers = collectAnswers,
    // 190/ADR-005 — the test-record store and a scratch directory for the program's report and a
    // resume's file list. NULL BY DEFAULT, like `runTest`'s: only the CLI face hands them in, so a
    // suite driving the gate with a stub never files the stub's verdict as a record of a real tree.
    record = null,
    scratch = null,
  } = deps;

  const ref = typeof input?.ref === "string" ? input.ref.trim() : "";
  if (ref === "") throw commandError("A work ref is required.", "missing-ref", 400);

  // THE EXACT RESOLVER, and the local-checkout refusal behind it. A gate is evidence about a tree
  // this node holds; a ref answered from the mesh cache names a folder that is not here, and there
  // is no honest way to record a run against a checkout you do not have.
  const item = await resolve(ref);
  if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
  requireLocalCheckout(item, ref);
  if (deps.workDir) {
    const { checkChallenges } = await import("../decision-challenges.mjs");
    await checkChallenges(deps.workDir, item.ref);
  }

  const target = regressionRecordPath(item.dir);
  const ownPath = posix(path.relative(projectRoot, target));

  // (1) THE TREE, BEFORE ANYTHING ELSE.
  const dirty = await dirtyPaths(git, projectRoot);
  if (dirty == null) {
    throw commandError(
      `The regression gate could not read the state of ${projectRoot} — \`git status\` did not answer, so this checkout cannot be shown to be clean. A gate that ran here would be measuring a tree nobody measured.`,
      DIRTY_TREE,
      409,
    );
  }
  const offending = dirty.filter((file) => file !== ownPath);
  if (offending.length > 0) {
    const error = commandError(
      `The regression gate refuses a dirty checkout: ${offending.join(", ")}. `
        + "The gate runs where nothing else is writing (ADR-008 §2) — a run inside whichever lane "
        + "happens to hold the tree measures that lane, not the milestone. Commit or stash the "
        + "above, or run the gate in a clean checkout.",
      DIRTY_TREE,
      409,
    );
    error.detail = { ref: item.ref, dirty: offending };
    throw error;
  }

  // (2) THE SETTINGS, against the project's gate declaration. A malformed declaration is NOT
  // refused here: it is the toolchain's own refusal, and the run below records it as a red row —
  // the milestone's history should carry "the gate program does not compile". Only a worker count
  // with nowhere to go is refused, because that is the operator's setting, not the declaration.
  const settings = readSettings(input);
  const gateDeclared = resolveTestGate(config);
  if (settings.jobs != null && gateDeclared.ok === true && gateDeclared.gate?.jobsArgs == null) {
    throw settingsRefusal(
      `--jobs ${settings.jobs} has nowhere to go: the project declares no worker-count template for the gate (\`jobsArgs\` in its gate declaration), so the run cannot be told how many workers to use. Declare one, or drop --jobs.`,
      JOBS_UNDECLARED,
      { jobs: settings.jobs, gateDeclared: gateDeclared.gate != null },
    );
  }
  const gate = gateDeclared.ok === true ? gateDeclared.gate : null;
  const mode = settings.serial || gate == null ? SERIAL : SHARDED;

  // (3) THE COMMIT THE ROW WILL NAME, from the tree just shown to be clean.
  // `headCommit` is the SHIPPED read (`src/mesh/worktree.mjs`) — the same one the control side
  // stamps onto every dispatched directive, over the same injected exec seam. Its `null` on a fault
  // is exactly the answer this door wants: a checkout that cannot name its HEAD cannot produce a
  // readable row, so there is nothing here to soften.
  const commit = await headCommit(projectRoot, { exec: git });
  if (commit == null) {
    throw commandError(
      `The regression gate could not resolve HEAD in ${projectRoot}, so a run here could not name the commit it ran against — and a row without a commit is a row the record refuses to read back.`,
      COMMIT_UNKNOWN,
      409,
    );
  }

  // This path verifies recorded checks. It never launches the full program,
  // consumes a launch allowance, or turns a partial run into a whole-tree pass.
  const targetMinutes = config?.work?.test?.verificationMinutes;
  const timer = targetMinutes != null && record?.decisionDirectory
    ? await beginVerification({ dir: await record.decisionDirectory(projectRoot), ref, requestedAt,
      kind: input.resume ? "resume" : "gate", minutes: targetMinutes }) : null;
  const evidence = await checkTargeted(item, { projectRoot, config }, record);
  if (evidence != null) {
    if (input.resume || input.again || settings.jobs != null || settings.serial) {
      throw commandError("A targeted plan checks recorded suites. Omit whole-tree launch options.", "targeted-gate-options", 409);
    }
    const existing = await read(target, "utf8").catch(error => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    const row = { commit, instant: gateInstant(input.now), scope: TARGETED_SCOPE,
      result: gateResult({ passed: true }), detail: evidence };
    await write(target, appendRegressionRow(existing, row, displayPath(target)));
    const verification = await timer?.finish({ complete: true, result: row.result });
    return Object.freeze({ ref: item.ref, path: target, ...row, verification, satisfiesDoor: satisfiesDoor(row, evidence),
      appended: true, run: null, notIsolated: [], notFinished: [], slowest: [], logs: null, exit: 0 });
  }

  // (3b) A RESUME (190/ADR-005 §1) — checked after the tree is clean and before anything runs, so each
  // refusal launches nothing and appends nothing.
  const resumed = input?.resume === true
    ? await prepareResume({ item, target, read, record, projectRoot, gate: mode === SHARDED ? gate : null })
    : null;
  let confirmation = null;
  if (resumed == null) {
    if (item.type === "milestone" && config?.work?.regressionPreflight === true) {
      // The plan first: reassessing writes it, so a suite or a launch spent before that is spent twice.
      const { deliveryPlanIsCurrent } = await import("../plan-gate.mjs");
      const { readPlan } = await import("../plan-store.mjs");
      const plan = (await readPlan(item.dir))?.plan ?? null;
      if (!await deliveryPlanIsCurrent(item, plan, { config, readRuns: runs })) {
        const error = commandError("Gate held for " + item.ref + ". " + (plan ? "Its plan was assessed against an earlier delivery contract" : "It has no plan") +
          ", and acceptance would refuse it. Run aof work assess " + item.ref + ", commit the plan and repeat the preflight. No launch spent.",
          "regression-gate-plan-stale", 409);
        error.detail = { ref: item.ref };
        throw error;
      }
      // Recompute the selection here, even if a preview looked like a full run.
      // A refusal spends neither a launch nor a request for another launch.
      const preview = await runTest({ suggest: true, item: item.ref }, {
        projectRoot, config, record, items: async () => [item],
      });
      const due = preview.reconciliation?.due;
      if (preview.refusal || !preview.total || !due || due.length) {
        const why = preview.refusal?.message ?? (!preview.total ? "Cannot enumerate the suite inventory."
          : !due ? "Cannot verify the tested content."
          : due.length + " suggested suites require a current pass, including " + due.slice(0, 4).join(", ") + ".");
        const error = commandError("Gate held for " + item.ref + ". " + why +
          " Use aof test --suggest --item " + item.ref + " --json and run reconciliation.due with aof test <files> --item " +
          item.ref + ' --reason "regression preflight" using the same config. No launch spent.',
          "regression-gate-preflight", 409);
        error.detail = { ref: item.ref, base: preview.suggestion?.base, due, invalid: preview.reconciliation?.invalid };
        throw error;
      }
    }
    let existing = null;
    try { existing = await read(target, "utf8"); } catch (error) { if (error?.code !== "ENOENT") throw error; }
    const launches = regressionLaunchRows(existing == null ? [] : parseRegressionRows(existing, displayPath(target)));
    if (launches.length >= 2 || (timer?.remaining() === 0 && input.again?.trim())) {
      const { confirmLaunch, heldTrial } = await import("../testing/launch-decision.mjs");
      if (typeof input.again !== "string" || !input.again.trim()) {
        const hold = await heldTrial({ projectRoot, record, items: async () => [item] });
        if (hold) throw commandError(hold.message, hold.code, 409);
        throw commandError(
          `The regression gate for ${item.ref} has spent its two launches: ${launches.map((row) => `${row.commit} (${row.result})`).join(", ")}. `
          + `Hand over: record a blocker in milestone ${item.ref}'s STATE.md, or use the loop's question in a driven session. `
          + "Use aof test --failed for the confirming run's new reds. A further gate needs --again and the operator's recorded confirmation.",
          "regression-gate-runs-spent", 409);
      }
      // An interactive Claude Code session has no run record, so the reader is told which session
      // runs the gate. The variable only NAMES a transcript; an approval still comes from the reader.
      const recorded = await answers(item, { workspace: { projectRoot, config }, env, sessionId: env?.CLAUDE_CODE_SESSION_ID });
      confirmation = await confirmLaunch({ item, projectRoot, record, launches, answers: recorded,
        commit, reason: input.again, budgetMinutes: gate?.budgetMinutes, remaining: timer?.remaining() });
    }
  }
  if (timer?.remaining() === 0 && !resumed && !confirmation) {
    throw commandError("Verification is over its time target. No automatic whole-tree restart. Inspect prior timings and checkpoints before continuing.",
      "regression-gate-time-spent", 409);
  }
  let scratchDir = null;
  let reportPath = null;
  let filesPath = null;
  if (record != null && scratch != null && mode === SHARDED && gate?.reportArgs != null) {
    scratchDir = await scratch.make();
    reportPath = path.join(scratchDir, "report.json");
    if (resumed != null) {
      filesPath = path.join(scratchDir, "files.txt");
      if (resumed.checkpoint) await writeFile(filesPath + ".resume", JSON.stringify(resumed.checkpoint));
      await writeFile(filesPath, `${resumed.files.join("\n")}\n`, "utf8");
    }
  }
  // Sample before the launch and before appending REGRESSION.md. The ledger
  // for the resume itself is keyed *after* that append, as with legacy runs.
  const before = reportPath ? await record.openLedger({ projectRoot }) : null;
  const programInputs = { report: reportPath, files: filesPath, noLanes: resumed?.noLanes === true };

  // (4) THE RUN — the shipped command body, asked for the whole tree. Nothing about the selection is
  // re-decided here; `scope` and `widened` come back as `aof test` computed them. What the gate
  // injects is WHICH PROGRAM that body launches — the toolchain module composes the gate's program
  // from the declaration and the settings — and a tap on the launch, so the program's own report
  // lines (not isolated, slowest files, logs) reach the row. The clock brackets the call.
  //
  // THE LAUNCH IS CLEAN AND STOPPABLE (160/ADR-005): the program gets `cleanLaunchEnv` of the gate's
  // environment, a piped stdin and the abort signal the keep-alive fires when the driven run stops.
  // `runBounded` ends that stdin on an abort, and the sharded runner stops its own pool when it ends.
  let observed = null;
  const startedAt = Date.now();
  const started = clock();
  const controller = new AbortController();
  const launchEnv = cleanLaunchEnv(env);
  const stopKeepAlive = keepAlive({ env, intervalMs: keepAliveMs, readRuns: runs, onStopped: () => controller.abort() });
  await stopKeepAlive.first;
  const stoppable = { env: launchEnv, signal: controller.signal, stdin: "pipe" };
  const boundedLaunch = (spec) => bounded({ ...spec, signal: controller.signal, stdin: "pipe" });
  let outcome;
  try {
    outcome = await runSuite({ all: true }, {
      projectRoot,
      config,
      resolveToolchain: (declared, options) => {
        if (gateDeclared.ok !== true) return gateDeclared;
        const compiled = resolveTestToolchain(declared, options);
        if (!compiled.ok) return compiled;
        const left = timer?.remaining();
        // A continued checkpoint is still an overrun. Its original start survives.
        const available = left === 0 && (resumed || confirmation) ? timer.targetMs : left;
        const limited = available && mode === SHARDED && gate
          ? { ...gate, budgetMinutes: Math.min(gate.budgetMinutes ?? Infinity, available / 60_000) } : gate;
        const program = gateToolchain(compiled.toolchain, limited, { ...settings, ...programInputs });
        return { ok: true, toolchain: available == null ? program :
          { ...program, deadlineMs: Math.max(1, Math.min(compiled.toolchain.deadlineMs, program.deadlineMs, available)) } };
      },
      run: async (toolchain, files, options) => (observed = await launch(toolchain, files, { ...options, ...stoppable, launch: boundedLaunch })),
    });
  } finally {
    stopKeepAlive();
  }
  // A STOPPED RUN WRITES NO ROW: the suite was aborted, so it answered nothing about the code.
  if (controller.signal.aborted && (observed == null || observed.outcome === "aborted")) {
    const error = commandError(
      `The regression gate for ${item.ref} stopped: the driven run ${env.AOF_RUN_ID} is no longer running, so its suite was stopped and no row was written. Run the gate again.`,
      STOPPED,
      409,
    );
    error.detail = { ref: item.ref, runId: env.AOF_RUN_ID ?? null };
    throw error;
  }
  const runMs = clock() - started;
  const minutes = Number((runMs / 60000).toFixed(1));
  // A PROGRAM THAT DECLINED TO RUN WRITES NO ROW AND NO RECORD: a `red` row would bury a `not-finished`
  // one, so `--resume` would lose what finished, and a record would become every suite's latest run.
  const printed = programReport(observed);
  if (outcome.launched === true && outcome.runner?.outcome === "exited" &&
      outcome.runner.exitCode > 0 && await ranNothing(printed, outcome.report, read, reportPath)) {
    if (scratchDir != null) await scratch.remove(scratchDir);
    await timer?.finish({ startedAt, runMs, complete: false, result: "refused" });
    const error = commandError(
      `The gate program for ${item.ref} refused to run: ${printed.refused} Nothing ran, so no row was written`
        + `${resumed == null ? "" : ` and the not-finished run of ${resumed.from} can still be resumed`}. Run the gate again once that is resolved.`,
      RUNNER_REFUSED,
      409,
    );
    error.detail = { ref: item.ref, reason: printed.refused, resumable: resumed?.from ?? null };
    throw error;
  }

  // (5) THE ROW. A refusal from the run is recorded as RED rather than swallowed: the suite did not
  // answer, and "the toolchain is undeclared" is a thing the milestone's history should carry.
  // ADR-006 §4's precedence (`gateResult`): any failing case is red; otherwise a unit that did not finish,
  // a budget stop or the gate's own deadline expiring is not-finished; otherwise a passing run is green. A
  // refusal from the run stays red: the suite did not answer for a reason the code's own repair names.
  const { loadReport, evidenceDigest } = await import("../testing/checkpoint.mjs");
  const saved = await loadReport(read, reportPath, resumed?.checkpoint);
  const sharded = saved.report, progress = saved.summary;
  const failures = [...(outcome.report?.failures ?? [])];
  const report = progress ? { ...printed,
    notFinished: [...new Set([...printed.notFinished, ...progress.notFinished])],
    notStarted: Math.max(printed.notStarted, progress.notStarted.length), logs: progress.logs } : printed;
  // Confirmed failures must survive a hard stop before TAP has been flushed.
  if (!failures.length && progress?.failed.length) {
    for (const name of progress.failed) failures.push({ case: name, message: "failed in checkpoint" });
  }
  const after = before?.ok ? await record.openLedger({ projectRoot }) : null;
  const changed = reportPath != null && (!before?.ok || !after?.ok || before.key !== after.key);
  const invalid = saved.invalid || changed;
  const incomplete = saved.complete === false || (invalid && outcome.exit === 0);
  const deadlineExpired = outcome.runner?.outcome === "deadline-expired";
  const notFinished = outcome.refusal == null && (report.notFinished.length > 0 || report.notStarted > 0 || deadlineExpired || incomplete);
  const result = gateResult({ failures: failures.length, notFinished, passed: outcome.refusal == null && outcome.exit === 0 });
  const green = satisfiesDoor({ result, scope: GATE_SCOPE });
  const red = !green && !(notFinished && failures.length === 0);
  const unfinished = !notFinished ? null : `not finished: ${[
    ...report.notFinished,
    ...(changed ? ["tested content changed during the run"] : []),
    ...(saved.invalid ? ["missing or unreadable runner report"] : []),
    ...(saved.complete === false && !progress ? ["incomplete runner report"] : []),
    ...(progress ? [progress.completed + " of " + progress.registered + " cases verified"] : []),
    ...(report.notStarted > 0 ? [`${report.notStarted} units not started`] : []),
    ...(deadlineExpired ? [`the gate's own ${Math.round((outcome.runner?.deadlineMs ?? 0) / 60000)}-minute deadline expired`] : []),
  ].join(", ")}`;
  // The budget binds the sharded gate only (160/05 Q2): a serial run is never measured against it.
  const budgetMinutes = mode === SHARDED ? gate?.budgetMinutes ?? null : null;
  // A run that never launched has no wall time to report, so it carries no run line.
  const run = outcome.launched === true
    ? Object.freeze({
      mode,
      ...(progress ? { progress, resumedFrom: resumed?.from ?? null } : {}),
      jobs: mode === SHARDED ? settings.jobs : null,
      minutes,
      budgetMinutes,
      overBudget: budgetMinutes != null && minutes > budgetMinutes,
    })
    : null;
  const instant = gateInstant(input?.now);
  const ended = howEnded(outcome, observed);
  const unnamed = observed != null && outcome.refusal == null && outcome.exit !== 0 && failures.length === 0 && report.notFinished.length === 0;
  const output = unnamed ? await keepOutput({ observed, ended, record, projectRoot, commit, instant }) : null;
  const row = {
    commit,
    instant,
    scope: scopeCell({ scope: outcome.scope, widened: outcome.widened ?? [] }),
    result,
    detail: rowDetail({ red, outcome, failures, unfinished, notIsolated: report.notIsolated, run, ended, output, resumed, confirmation }),
  };

  // (6) THE APPEND — read-modify-write through the atomic seam. A malformed existing document stops
  // the write with its own coded refusal rather than being overwritten: the repair is by hand, and a
  // writer that truncated past it would destroy the history it exists to keep.
  let existing = null;
  try {
    existing = await read(target, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  await write(target, appendRegressionRow(existing, row, displayPath(target)));

  // (7) THE TEST RECORD (190/ADR-005 §2, §4). Every launched gate run is also an ADR-001 record of scope
  // `all`, so a later `aof test --all` on this content is answered from it; a run that did not
  // finish keeps its program's report beside the record, for its resume. Keyed AFTER the row is
  // appended: the row is the gate's own write, and keying before it would leave the record on a tree
  // that stopped existing the moment it was written — neither the UAT answer nor the resume's
  // same-content check could ever match it. A store that fails never costs the row.
  if (record != null && outcome.launched === true) {
    try {
      const ledger = await record.openLedger({ projectRoot });
      if (ledger.ok === true) {
        const attachment = invalid ? null : saved.continuation ?? sharded;
        const checksum = attachment && notFinished ? evidenceDigest(attachment) : null;
        const written = await record.writeRecord(ledger, {
          scope: GATE_SCOPE,
          askedScope: GATE_SCOPE,
          selected: GATE_SCOPE,
          widened: outcome.widened ?? [],
          gate: outcome.scope === GATE_SCOPE && (outcome.widened ?? []).length === 0,
          // A run that did not finish never EXITED with a verdict, whatever its exit code says: the
          // record leaf reads that, in the gate's own words and precedence (`gateResult`).
          outcome: notFinished ? "stopped" : "exited",
          failures: attributedGateFailures(failures, sharded),
          mode: "gate",
          // 210/ADR-006 — the milestone this gate ran for: a fix round after it measures against
          // the base that milestone's SPEC.md dates.
          item: item.ref,
          reason: confirmation?.reason ?? null,
          round: 0,
          runner: checksum ? { ...outcome.runner, checkpointDigest: checksum } : outcome.runner ?? null,
          parent: resumed?.parent ?? null,
          report: outcome.report == null ? null : { ok: outcome.report.ok, format: outcome.report.format, contradiction: outcome.report.contradiction },
          exit: green ? 0 : 1,
          wallMs: Math.round(minutes * 60_000),
          source: "gate",
        }, { instant: row.instant });
        if (checksum) await record.writeAttachment(ledger, written, SHARDED_REPORT, attachment);
      }
    } catch (error) {
      reportDegrade("regression-gate-record", error);
    }
  }
  if (scratchDir != null) await scratch.remove(scratchDir);
  const verification = await timer?.finish({ startedAt, runMs, complete: !notFinished && !outcome.refusal, result: row.result });

  return Object.freeze({
    ref: item.ref,
    ...(verification ? { verification } : {}),
    path: target,
    commit: row.commit,
    instant: row.instant,
    scope: row.scope,
    result: row.result,
    detail: row.detail,
    // The DOOR's own predicate, reported rather than re-derived by the caller — so an operator can
    // see, in this run's own output, whether the row it just wrote will satisfy the accept door.
    satisfiesDoor: satisfiesDoor(row),
    appended: true,
    run,
    notIsolated: report.notIsolated,
    notFinished: report.notFinished,
    slowest: report.slowest,
    logs: report.logs,
    output,
    exit: green ? 0 : 1,
  });
}

// THE RESUME'S PRECONDITIONS AND ITS FILES (190/ADR-005 §1, §2). The newest row must be `not-finished`;
// the run it names must be on THIS content; its stored report must still be there; and the gate
// program must be able to hear a file list. Only then is "what did not finish" answerable: every unit
// the report names as killed or never started, as the files it ran — a killed packed unit already comes
// back as all of its files — and the lanes, only when one of them is among them.
async function prepareResume({ item, target, read, record, projectRoot, gate }) {
  let text = null;
  try {
    text = await read(target, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const newest = text == null ? null : newestRegressionRow(parseRegressionRows(text, displayPath(target)));
  if (newest == null || !isNotFinishedRow(newest)) {
    const error = commandError(
      `Nothing to resume for ${item.ref}: its newest regression row is ${newest == null ? "absent" : `\`${newest.result}\``}, and only a \`not-finished\` row leaves units to finish. Run the gate without --resume.`,
      NOTHING_TO_RESUME,
      409,
    );
    error.detail = { ref: item.ref, newest: newest?.result ?? null };
    throw error;
  }
  if (gate?.filesArgs == null || gate?.reportArgs == null) {
    throw commandError(
      `A resume needs the gate program to be told which files to run and where to write its report — declare \`filesArgs\` and \`reportArgs\` in the project's gate declaration. Without them a resume could only run the whole tree under a resume's name.`,
      RESUME_UNDECLARED,
      409,
    );
  }
  const ledger = record == null ? null : await record.openLedger({ projectRoot });
  const prior = ledger?.ok === true ? await record.findGateRun(ledger, newest.instant) : null;
  if (prior != null && prior.key !== ledger.key) {
    const error = commandError(
      `The tree has changed since the gate run of ${newest.instant} stopped (tree ${prior.key.slice(0, 7)}, now ${ledger.key.slice(0, 7)}), and half a run of one tree plus half a run of another is no run of either. Run the gate again without --resume.`,
      RESUME_TREE_CHANGED,
      409,
    );
    error.detail = { ref: item.ref, from: prior.key, now: ledger.key };
    throw error;
  }
  const report = prior == null ? null : await record.readAttachment(ledger, prior, SHARDED_REPORT);
  const { evidenceDigest, recoverCheckpoint, legacyReport } = await import("../testing/checkpoint.mjs");
  const digest = prior?.runner?.checkpointDigest;
  const matches = prior?.item === item.ref && prior?.gate === true && isNotFinishedRow(prior)
    && ["platform", "arch", "node"].every(name => prior.environment?.[name] === ledger.environment?.[name])
    && report != null && (!digest || digest === evidenceDigest(report));
  if (matches && report.version === 1) {
    const recovered = recoverCheckpoint(report, digest);
    if (recovered) return { ...recovered, parent: prior.id, from: newest.instant };
  }
  if (!matches || report.version != null || !legacyReport(report)
      || (!report.notStarted.length && !report.notFinished.length)) {
    throw commandError(
      `The record of what the gate run of ${newest.instant} finished is gone — the store keeps its newest records only — and a resume with no record of what finished would be a guess. Run the gate again without --resume.`,
      RESUME_REPORT_MISSING,
      409,
    );
  }
  const lanes = new Set(report.lanes ?? []);
  const unitOf = new Map(Object.entries(report.units).flatMap(([unit, files]) => files.map((file) => [file, unit])));
  const unfinished = [...(report.notFinished ?? []), ...(report.notStarted ?? [])];
  const units = new Set(unfinished.map((key) => unitOf.get(key) ?? key));
  const files = [...new Set(unfinished.flatMap((key) => (lanes.has(key) ? [] : report.units[key] ?? [key])))].sort();
  return Object.freeze({
    from: newest.instant,
    files,
    noLanes: ![...units].some((unit) => lanes.has(unit)),
    rerun: units.size,
    total: Object.keys(report.units).length,
  });
}

// Match emitted case names to the report's units. Ambiguous names remain unknown.
function attributedGateFailures(failures, report) {
  const units = new Map();
  for (const entry of report?.failures ?? []) {
    for (const name of entry.cases ?? []) {
      const found = units.get(name) ?? new Set();
      found.add(entry.unit);
      units.set(name, found);
    }
  }
  return failures.map((failure) => {
    const found = units.get(failure.case);
    return { ...failure, file: found?.size === 1 ? [...found][0] ?? null : null };
  });
}

function failureDetail(outcome, failures, ended) {
  if (outcome.refusal != null) return `${outcome.refusal.code}: ${outcome.refusal.message}`;
  if (failures.length > 0) return failures.map((failure) => failure.case).join(", ");
  return `the runner ${ended} and enumerated no failure`;
}

// ── THE COMMAND ──────────────────────────────────────────────────────────────────────────────

const regressionGateCommand = {
  id: "work:regression-gate",

  // NO CALLER-SUPPLIED OUTPUT PATH and no scope flag, and `additionalProperties: false` makes both
  // refusals rather than conventions. The record's home is the item's own folder (ADR-008 §1), and
  // the run's scope is `all` by definition — a gate that could be asked to run a subset would be a
  // partial run wearing a gate's name, which is the shape §1 exists to keep out of the document.
  // `serial` and `jobs` (144) choose how the whole tree runs, never how much of it: `jobs` is a
  // string or a number so the body, not the schema, answers a non-number with the gate's own code.
  input: {
    type: "object",
    properties: {
      ref: { type: "string" },
      now: { type: "string" },
      serial: { type: "boolean" },
      jobs: { type: ["string", "number"] },
      resume: { type: "boolean" },
      again: { type: "string" },
    },
    required: ["ref"],
    additionalProperties: false,
  },

  async run(input, ctx) {
    return await runRegressionGate(input, {
      projectRoot: ctx.workspace.projectRoot,
      workDir: ctx.workspace.workDir,
      config: ctx.workspace.config,
      // THE EXACT RESOLVER, bound here — the command layer's job, and the one `runTest` is handed
      // for `--story` for the same reason: a slug fallback would record a near-miss story's run
      // under this item's name.
      resolve: (ref) => resolveItemExact(ctx, ref),
      // 190/ADR-005 — the record store and scratch, and only here: the CLI face is the one caller
      // whose gate program is the project's own.
      record: testRecord,
      scratch: gateScratch,
    });
  },

  cli: {
    route: ["work", "regression-gate"],
    spec: {
      usage: 'aof work regression-gate <ref> [--serial] [--jobs N] [--resume] [--again "<reason>"] [--json]',
      flags: {
        again: { type: "string", description: "reason for another gate, requiring the operator’s recorded confirmation after two launches" },
        serial: { type: "boolean", description: "run the project's plain test program instead of its declared gate program" },
        jobs: { type: "string", description: "the gate program's worker count, through its declared jobsArgs template" },
        resume: { type: "boolean", description: "re-run only the units the newest not-finished run left, on the same content, and record one row for the whole" },
      },
    },

    argv: (positionals, options = {}) => ({
      ref: positionals[0],
      ...(options.serial === true ? { serial: true } : {}),
      ...(options.jobs != null ? { jobs: options.jobs } : {}),
      ...(options.resume === true ? { resume: true } : {}),
      ...(options.again != null ? { again: options.again } : {}),
    }),

    // The verdict, the row's detail, then where the time went — the program's own slowest-files
    // block, unchanged, and its log directory — so the operator reads the run without opening it.
    render: (result) =>
      `${result.result === "green" ? "ok" : "not ok"} - regression gate ${result.ref} @ ${result.commit} `
        + `(scope ${result.scope}) — ${result.satisfiesDoor ? "may stand as the accept gate" : "does NOT satisfy the accept door"}`
        + `${result.detail == null ? "" : `\n${result.detail}`}`
        + `${result.slowest.length === 0 ? "" : `\n${result.slowest.join("\n")}`}`
        + `${result.logs == null ? "" : `\nLogs: ${result.logs}`}`
        + outputLines(result.output)
        + verificationLine(result.verification)
        + `\nAppended to ${displayPath(result.path)}.`,

    json: (result) => ({ ...result, path: displayPath(result.path) }),
    exit: (result) => result.exit,
  },
};

function displayPath(value) {
  return path.relative(process.cwd(), value) || ".";
}

return { checkTargeted, DIRTY_TREE, JOBS_INVALID, JOBS_UNDECLARED, NOTHING_TO_RESUME, RESUME_REPORT_MISSING, RESUME_TREE_CHANGED, RESUME_UNDECLARED, RUNNER_REFUSED, SETTINGS_CONFLICT, STOPPED, cleanLaunchEnv, regressionGateCommand, runRegressionGate };
}
