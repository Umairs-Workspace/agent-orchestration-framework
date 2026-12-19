// src/loop/ask.mjs — THE ONE OWNER-SIDE COMPOSER OF AN ASK (milestone 131 / story 03; ADR-001 §1,
// §3-§5, ADR-004 §1, §5-§6).
//
// A driven session that needs a human used to end the loop: the site minted `session-needs-input`,
// the question sat in the transcript, and every other lane drained for one lane's question. Every
// needs-input site now hands its UNSETTLED run to `awaitAnswer`, which reads the question, records
// it on the run (`openRunAsk`), writes the ask file (`openAsk`), tells the operator
// (`session-needs-input`), narrates the waiting row — and then WAITS, in the run's owner, while the
// rest of the loop carries on. The answer re-drives the SAME run's SAME session with the answer
// typed as its first input, through the closure the site hands in, so this module never learns
// which topology it serves. The bound parks the ask and says so; a stop parks it silently.
//
// The live-PTY wait is NOT built (ADR-001 §2, ratified): nothing here writes a PTY, imports the
// session driver or reaches a terminal-input module. The WAIT belongs to the owner and costs no
// process — so it must hold the event loop itself: `defaultAskWait`'s `next()` is a REF'D
// `setTimeout`, one per check and cleared when the wait ends, because every other interval live
// during a wait is unref'd and an unref'd wait lets the loop exit on `beforeExit` (129's silent
// death). This module arms no `setInterval`. The beat is the hook's own queue, through the one
// `enqueueHeartbeat`, at the wait's checks.

import { existsSync } from "node:fs";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { decideScheduleToClose, loopScopeIncludes } from "./engine.mjs";
import { DEFAULT_HEARTBEAT_MS } from "@aof/contracts/loop-bounds";
import { ownerGone } from "@aof/contracts/freshness";

// Driver dependency refs may omit leading zeroes present in the item refs.
const refKey = ref => String(ref).replace(/\b0+(?=\d)/gu, "");

export function waitsOnlyOnParked(row, parked) {
  const keys = new Set([...parked.keys()].map(refKey));
  return row?.waitingOn?.length > 0 && row.waitingOn.every(dep => keys.has(refKey(dep)));
}

// A ready head hides blocked siblings. Query the readiness owner for each unfinished
// member outside the ready set so the final halt keeps independent blockers visible.
export async function readParkedBlockers({ scope, rows, readySet, readNext, parked }) {
  const offered = new Set(readySet.map(row => row.ref));
  const waiting = new Map();
  let independentBlock;
  for (const row of rows) {
    if (!loopScopeIncludes(scope, row.ref) || row.status === "done" || offered.has(row.ref)) continue;
    const answer = await readNext(row.ref);
    if (answer.state !== "blocked") continue;
    if (waitsOnlyOnParked(answer, parked)) waiting.set(answer.ref, { ref: answer.ref, waitingOn: answer.waitingOn });
    else independentBlock ??= answer;
  }
  return { independentBlock, details: waiting.size ? { waiting: [...waiting.values()] } : {} };
}

