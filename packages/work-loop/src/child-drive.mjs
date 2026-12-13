// packages/work-loop/src/child-drive.mjs — A LANE'S DRIVE IS A CHILD PROCESS (milestone 129 / story 02;
// ADR-005 §1, ADR-008 §1-§2; FF-12902).
//
// Three loop deaths on 2026-09-12 happened at the driver's kill of a finished session inside
// the loop's own process, and N PTY drivers in one process would multiply that surface by N.
// So the loop family never loads the session driver: per lane it spawns `aof work drive
// <phase> <ref> --run <id> [--fix <file>] --json` as a SEPARATE PROCESS through `runBounded`
// (72/ADR-001 §5 — the one bounded, shell-less spawn seam; this module is the ONLY place the
// family reaches it) and reads EXACTLY ONE JSON document from its stdout — the `--json` face's
// contract, success or refusal. A lane's death is then one lane's `runtime_offline`, never
// the loop's.
//
// 2026-09-24 — THE SEQUENTIAL DRIVE IS A CHILD TOO. `aof work loop 006` (another workspace,
// `sequential`, refine phase) died twice in one day at the same line — `tree-terminated ok:true`
// → `pty-released`, then nothing — while every lane child on the same host survived the same
// console-list kill with "AttachConsole failed" on its own stderr. The shell's in-process drive
// was the one PTY left inside the loop's process; `drivePhase` now reaches this seam too when
// the foreground launch hands it `ctx.spawnPhaseDrive`. So the answer's MAPPING to a drive
// outcome has two callers and one home here (`childDriveOutcome`), with the cancel grace and
// the fix file's path beside it.
//
// What this module does NOT do, by construction: it writes no run record (the child
// heartbeats the lent id; the parent settles it), prints nothing, imports no session driver
// and never a shell.
//
// 162/ADR-004 — THE DRIVE STATUS TICKER HANGS HERE, because this is the one seam every drive
// crosses. A caller that hands `status: { narrate, item }` gets a status line every five minutes
// while the child is pending, printed through ITS narrate (so `--quiet` silences it), and the
// ticker stops when the child settles. The ticker READS the lane's run record; it writes nothing.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createDriveStatus, withDriveStatus } from "./drive-status.mjs";

// A START CHILD'S OWN ACCOUNT (229 verify, F-02). A range member's loop runs as a start child, and its stdout is its
// printed account, never a document. So its launch writes its final act to the file this variable names, remedy
// included (the loop document's act drops it), and the lane runner reads it back. The launch reads the name and
// removes it from its own environment first, so no process it starts inherits it.
export const MEMBER_RESULT_ENV = "AOF_LOOP_RESULT_FILE";
export async function writeMemberResult(file, state, rawAct = null) {
  if (typeof file !== "string" || file.length === 0) return state;
  const act = state?.act ?? null;
  const remedy = act?.act === "halt" ? rawAct?.remedy ?? null : null;
  await writeFile(file, `${JSON.stringify({ act: remedy == null ? act : { ...act, remedy } })}\n`, "utf8");
  return state;
}
export const readMemberResult = (file) => readFile(file, "utf8").then((text) => JSON.parse(text), (error) => (error?.code === "ENOENT" ? null : Promise.reject(error)));

// THE CANCEL GRACE — the family's one named constant (129/04 ruling): how long an aborted
// child is given to exit on its own after its stdin is ended, before it is killed. NOT a config
// key: a knob on how long to wait for a child the operator has already cancelled twice is a
// knob nobody tunes.
export const LANE_CANCEL_GRACE_MS = 10000;