// Core supplies application services; creating this interface starts no work.
export function createAskOrchestration({
  askRequests,
  runs,
  heartbeats,
  transcripts,
  notifications,
  notificationFormatting,
  diagnostics,
  workspaceIdentity,
  // 163 — the item and lane resolvers `runsBehindAsk` reads through; only that read needs them.
  items = {},
  lanes = {},
}) {
  const { ASK_STATES, askRequestPath, clearAsk, loopAsksDir, openAsk, parkAsk, readAsk, readAsks, normalizeNativeQuestion, acknowledgeNativeDelivery } = askRequests;
  const { answerRunAsk, isStale, openRunAsk, parkRunAsk, readRuns } = runs;
  const { resolveItemExact = null } = items;
  const { meshDispatchWorktreePath = null, resolveRefInWorktree = null } = lanes;
  const { enqueueHeartbeat: enqueueHeartbeatDefault } = heartbeats;
  const { readAskQuestion } = transcripts;
  // 136/ADR-004 — optional: a question the session never wrote to its transcript.
  const readPendingAsk = typeof transcripts.readPendingAsk === "function" ? transcripts.readPendingAsk : null;
  const { buildNotifyEnvelope, notify } = notifications;
  const { accountLine } = notificationFormatting;
  const { reportDegrade } = diagnostics;
  const { resolveWorkspaceId } = workspaceIdentity;

  const { waiting, parked, answered } = ASK_STATES;
  const NO_PRINT = () => {};
  // DEFAULT DECISION (ADR-003 §1): the stop source's own figure — an answer is picked up within two
  // seconds of the write.
  const ASK_POLL_MS = 2000;

  // The drive phase onto DESIGN's three words. An unmapped phase has no word, and the cost then
  // omits itself (131/02 task 01).
  const PHASE_WORDS = Object.freeze({ refine: "refine", build: "build", fix: "build", verify: "verify" });
  function phaseWord(recorded) {
    // 229/06 — an ask recorded before the rename names its phase `continue`; the translation table reads it as `build`.
    const phase = currentRunPhase(recorded);
    return typeof phase === "string" && Object.hasOwn(PHASE_WORDS, phase) ? PHASE_WORDS[phase] : null;
  }

  const iso = (date) => new Date(date).toISOString();
  const ms = (date) => new Date(date).getTime();
  const isAnswered = (record) => record?.state === answered && typeof record.answer === "string" && record.answer.length > 0;
  const lastAsk = (record) => {
    const asks = Array.isArray(record?.asks) ? record.asks : [];
    return asks[asks.length - 1] ?? null;
  };
  // 136/ADR-004 — the newest answer among `asks`: a pending-question record written before it
  // belongs to a question already answered.
  const answeredSince = (entries) => {
    const times = (Array.isArray(entries) ? entries : []).map((ask) => ask?.answeredAt).filter((at) => typeof at === "string");
    return times.length ? times.sort().at(-1) : null;
  };
  // A question the session never wrote to its transcript is lost to the resumed session too, so
  // the re-drive types it ahead of the answer; a transcript question keeps the answer verbatim.
  const answerFor = (question, answer, lost) => (lost && typeof question === "string" ? `You asked:\n${question}\n\nThe answer:\n${answer}` : answer);
  // A run is WAITING ON A HUMAN when its record's last ask is a plain object with no answer. The one
  // copy of the rule: `work:resume` receives it injected (163) rather than spelling its own.
  function standingAsk(record) {
    const last = lastAsk(record);
    return last != null && typeof last === "object" && !Array.isArray(last) && last.answeredAt == null ? last : null;
  }
  // The runtime a PTY ask is stamped with (163): the run's own, else claude — the only runtime the
  // PTY path drives. The codex path writes its own through `persistNativeQuestion`.
  const ptyRuntime = (record) => record?.execution?.runtime ?? "claude";

  // askRunStopped(ask, runs) — whether the run behind an ask file has stopped: no record among `runs`
  // with its `runId` is `running`. The ONE stale test (163): `sweepStaleAsks` clears on it and
  // `work:questions` withholds the answer line on it.
  function askRunStopped(ask, runRecords) {
    return runRecords.find((run) => run.runId === ask?.runId)?.state !== "running";
  }

  // runsBehindAsk({ ctx, primaryRoot, ref }) → the run records an ask on `ref` may belong to: the
  // primary checkout's item and the ref's dispatch lane, the lane read only when its tree exists. An
  // item that does not resolve contributes nothing.
  async function runsBehindAsk({ ctx, primaryRoot, ref }) {
    if (typeof resolveItemExact !== "function" || typeof meshDispatchWorktreePath !== "function" || typeof resolveRefInWorktree !== "function") {
      throw new TypeError("runsBehindAsk needs the item and lane resolvers");
    }
    const found = [];
    const item = await resolveItemExact(ctx, ref).catch(() => null);
    if (item?.dir != null) found.push(...await readRuns(item));
    const lane = meshDispatchWorktreePath(primaryRoot, ref);
    if (existsSync(lane)) {
      const laneItem = await resolveRefInWorktree(primaryRoot, ctx.workspace.workDir, lane, ref).catch(() => null);
      if (laneItem != null) found.push(...await readRuns(laneItem));
    }
    return found;
  }

  async function persistNativeQuestion({ item, runId, question, phase, ctx }) {
    const native = normalizeNativeQuestion(question);
    const run = (await readRuns(item)).find(record => record.runId === runId);
    if (run?.sessionId !== native.sessionId || run?.execution?.runtime !== "codex") throw new Error("native question has no recorded session identity");
    const site = run.brief?.nativeAskContext ?? { workspaceId: resolveWorkspaceId(ctx.workspace) };
    const record = await openRunAsk(item, runId, { question: native.question, phase: phaseWord(phase), native: { ...native, workspaceId: site.workspaceId } });
    return openAsk(loopAsksDir(askEnvFor(ctx)), { runId, ref: item.ref, ...site, ...native, phase: phaseWord(phase), node: ctx.workspace?.config?.mesh?.nodeId ?? null, askedAt: lastAsk(record).askedAt });
  }

  async function acknowledgeNativeAnswer({ item, runId, answer, turn, ctx }) {
    const file = await acknowledgeNativeDelivery(loopAsksDir(askEnvFor(ctx)), runId, { sessionId: turn.sessionId, turnId: turn.turnId, questionToken: answer.questionToken });
    const record = (await readRuns(item)).find(row => row.runId === runId);
    const pending = standingAsk(record);
    if (pending != null) {
      if (pending.questionToken !== answer.questionToken) throw new Error("native acknowledgment differs from the pending question");
      await answerRunAsk(item, runId, { answer: file.answer, by: file.by?.actor ?? null, now: file.answeredAt });
    }
    return file;
  }

  // defaultAskWait({ dir, bounds, timers, pollMs, now }) → the production seam, the stop source's
  // shape: `read(runId)` is the file at this check, `now()` the clock, `expired(elapsedMs)` the one
  // decider's literal answer, `next()` one REF'D timeout, and `close()` clears a pending one.
  function defaultAskWait({ dir = loopAsksDir(), bounds = {}, timers = { setTimeout, clearTimeout }, pollMs = ASK_POLL_MS, now = () => new Date() } = {}) {
    let handle = null;
    let release = null;
    return {
      read: (runId) => readAsk(dir, runId),
      now,
      expired: (elapsedMs) => decideScheduleToClose({ elapsedMs, ceilingMs: bounds.scheduleToCloseMs }).act === "halt",
      next: () => new Promise((resolve) => {
        release = resolve;
        handle = timers.setTimeout(() => { handle = null; release = null; resolve(); }, pollMs);
      }),
      close: () => {
        if (handle != null) timers.clearTimeout(handle);
        handle = null;
        release?.();
        release = null;
      },
    };
  }

  // parkedHalt(parked, haltDecision) → the ONE place `session-needs-input` is spelled as a halt: the
  // entries ordered by `askedAt` then `runId`, the halt at the first. An empty list is a caller error.
  function parkedHalt(entries, haltDecision) {
    if (!Array.isArray(entries) || entries.length === 0) throw new TypeError("parkedHalt needs at least one parked entry");
    const sorted = [...entries].sort((a, b) => ordinal(a.askedAt, b.askedAt) || ordinal(a.runId, b.runId));
    return { act: haltDecision("session-needs-input", sorted[0].ref, "driver:needs-input"), details: { parked: sorted } };
  }

  // askBlockLines(parked) → the ASK BLOCK a halt that parked asks prints after its line (DESIGN §4,
  // task 05): for each entry, in `askedAt` then `runId` order, the full question indented two spaces
  // (a line blank after `trimEnd()` prints empty, every other keeps its own indent), then the answer
  // command. A `null` question prints only the answer line.
  function askBlockLines(parked) {
    const sorted = [...parked].sort((a, b) => ordinal(a.askedAt, b.askedAt) || ordinal(a.runId, b.runId));
    const lines = [];
    for (const entry of sorted) {
      if (typeof entry.question === "string") {
        for (const line of entry.question.split(/\r?\n/u)) lines.push(line.trimEnd() === "" ? "" : `  ${line}`);
      }
      lines.push(`  answer: aof work answer ${entry.ref} "…"`);
    }
    return lines;
  }

  // isParkedHalt(act) — whether a halt is the question's own, so the launcher never re-announces it
  // and never spells the stop itself.
  function isParkedHalt(act) {
    return act?.stop === "session-needs-input";
  }

  function ordinal(a, b) {
    const [x, y] = [String(a), String(b)];
    return x < y ? -1 : x > y ? 1 : 0;
  }

  // awaitAnswer(phaseRun, site, deps) → `{ phaseRun }` (still unsettled — the site settles it as it
  // settles any drive) or `{ parked }`.
  //
  //   site — { drive, ref, phase, item, scope, loopRunId, workspaceId, cwd, reenter, asked }: `drive(answer)`
  //          is the site's own re-drive, handed `{ runId, sessionId, text }`, answering an UNSETTLED
  //          phase run; `item` is the record's item in the tree it lives in; `cwd` the tree the
  //          session ran in (the transcript's key). `asked` — `{ question, choices }` — is a question
  //          the LOOP puts, with no session behind it (229/08: a plan's approval), so no transcript is read.
  //   deps — { workspace, env, notifyOptions, askWait, stopping, aborted, invokedAt, narrate,
  //          heartbeatMs, enqueueHeartbeat, node, dir }.
  async function awaitAnswer(phaseRun, site, deps = {}) {
    const { drive, ref, phase, item, scope = null, loopRunId = null, workspaceId = null, cwd } = site;
    const {
      workspace = null,
      env = process.env,
      notifyOptions = {},
      bounds = {},
      stopping = () => false,
      aborted = () => false,
      poll = async () => {},
      invokedAt = null,
      narrate = NO_PRINT,
      heartbeatMs = DEFAULT_HEARTBEAT_MS,
      enqueueHeartbeat = enqueueHeartbeatDefault,
      node = workspace?.config?.mesh?.nodeId ?? null,
      dir = loopAsksDir(env),
    } = deps;
    // One wait per call — concurrent lanes each hold their own timer — unless a suite injects one.
    const askWait = deps.askWait ?? defaultAskWait({ dir, bounds });
    const config = workspace?.config ?? {};
    const word = phaseWord(phase);
    const settlementContext = phaseRun.settlementContext ?? null;
    let reenter = site.reenter === true;
    let current = phaseRun;

    // The envelope of an event at an instant; `elapsedMs` is the attempt's wall time (ADR-005 §3).
    const envelopeAt = (event, at, fields) => buildNotifyEnvelope(event, {
      ref,
      phase: word,
      elapsedMs: Math.max(0, ms(at) - Date.parse(current.record.createdAt)) || 0,
      ...fields,
    }, { config, now: () => new Date(at) });
    // The workspace `notify` reads `work.notify` from; each firing below is its own literal call.
    const notifyWorkspace = workspace ?? { config };

    try {
      for (;;) {
        const runId = current.record.runId;
        let sessionId = current.outcome?.sessionId ?? current.record.sessionId ?? null;
        let question;
        // The ask's fixed answers (191/07, ADR-007 §2): a pending call's option labels, a codex
        // ask's own choices, or none. They ride the ask file and both ask envelopes, so a channel
        // that takes taps can offer one button per choice.
        let choices = [];
        let askedAt;
        let lost = false;
        const opened = askWait.now();
        const pendingAt = async (since) => (readPendingAsk == null ? null : readPendingAsk({ itemDir: item?.dir, sessionId, since, cwd, env }));
        const nativeRun = current.record.execution?.runtime === "codex";
        if (nativeRun) {
          const stored = (await readRuns(item)).find(run => run.runId === runId) ?? current.record;
          const entry = standingAsk(stored) ?? lastAsk(stored);
          if (entry?.runtime !== "codex" || entry.sessionId !== sessionId) throw new Error("native ask is not durable on this run");
          question = entry.question;
          choices = Array.isArray(entry.choices) ? entry.choices : [];
          askedAt = entry.askedAt;
          const file = await askWait.read(runId);
          if (file == null) await openAsk(dir, { runId, ref, workspaceId: entry.workspaceId ?? workspaceId, loopRunId, scope, sessionId, phase: entry.phase, node, question, questionToken: entry.questionToken, choices: entry.choices, runtime: "codex", askedAt });
        }
        if (!reenter) {
          if (!nativeRun) {
          const pending = site.asked == null ? await pendingAt(answeredSince(current.record?.asks)) : null;
          lost = pending != null;
          question = site.asked?.question ?? pending?.question ?? (await readAskQuestion({ cwd, env, sessionId, sinceOffset: 0 }));
          choices = Array.isArray(site.asked?.choices) ? [...site.asked.choices] : Array.isArray(pending?.choices) ? pending.choices : [];
          // THE RECORD IS THE FIRST WRITE: a refusal here is thrown unchanged, before any file,
          // notice or row (QA ruling 6).
          const record = await openRunAsk(item, runId, { question, phase: word, now: iso(opened) });
          askedAt = lastAsk(record).askedAt;
          await openAsk(dir, { runId, ref, workspaceId, loopRunId, scope, sessionId, phase: word, node, question, ...(choices.length > 0 ? { choices } : {}), runtime: ptyRuntime(current.record), now: () => new Date(opened) });
          }
          const envelope = envelopeAt("session-needs-input", opened, { question, choices });
          // A re-ask while the loop is stopping still records the question, and tells nobody.
          if (!stopping()) await notify(notifyWorkspace, envelope, notifyOptions);
          await narrate(accountLine(envelope));
        } else {
          if (!nativeRun) {
          // RE-ENTRY (ADR-004 §5): the record's standing ask is not re-opened and not re-announced.
          // A file that is parked, absent or not a record is set back to `waiting` from the record.
          const stored = (await readRuns(item)).find((run) => run.runId === runId) ?? current.record;
          const entry = standingAsk(stored) ?? lastAsk(current.record);
          question = entry?.question ?? null;
          askedAt = entry?.askedAt ?? iso(opened);
          const file = await askWait.read(runId);
          choices = Array.isArray(file?.choices) ? file.choices : [];
          // The run record names its session; a record that never learned it falls back to the file's.
          sessionId = sessionId ?? file?.sessionId ?? null;
          lost = site.asked == null && (await pendingAt(answeredSince((Array.isArray(stored?.asks) ? stored.asks : []).slice(0, -1)))) != null;
          if (site.asked != null && choices.length === 0 && Array.isArray(site.asked.choices)) choices = [...site.asked.choices];
          if (file == null || file.state === parked) {
            await openAsk(dir, { runId, ref, workspaceId, loopRunId, scope, sessionId, phase: entry?.phase ?? word, node, question, ...(choices.length > 0 ? { choices } : {}), runtime: ptyRuntime(stored), now: () => new Date(opened) });
          }
          }
          await narrate(accountLine(envelopeAt("session-needs-input", opened, { question })));
        }

        // THE WAIT. One check reads the file, then the stop, then the bound; the first that decides wins.
        const beatEvery = Math.max(1, Math.floor(heartbeatMs / 3));
        let lastBeat = null;
        let lastRow = ms(opened);
        const boundFrom = Math.max(Date.parse(askedAt) || ms(opened), invokedAt == null ? -Infinity : Date.parse(invokedAt) || -Infinity);
        let outcome = null;
        for (;;) {
          if (!deps.parkImmediately) await askWait.next();
          const at = askWait.now();
          const file = await askWait.read(runId);
          if (isAnswered(file) && !aborted()) {
            outcome = { answer: file };
            break;
          }
          if (lastBeat == null || ms(at) - lastBeat >= beatEvery) {
            lastBeat = ms(at);
            try {
              await enqueueHeartbeat(item, runId, iso(at));
            } catch (error) {
              reportDegrade("loop-ask-heartbeat", error);
            }
          }
          if (ms(at) - lastRow >= heartbeatMs) {
            lastRow = ms(at);
            await narrate(accountLine(envelopeAt("session-needs-input", at, { question })));
          }
          await poll();
          if (stopping() || aborted()) {
            outcome = { park: { at, bound: false } };
            break;
          }
          if (deps.parkImmediately || askWait.expired(Math.max(0, ms(at) - boundFrom))) {
            outcome = { park: { at, bound: true } };
            break;
          }
        }

        if (outcome.park != null) {
          const { at, bound } = outcome.park;
          await parkAsk(dir, runId, { now: () => new Date(at) });
          const record = await parkRunAsk(item, runId, { now: iso(at) });
          const entry = standingAsk(record) ?? lastAsk(record);
          const parkedEnvelope = envelopeAt("session-parked-unanswered", at, { question, choices, outcome: { askedAt: entry?.askedAt ?? askedAt, parkedAt: entry?.parkedAt ?? iso(at) } });
          await narrate(accountLine(parkedEnvelope));
          if (bound && !deps.parkImmediately) await notify(notifyWorkspace, parkedEnvelope, notifyOptions);
          return { parked: { ref, runId, sessionId, askedAt: entry?.askedAt ?? askedAt, question } };
        }

        // THE ANSWER: recorded on the run, then typed VERBATIM into the same session.
        const { answer: file } = outcome;
        const at = askWait.now();
        const by = typeof file.by?.actor === "string" ? file.by.actor : null;
        if (!nativeRun) await answerRunAsk(item, runId, { answer: file.answer, by, now: iso(at) });
        await narrate(accountLine(envelopeAt("session-answered", at, { outcome: { by, answer: file.answer } })));
        // An uncertain send is an operator halt, never a duplicate turn on restart.
        if (nativeRun && ["sending", "acknowledged"].includes(file.delivery?.state)) {
          if (file.delivery.state === "acknowledged" && standingAsk((await readRuns(item)).find(run => run.runId === runId)) != null) await answerRunAsk(item, runId, { answer: file.answer, by, now: file.answeredAt });
          return { parked: { ref, runId, sessionId, askedAt, question, reason: file.delivery.state === "sending" ? "ask-delivery-ambiguous" : "ask-delivery-acknowledged" } };
        }
        const redriven = await drive({ runId, sessionId, text: answerFor(question, file.answer, lost), ...(nativeRun ? { runtime: "codex", questionToken: file.questionToken, question, choices: file.choices } : {}) });
        // THE SPEND OF AN ANSWERED RUN (task 01, ruling 12): the waiting drive's baseline rides the
        // run the site settles, so the one settle charges the whole run from its first turn.
        current = { ...redriven, settlementContext: settlementContext ?? redriven.settlementContext ?? null };
        if (current.outcome?.outcome === "needs-input") {
          reenter = false;
          continue;
        }
        if (nativeRun && (await readAsk(dir, runId))?.delivery?.state !== "acknowledged") return { parked: { ref, runId, sessionId, askedAt, question, reason: "ask-delivery-ambiguous" } };
        await clearAsk(dir, runId);
        return { phaseRun: current };
      }
    } finally {
      askWait.close?.();
    }
  }

  // reenterStandingAsks(runs, reenter) — the `--resume` re-entry order (task 04, ruling 12): the
  // ANSWERED standing asks first, in `askedAt` order, then the unanswered ones, in `askedAt` order.
  // `runs` are `{ run, file }` pairs; `reenter(pair)` performs one.
  async function reenterStandingAsks(pairs, reenter) {
    const byAsked = (a, b) => ordinal(standingAsk(a.run)?.askedAt, standingAsk(b.run)?.askedAt) || ordinal(a.run.runId, b.run.runId);
    const ready = pairs.filter((pair) => isAnswered(pair.file)).sort(byAsked);
    const rest = pairs.filter((pair) => !isAnswered(pair.file)).sort(byAsked);
    const results = [];
    for (const pair of [...ready, ...rest]) results.push(await reenter(pair));
    return results;
  }

  // sweepStaleAsks({ dir, workspaceId, inScope, runsFor, narrate }) — an in-scope ask file with no
  // running record behind it (in the primary or the ref's lane) is stale: cleared and narrated once,
  // never re-driven. A file whose ref is outside the scope, or another workspace's, is left alone.
  async function sweepStaleAsks({ dir = loopAsksDir(), workspaceId, inScope, runsFor, narrate = NO_PRINT }) {
    for (const ask of await readAsks(dir, { workspaceId })) {
      if (!inScope(ask.ref)) continue;
      if (!askRunStopped(ask, await runsFor(ask.ref))) continue;
      await clearAsk(dir, ask.runId);
      await narrate(`Ask ${ask.runId} — stale: its run is not running; cleared.`);
    }
  }

  // liveOwnerHolds(run, file, { stalenessMs, now }) — the `--resume` ownership rule (task 04, ruling
  // 13): a standing ask whose last entry is parked was given up and is re-entered, fresh or stale; an
  // unparked one on a fresh run has a live owner and is left; on a stale run its owner died. So did
  // the owner of a run behind the invocation's `ownerHorizon` (a restart, or `--reclaim`), fresh or not.
  function liveOwnerHolds(run, { stalenessMs, nowMs, ownerHorizon = null }) {
    const entry = standingAsk(run);
    if (entry == null || entry.parkedAt != null) return false;
    return !isStale(run, nowMs, stalenessMs) && !ownerGone(run, ownerHorizon);
  }

  // The aof home's env as a loop and its children see it: this process's, with the injected store env
  // over it — the env `spawnLaneDrive` hands a child, so the parent and the child name one ask file.
  function askEnvFor(ctx) {
    return { ...process.env, ...(ctx?.globalWorkStoreOptions?.env ?? {}) };
  }

  // The ask file of a run, under the env a child is given — the `answerFile` a re-spawn names.
  function askFileFor(runId, env) {
    return askRequestPath(loopAsksDir(env), runId);
  }

  // askContext({ ctx, stopSource, narrate, bounds, invokedAt, scope, loopRunId }) → { site, deps } —
  // what every needs-input site of one loop invocation shares: the loop's scope and id and the
  // workspace's id (resolved over the PRIMARY checkout, so the verb finds the ask in an unpinned
  // workspace too), and the composer's seams. `ctx.askWait` and `ctx.notifyOptions` are the suites'.
  function askContext({ ctx, stopSource, parkImmediately = false, narrate = NO_PRINT, bounds, invokedAt = null, scope = null, loopRunId = null }) {
    const home = askEnvFor(ctx);
    return {
      site: { scope, loopRunId, workspaceId: resolveWorkspaceId(ctx.workspace) },
      deps: {
        workspace: ctx.workspace,
        env: ctx.agentSessionDriverOptions?.env ?? process.env,
        notifyOptions: ctx.notifyOptions ?? {},
        ...(ctx.askWait == null ? {} : { askWait: ctx.askWait }),
        parkImmediately,
        bounds: { scheduleToCloseMs: bounds?.scheduleToCloseMs },
        heartbeatMs: bounds?.heartbeatMs,
        stopping: () => (stopSource?.level() ?? 0) >= 1,
        aborted: () => (stopSource?.level() ?? 0) >= 2,
        poll: async () => { await stopSource?.poll?.(); },
        invokedAt,
        narrate,
        dir: loopAsksDir(home),
      },
    };
  }

  return Object.freeze({
    PHASE_WORDS,
    askBlockLines,
    askContext,
    askEnvFor,
    askFileFor,
    askRunStopped,
    awaitAnswer,
    defaultAskWait,
    isParkedHalt,
    liveOwnerHolds,
    parkedHalt,
    phaseWord,
    reenterStandingAsks,
    runsBehindAsk,
    standingAsk,
    sweepStaleAsks,
    persistNativeQuestion,
    acknowledgeNativeAnswer
  });
}