// The fix file's home — under the aof home (`AOF_GLOBAL_HOME` honoured), NEVER in a checkout
// (ADR-005 §3): a lane's `git add -A` would otherwise commit it.
// Application policy is supplied once; construction performs no I/O.
export function createChildDrive({ getRuntimeRoot, isPackaged, getCliEntry, runBounded, driveStatusServices = null }) {
  if (typeof getRuntimeRoot !== "function") throw new TypeError("createChildDrive: getRuntimeRoot is required");
  if (typeof isPackaged !== "function") throw new TypeError("createChildDrive: isPackaged is required");
  if (typeof getCliEntry !== "function") throw new TypeError("createChildDrive: getCliEntry is required");
  if (typeof runBounded !== "function") throw new TypeError("createChildDrive: runBounded is required");

  // The status ticker, composed only when its readers are supplied (a suite without them arms none).
  const driveStatus = driveStatusServices == null ? null : createDriveStatus(driveStatusServices);

  function loopFixFilePath(runId, { env } = {}) {
    return path.join(getRuntimeRoot(env), "loop-fixes", `${runId}.json`);
  }

  // 147/00 — THE HAND-OVER FILE'S HOME: `loop-repairs/<runId>.json` beside `loop-fixes/` under
  // the aof home, keyed by the REPAIR run's id, never inside a checkout (ADR-005 §3 — a lane's or
  // the primary's `git add -A` would otherwise commit it). The repair session reads it by the path
  // on its argv; it is kept after the drive, as the record of what the session was handed.
  function loopRepairFilePath(runId, { env } = {}) {
    return path.join(getRuntimeRoot(env), "loop-repairs", `${runId}.json`);
  }

  // 222/02 — THE REVIEW TRANSPORT'S HOME: `loop-reviews/<runId>.json` beside the other two, keyed by
  // the REVIEW run's id — the build run, the change baseline and, on a delta pass, the prior Blockers.
  function loopReviewFilePath(runId, { env } = {}) {
    return path.join(getRuntimeRoot(env), "loop-reviews", `${runId}.json`);
  }

  // childDriveOutcome(answer) — a `spawnLaneDrive` answer read as the driver outcome the settle
  // consumes: the document's own outcome when one parsed, `died` → `failed / runtime_offline`,
  // `timeout` → `failed / timeout`, `aborted` → `cancelled`, a refusal → `failed / agent_error`
  // carrying its code. A `failed` that names no reason is `agent_error`.
  //
  // 138/01 (ADR-003 §5) — a blocked session's SCREEN rides the document as `screen: { id }`, and it
  // crosses a process boundary, so its shape is checked, not trusted: only `{ id }` with an id of the
  // registry's own form passes, as `{ id }` and nothing else.
  const SCREEN_ID_RE = /^[a-z][a-z0-9-]{0,39}$/u;
  const documentScreen = (screen) => (screen != null && typeof screen === "object" && typeof screen.id === "string" && SCREEN_ID_RE.test(screen.id)
    ? { screen: { id: screen.id } }
    : {});

  function childDriveOutcome(answer) {
    const document = answer?.document ?? null;
    const outcome = answer?.outcome === "document"
      ? { outcome: document?.outcome ?? "failed", ...(document?.failureReason != null ? { failureReason: document.failureReason } : {}), ...(document?.sessionId != null ? { sessionId: document.sessionId } : {}), ...documentScreen(document?.screen) }
      : answer?.outcome === "timeout"
        ? { outcome: "failed", failureReason: "timeout" }
        : answer?.outcome === "aborted"
          ? { outcome: "cancelled" }
          : answer?.outcome === "refused"
            ? { outcome: "failed", failureReason: "agent_error", refusal: document?.code ?? null }
            : { outcome: "failed", failureReason: "runtime_offline" };
    if (outcome.outcome === "failed" && outcome.failureReason == null) outcome.failureReason = "agent_error";
    return outcome;
  }

  // Interpreter identity chooses the argument vector. Node needs core's CLI entry;
  // the packaged executable already is the CLI. Resolve the entry lazily so the
  // embedded bundle never evaluates an import.meta URL on its packaged branch.

  // How much of the child's stderr rides the answer: the last lines, for a narration of a
  // death. The whole stream is not carried — the child's own stderr is the child's own record.
  const STDERR_TAIL_LINES = 20;

  const REQUIRED = Object.freeze(["ref", "phase", "runId", "lane"]);

  // The child's stdout, read as ONE document: the whole trimmed stream parses to a non-null,
  // non-array object, or there is no document. `[]`, `"x"`, `null`, `42`, a truncated or
  // malformed body, trailing bytes after the document, or nothing at all are all "no document"
  // — the face pretty-prints, so a document spans lines, and nothing is ever extracted from a
  // longer stream. The PARSE decides, never the exit code alone.
  function parseDocument(stdout) {
    const text = typeof stdout === "string" ? stdout.trim() : "";
    if (text.length === 0) return null;
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return null;
    }
    return parsed != null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  }

  // The last N lines of stderr as an ARRAY, `[]` when empty; a trailing newline yields no
  // empty trailing line.
  function stderrTail(stderr) {
    const text = typeof stderr === "string" ? stderr : "";
    if (text.length === 0) return [];
    const lines = text.split(/\r?\n/u);
    if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
    return lines.slice(-STDERR_TAIL_LINES);
  }

  // spawnLaneDrive({ ref, phase, runId, lane, fixFile, answerFile, haltFile, thinking, model, all, env, deadlineMs, signal, graceMs, spawnChild, status })
  // → { outcome, document, exitCode, stderrTail, spawn }
  //
  //   outcome   "document" | "refused" | "died" | "timeout" | "aborted"
  //   document  the parsed document, or null when none parsed
  //   exitCode  the child's exit code, or null when none
  //   stderrTail the last lines of stderr, an array
  //   spawn     `runBounded`'s own result, verbatim
  //
  // `cwd` is the lane; `env` is the parent's plus the caller's additions (`AOF_GLOBAL_HOME`
  // included); `stdin: "pipe"` is the cancel channel (task 01) — `signal`/`graceMs` end it,
  // wait, then kill through the seam. `spawnChild` is injectable for the suites, mirroring
  // `runBounded`'s own seam. A missing `ref`/`phase`/`runId`/`lane` is a caller error and
  // throws before any spawn — never a `died`. `status` (optional, 162/ADR-004) arms the status
  // ticker for the life of the spawn.
  // THE FAMILY'S ONE SPAWN (FF-12902): every child this module starts — a lane drive, and 229/04's start children —
  // is this bounded, shell-less process, in its own console.
  async function boundedChild({ args, cwd, env, deadlineMs, signal, graceMs, spawnChild }) {
    return await runBounded({
      command: process.execPath,
      args,
      cwd,
      env: { ...process.env, ...(env ?? {}) },
      stdin: "pipe",
      // 129/06 F-63 — the lane child holds its OWN console: the session it drives is killed with a
      // console-scoped kill (node-pty's ConPTY console-list agent) and that kill must never reach
      // the loop's console (loop death #5, 2026-09-15). A no-op off win32.
      ownConsole: true,
      ...(deadlineMs == null ? {} : { deadlineMs }),
      ...(signal == null ? {} : { signal }),
      ...(graceMs == null ? {} : { graceMs }),
      ...(spawnChild == null ? {} : { spawnChild }),
    });
  }

  async function spawnLaneDrive({
    ref,
    phase,
    runId,
    lane,
    fixFile,
    answerFile,
    haltFile,
    reviewFile,
    thinking,
    model,
    runtime,
    all,
    autonomous,
    env,
    deadlineMs,
    signal,
    graceMs,
    spawnChild,
    status,
  } = {}) {
    const given = { ref, phase, runId, lane };
    for (const key of REQUIRED) {
      if (typeof given[key] !== "string" || given[key].length === 0) {
        throw new TypeError(`spawnLaneDrive: "${key}" is required and must be a non-empty string.`);
      }
    }

    // 131/03 (ADR-003 §7) — a re-drive with the operator's answer names its ask file. It rides
    // WITHOUT the fix (the fix was the session's first turn), so the two together are a caller error.
    const withFix = typeof fixFile === "string" && fixFile.length > 0;
    const withAnswer = typeof answerFile === "string" && answerFile.length > 0;
    if (withFix && withAnswer) throw new TypeError("spawnLaneDrive: \"answerFile\" and \"fixFile\" cannot ride one drive.");
    // 147/00 — a REPAIR drive names its hand-over file: the hand-over is the whole brief of the
    // session, so a fix beside it is a caller error. An ANSWER may ride with it (2026-11-14): a repair
    // that asked the operator is re-driven with the answer, and `drive repair` needs its hand-over
    // on every drive, the answering one included.
    const withHalt = typeof haltFile === "string" && haltFile.length > 0;
    if (withHalt && withFix) throw new TypeError("spawnLaneDrive: \"haltFile\" rides a repair drive without \"fixFile\".");
    // 222/02 — a CODE REVIEW drive names its pass transport; a review fixes nothing, so a fix beside it
    // is a caller error.
    const withReview = typeof reviewFile === "string" && reviewFile.length > 0;
    if (withReview && withFix) throw new TypeError("spawnLaneDrive: \"reviewFile\" rides a review drive without \"fixFile\".");
    const verb = [
      "work", "drive", phase, ref,
      "--run", runId,
      ...(withAnswer ? ["--answer", answerFile] : []),
      ...(withFix ? ["--fix", fixFile] : []),
      // 147/00 — the repair session's hand-over, by path; absent passes nothing.
      ...(withHalt ? ["--halt", haltFile] : []),
      ...(withReview ? ["--review", reviewFile] : []),
      // 141 — the loop's effort override; the child's own door validates it.
      // 143/03 (ADR-004 §4) — the lent model, before the lent effort; absent passes nothing.
      ...(typeof model === "string" && model.length > 0 ? ["--model", model] : []),
      ...(typeof thinking === "string" && thinking.length > 0 ? ["--thinking", thinking] : []),
      // 143/01 (ADR-002 §5) — the whole-item refine cascade; absent passes nothing.
      ...(all === true ? ["--all"] : []),
      ...(autonomous === true ? ["--autonomous"] : []),
      "--json",
    ];
    const args = isPackaged() ? verb : [getCliEntry(), ...verb];

    const ticker = driveStatus?.startDriveStatus({ ref, runId, lane, env, status }) ?? null;
    let spawn;
    try {
      spawn = await boundedChild({ args, cwd: lane, env, deadlineMs, signal, graceMs, spawnChild });
    } finally {
      // Settled — timed out, cancelled or finished — so no status line for it is printed after.
      ticker?.stop();
    }

    const document = parseDocument(spawn.stdout);
    const answer = (outcome) => ({
      outcome,
      document,
      exitCode: spawn.exitCode ?? null,
      stderrTail: stderrTail(spawn.stderr),
      spawn,
    });

    // A deadline and an abort are their own outcomes, each carrying whatever document DID
    // parse from the stdout captured before the kill — a child that printed its document and
    // then hung on a lingering handle still hands the parent its session id.
    if (spawn.outcome === "deadline-expired") return answer("timeout");
    if (spawn.outcome === "aborted") return answer("aborted");
    if (spawn.outcome !== "exited" || document == null) return answer("died");
    return answer(document.ok === false ? "refused" : "document");
  }

  // 229/04 — `aof work start`'s two children, through this module's one spawn seam: the judgement session
  // (`aof work drive assess <ref> [--autonomous] [--decide <spike>] --json`, which reads one JSON document as a
  // lane drive's does) and a range member's loop (`aof work loop <ref> --quiet [flags]` in its lane, whose
  // exit is its answer: the parent reads the member's status from the record once the lane is merged home).
  async function spawnStartChild({ verb, cwd, env, deadlineMs, signal, graceMs, spawnChild } = {}) {
    if (!Array.isArray(verb) || verb.length === 0 || typeof cwd !== "string" || cwd.length === 0) {
      throw new TypeError("spawnStartChild: \"verb\" and \"cwd\" are required.");
    }
    const spawn = await boundedChild({ args: isPackaged() ? verb : [getCliEntry(), ...verb], cwd, env, deadlineMs, signal, graceMs, spawnChild });
    const document = parseDocument(spawn.stdout);
    const outcome = spawn.outcome === "deadline-expired" ? "timeout" : spawn.outcome === "aborted" ? "aborted" : spawn.outcome !== "exited" ? "died" : "exited";
    return { outcome, document, exitCode: spawn.exitCode ?? null, stderrTail: stderrTail(spawn.stderr) };
  }

  return Object.freeze({ loopFixFilePath, loopRepairFilePath, loopReviewFilePath, childDriveOutcome, spawnLaneDrive, spawnStartChild, withDriveStatus });
}
