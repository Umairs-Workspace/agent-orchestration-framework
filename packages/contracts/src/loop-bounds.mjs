// The single declaration and resolution home for every `work.loop.*` key: the deadlines and
// loop caps of milestone 69, the concurrency MODE of milestone 129, and (129/07) the loop's own
// lane bound and per-phase role modes. A pure leaf: callers pass it a workspace/config value and
// receive immutable policy facts.

export const DEFAULT_START_TO_CLOSE_MS = 30 * 60 * 1000;
export const DEFAULT_HEARTBEAT_MS = 15 * 60 * 1000;
// 129/06 F-58 — THE PROVIDER-WAIT LINE, the one condition that SUSPENDS the heartbeat deadline
// above rather than expiring it. The two spellings `claude` prints when the account's usage limit
// is reached and it waits for the reset (measured 2026-09-15 on loop 127, five sessions):
// `Usage limit reached · continuing automatically at 1:40pm` on the status line and `You've hit
// your session limit · resets 1:40pm (Europe/London)` as the turn's text. The driver reads it off
// the tail of its output buffer with the terminal's escapes stripped. Defined HERE, not on the
// driver's door: that door is the frozen seventeen of 53/FF-5302, and this leaf is one the driver
// already imports (aof:verify 127 moved it; 129/06's row pins the two spellings from here).
export const PROVIDER_WAIT_RE = /Usage limit reached[^\n\r]{0,80}|hit your (?:session|usage) limit[^\n\r]{0,80}/u;
export const DEFAULT_SCHEDULE_TO_START_MS = 10 * 60 * 1000;
export const DEFAULT_SCHEDULE_TO_CLOSE_MS = 2 * 60 * 60 * 1000;
export const DEFAULT_STARTUP_GRACE_MS = 5 * 60 * 1000;
export const DEFAULT_REVIEW_ROUNDS = 1;
export const MAX_REVIEW_ROUNDS = 3;
export const DEFAULT_BUILD_NO_PROGRESS_ROUNDS = 2;
// 61/ADR-009 §3 — the one clamp this milestone lands. The floor was already
// enforced by `positiveInteger`; the ceiling was missing entirely, and a knob a
// tuning rule may step by one notch with no upper end is a ratchet that walks
// upward until somebody notices. 4 is derived, not chosen: the worst-case
// no-progress spend is `maxStalls x (maxResets + 1)` = 4 x 3 = 12 rounds, which at
// the $22.82 mean task build is ~$274 — half the most expensive single build ever
// measured here ($544.06), so the ceiling bounds no-progress waste below the
// costliest PRODUCTIVE build this repo has paid for.
export const MAX_BUILD_NO_PROGRESS_ROUNDS = 4;
export const DEFAULT_PROGRESS_MAX_RESETS = 2;

export const LOOP_BOUND_TERMINAL_BEHAVIOURS = Object.freeze({
  startToClose: "kill the attempt and retry it",
  heartbeat: "kill the attempt and retry it",
  scheduleToStart: "alert and escalate, never retry",
  scheduleToClose: "give up, escalate, preserve the tree",
  startupGrace: "suspend the heartbeat deadline only",
});

function positiveInteger(value, fallback) {
  return Number.isSafeInteger(value)
    && value > 0
    ? value
    : fallback;
}

export const resolveStartToCloseMs = (value) => positiveInteger(value, DEFAULT_START_TO_CLOSE_MS);
export const resolveHeartbeatMs = (value) => positiveInteger(value, DEFAULT_HEARTBEAT_MS);
export const resolveScheduleToStartMs = (value) => positiveInteger(value, DEFAULT_SCHEDULE_TO_START_MS);
export const resolveScheduleToCloseMs = (value) => positiveInteger(value, DEFAULT_SCHEDULE_TO_CLOSE_MS);
export const resolveStartupGraceMs = (value) => positiveInteger(value, DEFAULT_STARTUP_GRACE_MS);
export const resolveReviewRounds = (value) => Math.min(
  positiveInteger(value, DEFAULT_REVIEW_ROUNDS),
  MAX_REVIEW_ROUNDS,
);
export const resolveBuildNoProgressRounds = (value) => Math.min(
  positiveInteger(value, DEFAULT_BUILD_NO_PROGRESS_ROUNDS),
  MAX_BUILD_NO_PROGRESS_ROUNDS,
);
export const resolveProgressMaxResets = (value) => positiveInteger(value, DEFAULT_PROGRESS_MAX_RESETS);

// 69/ADR-002 — a live attempt may outlast its first checkpoint, but never
// the schedule ceiling. Partial policies (e.g. a protocol probe) stay fixed.
export function attemptDeadlines(bounds) {
  const first = resolveStartToCloseMs(bounds.startToCloseMs);
  const ceiling = positiveInteger(bounds.scheduleToCloseMs, null);
  const hardMs = ceiling == null ? first : Math.max(0, ceiling - positiveInteger(bounds.spentMs, 0));
  return { checkMs: Math.min(first, hardMs), hardMs };
}

// The child owns settlement. Allow it to start and report its result before
// the supervising process treats a missing result as a dead child.
export function driveDeadlineMs(bounds) {
  return attemptDeadlines(bounds).hardMs + bounds.startupGraceMs;
}

const loopConfig = (workspace) => workspace?.config?.work?.loop;

export function startToCloseFromConfig(workspace) {
  return resolveStartToCloseMs(loopConfig(workspace)?.startToCloseMs);
}

export function heartbeatFromConfig(workspace) {
  return resolveHeartbeatMs(loopConfig(workspace)?.heartbeatMs);
}

// 81/00 — THE GRADE'S DEADLINE, DERIVED FROM TWO BOUNDS 69 ALREADY CHOSE.
//
// A grade that outlasts the window that supervises it is REAPED, not reported:
// `heartbeat`'s stated terminal behaviour is *"kill the attempt and retry it"*, so a
// healthy grade running past it comes back as a stranded run and a retry. The grade
// resolved `startToClose` — THIRTY minutes against a FIFTEEN minute window, twice the
// bound it must survive.
//
// So the deadline is `min(startToClose, heartbeat)`, DERIVED here in `69/ADR-001`'s single
// home. NO NEW CONFIG KEY, no new default and no new resolution site: it appears in neither
// `LOOP_BOUND_CONFIG_RESOLVERS` nor `LOOP_BOUND_VALUE_RESOLVERS`, so no declared
// range moves and `compoundStepRefusal` is not provoked. It is a derivation over
// two knobs, not a knob.
//
// THE COST IS NAMED AND TAKEN (81/00). A repository whose declared rubric legitimately
// exceeds `heartbeatMs` now gets a legible `runner-timeout` -> `grade-indeterminate` halt
// carrying the deadline it exceeded, instead of a silent reap-and-retry. The remedy is the
// one EXISTING key `work.loop.heartbeatMs` — never a grade-specific knob.
export function gradeDeadlineFromConfig(workspace) {
  return Math.min(startToCloseFromConfig(workspace), heartbeatFromConfig(workspace));
}

export function scheduleToStartFromConfig(workspace) {
  return resolveScheduleToStartMs(loopConfig(workspace)?.scheduleToStartMs);
}

export function scheduleToCloseFromConfig(workspace) {
  return resolveScheduleToCloseMs(loopConfig(workspace)?.scheduleToCloseMs);
}

export function startupGraceFromConfig(workspace) {
  return resolveStartupGraceMs(loopConfig(workspace)?.startupGraceMs);
}

export function reviewRoundsFromConfig(workspace) {
  return resolveReviewRounds(loopConfig(workspace)?.reviewRounds);
}

export function buildNoProgressRoundsFromConfig(workspace) {
  return resolveBuildNoProgressRounds(loopConfig(workspace)?.buildNoProgressRounds);
}

export function progressMaxResetsFromConfig(workspace) {
  return resolveProgressMaxResets(loopConfig(workspace)?.progressMaxResets);
}

// ── THE BENCHMARK COMMAND (229/08 Q1, 229/ADR-003 §2) ─────────────────────────
//
// A plan's benchmark step runs the project's own command, configured as `work.rubric` is:
// `work.benchmark: { command, args, timeLimitMs }`, and exit 0 passes. Read here beside the loop's
// other bounds, through this one resolver, so the loop refuses a missing or malformed key before
// any session starts rather than after a build has been paid for.
export const BENCHMARK_CONFIG_KEY = "work.benchmark";
export const DEFAULT_BENCHMARK_TIME_LIMIT_MS = 30 * 60 * 1000;

// resolveBenchmark(value) → `{ configured: false }` when the key is absent; `{ configured: true,
// invalid }` naming what is wrong; else `{ configured: true, command, args, timeLimitMs, line }`, where
// `line` is the command as the operator reads it.
export function resolveBenchmark(value) {
  if (value === undefined || value === null) return { configured: false };
  if (typeof value !== "object" || Array.isArray(value)) {
    return { configured: true, invalid: `${BENCHMARK_CONFIG_KEY} must be an object, { "command": "<program>", "args": [...], "timeLimitMs": <ms> }` };
  }
  if (typeof value.command !== "string" || value.command.trim() === "") {
    return { configured: true, invalid: `${BENCHMARK_CONFIG_KEY} has no "command": name the program the benchmark runs` };
  }
  const args = value.args ?? [];
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === "string")) {
    return { configured: true, invalid: `${BENCHMARK_CONFIG_KEY}.args must be a list of strings` };
  }
  const timeLimitMs = value.timeLimitMs ?? DEFAULT_BENCHMARK_TIME_LIMIT_MS;
  if (!Number.isSafeInteger(timeLimitMs) || timeLimitMs <= 0) {
    return { configured: true, invalid: `${BENCHMARK_CONFIG_KEY}.timeLimitMs, the time limit, must be a positive whole number of milliseconds` };
  }
  return { configured: true, command: value.command, args: [...args], timeLimitMs, line: [value.command, ...args].join(" ") };
}

export function benchmarkFromConfig(workspace) {
  return resolveBenchmark(workspace?.config?.work?.benchmark);
}

// ── THE CONCURRENCY MODE (129/ADR-001 §1) ────────────────────────────────────
//
// `work.loop.concurrency` is a MODE, not a number, and it lives here because every
// `work.loop.*` key lives here (69/ADR-001's single home; FF-6901 holds it). Two
// members: `sequential` — today's loop, one act per tick in the primary, and what an
// unset key means, byte-identically — and `refine_first` — refine every in-scope story
// first, then build the ready waves in lanes. A numeric "lanes at once" value was
// rejected (129/ADR-006): the bound on concurrent lanes is `work:dispatch`'s own, and a
// second number here would be the twin FF-6901's own text forbids the home from annexing.
//
// The resolver answers a member VERBATIM and the default for anything else — no trim,
// no case-fold, never a throw — so the range probe below (61/ADR-009 §2, `resolve(p)
// === p`) admits exactly the two modes and refuses every spelling variant. A one-notch
// step on a string is `from + step` → `"sequential1"`, which resolves to the default
// and is refused `outside-declared-range` by the same arithmetic, with no special case:
// nothing numeric is stepped on a mode.
export const LOOP_CONCURRENCY_MODES = Object.freeze(["sequential", "refine_first"]);
export const DEFAULT_LOOP_CONCURRENCY = LOOP_CONCURRENCY_MODES[0];
// 129/04 — the shell branches on the mode it resolved here, and it compares against THIS
// binding rather than a second spelling of the word: the array above is the vocabulary's one
// home, and a caller that spelled `"refine_first"` beside it would be the second literal
// 129/ADR-001 admits for the engine's branch alone.
export const REFINE_FIRST_CONCURRENCY = LOOP_CONCURRENCY_MODES[1];

export const resolveLoopConcurrency = (value) => (
  LOOP_CONCURRENCY_MODES.includes(value) ? value : DEFAULT_LOOP_CONCURRENCY
);

export function loopConcurrencyFromConfig(workspace) {
  return resolveLoopConcurrency(loopConfig(workspace)?.concurrency);
}

// ── THE REFINE SCOPE (143/ADR-002 §1) ────────────────────────────────────────
//
// `work.loop.refine` is a MODE with the concurrency mode's discipline, and it lives here for the
// same reason: FF-6901 makes `work.loop.*` the loop's one home, which is why it is not
// `work.autonomous.refine`. Two members: `per-story` — today's loop, one story's contract per refine
// drive, and what an unset key means, byte-identically — and `whole-item` — the break-down drive of
// a milestone with no stories runs `/aof:refine <ref> --all`, which breaks it down and
// authors every story's contract in one session. A member resolves verbatim, and so does its one
// alias below; anything else — a case variant, a boolean — resolves to the default, never a throw.
export const LOOP_REFINE_MODES = Object.freeze(["per-story", "whole-item"]);
export const DEFAULT_LOOP_REFINE = LOOP_REFINE_MODES[0];
// The engine, which imports nothing, holds the one other spelling of `whole-item` (FF-14302); the
// shell never compares against the member, it hands the resolved value on.

// `whole_item` is a second spelling of `whole-item` (2026-11-29). It matches `refine_first`, the
// value beside it in `work.loop`, and an operator who wrote one by analogy with the other got
// `per-story` without being told. `whole-item` is to be deprecated later. The alias resolves TO the
// member, so every declaration, brief and engine comparison still carries the one member.
const LOOP_REFINE_ALIASES = Object.freeze({ whole_item: LOOP_REFINE_MODES[1] });
export const LOOP_REFINE_SPELLINGS = Object.freeze([...LOOP_REFINE_MODES, ...Object.keys(LOOP_REFINE_ALIASES)]);

export const resolveLoopRefine = (value) => {
  if (LOOP_REFINE_MODES.includes(value)) return value;
  return typeof value === "string" && Object.hasOwn(LOOP_REFINE_ALIASES, value) ? LOOP_REFINE_ALIASES[value] : DEFAULT_LOOP_REFINE;
};

export function loopRefineFromConfig(workspace) {
  return resolveLoopRefine(loopConfig(workspace)?.refine);
}

// 147/00 (R1) — `work.loop.repair`: whether a halt (the engine's `REPAIRABLE_STOPS`) is
// handed to a fresh repair session before the loop stops for the operator. A BOOLEAN with the
// mode keys' discipline — on unless turned off: unset is `true`, `true`/`false` answer
// themselves, and anything else (`"false"`, `0`, `null`) answers `null`, which the launch
// refuses `loop-bound-unresolved` naming this key before anything is driven. It lives here
// because every `work.loop.*` key lives here (FF-6901); the flag `--no-repair` turns it off for
// one run and is the launch's own.
export const DEFAULT_LOOP_REPAIR = true;
export const resolveLoopRepair = (value) => (value === undefined ? DEFAULT_LOOP_REPAIR : typeof value === "boolean" ? value : null);
export function loopRepairFromConfig(workspace) {
  return resolveLoopRepair(loopConfig(workspace)?.repair);
}

// ── THE AUTO-APPROVE OPT-IN (215) ─────────────────────────────────────────────
//
// `work.loop.autoApprove` lets this machine's loop lanes answer claude's repository prompts: the folder
// trust of the main checkout, and the project's `.mcp.json` servers the operator names. Its value is
// `{ "trust": true, "mcpServers": { "enable": [<name>…], "decline": [<name>…] } }`, `mcpServers`
// optional. Trusting a repository on current claude trusts it for the operator's own sessions too, so
// the key is per person (215 Q1): it is honoured from `.aof/aof.config.local.json` only, and
// `loadWorkspace` never loads the project file's copy. It resolves as `work.loop.repair` does: unset is
// OFF, a valid value answers itself frozen, and anything else is `null`, which the launch refuses
// `loop-bound-unresolved` naming the key. The shape check is the validator's too, so one rule reports
// where a value is wrong and decides that it resolves to nothing.
export const AUTO_APPROVE_KEY = "work.loop.autoApprove";
export const AUTO_APPROVE_INVALID = "loop-auto-approve-invalid";
export const AUTO_APPROVE_OFF = Object.freeze({ trust: false, enable: Object.freeze([]), decline: Object.freeze([]) });

const isPlainObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const isNameList = (value) => Array.isArray(value) && value.every((name) => typeof name === "string" && name.trim() !== "");

/** `[{ path, message, code }]` for a set `work.loop.autoApprove`, at the leaf that is wrong; none when valid. */
export function autoApproveDiagnostics(value) {
  const found = [];
  const push = (at, message) => found.push({ path: at, message, code: AUTO_APPROVE_INVALID });
  if (!isPlainObject(value)) {
    push(AUTO_APPROVE_KEY, `${AUTO_APPROVE_KEY} must be an object: { "trust": true, "mcpServers": { "enable": [...], "decline": [...] } }.`);
    return found;
  }
  for (const key of Object.keys(value)) {
    if (!["trust", "mcpServers"].includes(key)) push(`${AUTO_APPROVE_KEY}.${key}`, `"${key}" is not a ${AUTO_APPROVE_KEY} key. The keys are trust and mcpServers.`);
  }
  if (value.trust !== true) push(`${AUTO_APPROVE_KEY}.trust`, `${AUTO_APPROVE_KEY}.trust must be true: the opt-in is what lets lanes trust the repository. Remove the key to turn it off.`);
  const servers = value.mcpServers;
  if (servers === undefined) return found;
  if (!isPlainObject(servers)) {
    push(`${AUTO_APPROVE_KEY}.mcpServers`, `${AUTO_APPROVE_KEY}.mcpServers must be an object holding enable and decline lists.`);
    return found;
  }
  for (const key of Object.keys(servers)) {
    if (!["enable", "decline"].includes(key)) push(`${AUTO_APPROVE_KEY}.mcpServers.${key}`, `"${key}" is not a ${AUTO_APPROVE_KEY}.mcpServers key. The keys are enable and decline.`);
  }
  for (const key of ["enable", "decline"]) {
    if (servers[key] !== undefined && !isNameList(servers[key])) push(`${AUTO_APPROVE_KEY}.mcpServers.${key}`, `${AUTO_APPROVE_KEY}.mcpServers.${key} must be a list of MCP server names.`);
  }
  if (isNameList(servers.enable) && isNameList(servers.decline)) {
    const both = servers.enable.filter((name) => servers.decline.includes(name));
    if (both.length > 0) push(`${AUTO_APPROVE_KEY}.mcpServers`, `${both.join(", ")} cannot be both enabled and declined in ${AUTO_APPROVE_KEY}.mcpServers.`);
  }
  return found;
}

export function resolveLoopAutoApprove(value) {
  if (value === undefined) return AUTO_APPROVE_OFF;
  if (autoApproveDiagnostics(value).length > 0) return null;
  return Object.freeze({
    trust: true,
    enable: Object.freeze([...new Set(value.mcpServers?.enable ?? [])]),
    decline: Object.freeze([...new Set(value.mcpServers?.decline ?? [])]),
  });
}

export function loopAutoApproveFromConfig(workspace) {
  return resolveLoopAutoApprove(loopConfig(workspace)?.autoApprove);
}

// The raw setting in one parsed config file, and a copy of that file with it set or (`undefined`)
// removed, an emptied `work.loop` and `work` removed with it. For the one verb that edits the local
// file and the validator that reads it, so no module outside this leaf spells `work.loop` (FF-6901).
export function autoApproveSettingIn(config) {
  return loopConfig({ config })?.autoApprove;
}
export function withAutoApproveSetting(config, value) {
  const base = isPlainObject(config) ? config : {};
  const work = isPlainObject(base.work) ? base.work : {};
  const { autoApprove: _previous, ...loop } = isPlainObject(work.loop) ? work.loop : {};
  const nextLoop = value === undefined ? loop : { ...loop, autoApprove: value };
  const { loop: _loop, ...rest } = work;
  const nextWork = Object.keys(nextLoop).length === 0 ? rest : { ...rest, loop: nextLoop };
  const { work: _work, ...top } = base;
  return Object.keys(nextWork).length === 0 ? top : { ...top, work: nextWork };
}

// ── THE LOOP'S OWN LANE BOUND AND PHASE MODES (129/07) ───────────────────────
//
// The loop's settings are self-contained under `work.loop`: beside the mode sit
// `work.loop.dispatch.concurrency` — the loop's own bound on concurrent lanes — and
// `work.loop.agents.<phase>.mode` for the two driven phases that resolve a role mode
// (`refine`, `build`; `verify` reads none). Each answers its member VERBATIM and
// `null` for anything else — no clamp, no trim, no case-fold, never a throw — and `null`
// means UNSET. This leaf declares `work.loop.*` keys and nothing else (69/ADR-001; FF-6901
// holds the line), so no workspace twin is read here. An unset lane bound inherits
// `work.dispatch.concurrency` at `work:dispatch`'s one resolution site, which narrows the
// pool's bound by the number the loop hands it (129/ADR-006, amended). An unset phase mode
// answers `null` here too: its fallback past the loop key is the session chain, whose one home
// is `agent-mode.mjs` beside this leaf (155, superseding 140 and widening 129/ADR-001 §5).
//
// The range probe (`resolve(p) === p`) therefore admits exactly the members: a positive
// integer for the bound, `solo` / `orchestrated` for a mode. A step on an UNSET key steps
// from `null` — the per-key resolvers keep answering `null` for it, the default being the
// session chain's rather than the key's — and no loop record declares one of these as a
// ceiling, so no range probe meets that case.
export const LOOP_AGENT_MODES = Object.freeze(["solo", "orchestrated"]);

export const resolveLoopDispatchConcurrency = (value) => positiveInteger(value, null);
export const resolveLoopAgentMode = (value) => (LOOP_AGENT_MODES.includes(value) ? value : null);

export function loopDispatchConcurrencyFromConfig(workspace) {
  return resolveLoopDispatchConcurrency(loopConfig(workspace)?.dispatch?.concurrency);
}

const loopAgentsConfig = (workspace) => loopConfig(workspace)?.agents;

export function loopAgentRefineModeFromConfig(workspace) {
  return resolveLoopAgentMode(loopAgentsConfig(workspace)?.refine?.mode);
}

export function loopAgentBuildModeFromConfig(workspace) {
  return resolveLoopAgentMode(loopAgentsConfig(workspace)?.build?.mode);
}

// The phase → config-shaped resolver map the drive composes its flag from (129/07 task 02).
// Only the phases that resolve a mode appear; `verify` is absent, and an absent phase answers
// `null` — no flag.
export const LOOP_AGENT_MODE_RESOLVERS = Object.freeze({
  refine: loopAgentRefineModeFromConfig,
  build: loopAgentBuildModeFromConfig,
});

// The loop key's member value, or `null` when it is unset or the phase resolves no mode. The
// fallback past an unset key is `sessionAgentMode` in `agent-mode.mjs` (155).
export function loopAgentModeFromConfig(workspace, phase) {
  if (!Object.prototype.hasOwnProperty.call(LOOP_AGENT_MODE_RESOLVERS, phase)) return null;
  return LOOP_AGENT_MODE_RESOLVERS[phase](workspace);
}

// THE ATTEMPT CEILING'S ACCESSOR (229/ADR-007 §2). The ceiling moved from the `autonomous` namespace to the loop's, and this
// leaf is the one reader of the loop's keys (FF-6901), so every site that resolves it asks here. The answer is the RAW value,
// with no default: each of the four resolution sites supplies the one fallback literal it always did (53/FF-5310), and the
// doctor's `cap-declared` check inspects the declaration as written. It is NOT a member of the resolver maps below: the
// key is TWO bounds (the loop's per-phase cap and the retry ceiling), so it is given no range and no clamp here
// (61/ADR-009 §4 and FF-6111 hold that, and `acd-prompt-bounds-name-their-home` names it as the one key it admits without one).
export const maxAttemptsFromConfig = (config) => loopConfig({ config })?.maxAttempts;

// The registry's config-pointer authority is derived from callable resolvers,
// never from a parallel allow-list that can claim a key nobody actually reads.
export const LOOP_BOUND_CONFIG_RESOLVERS = Object.freeze({
  "work.loop.startToCloseMs": startToCloseFromConfig,
  "work.loop.heartbeatMs": heartbeatFromConfig,
  "work.loop.scheduleToStartMs": scheduleToStartFromConfig,
  "work.loop.scheduleToCloseMs": scheduleToCloseFromConfig,
  "work.loop.startupGraceMs": startupGraceFromConfig,
  "work.loop.reviewRounds": reviewRoundsFromConfig,
  "work.loop.buildNoProgressRounds": buildNoProgressRoundsFromConfig,
  "work.loop.progressMaxResets": progressMaxResetsFromConfig,
  // 129/ADR-001 §1 — the NINTH key, appended last so `LOOP_BOUND_CONFIG_KEYS` keeps the
  // eight in their order. A mode in a map of bounds: it joins so the registry loader can
  // admit `ceiling: [config:work.loop.concurrency]` and FF-6111's two-way key equality
  // holds; it is NOT in `loopBoundsFromConfig` below, which is the driver's deadline policy.
  "work.loop.concurrency": loopConcurrencyFromConfig,
  // 129/07 — the loop's own lane bound and the two phase modes, appended after the mode in
  // this order; each answers null when unset (inherit the workspace twin).
  "work.loop.dispatch.concurrency": loopDispatchConcurrencyFromConfig,
  "work.loop.agents.refine.mode": loopAgentRefineModeFromConfig,
  "work.loop.agents.build.mode": loopAgentBuildModeFromConfig,
  // 143/01 (ADR-002 §1) — the refine mode, appended last with the concurrency mode's discipline, so
  // the loop family names no `work.loop.*` key these maps do not carry (FF-12901), save
  // `work.loop.maxAttempts`, which is two bounds and is read through `maxAttemptsFromConfig` (229/07).
  "work.loop.refine": loopRefineFromConfig,
  // 147/00 — the repair switch, appended last with the same discipline.
  "work.loop.repair": loopRepairFromConfig,
  "work.loop.runtimes": loopPhaseRuntimesFromConfig,
  "work.loop.runtime": loopRuntimeFromConfig,
  // 215 — the auto-approve opt-in, appended last with the repair switch's discipline.
  "work.loop.autoApprove": loopAutoApproveFromConfig,
});

export const LOOP_BOUND_CONFIG_KEYS = Object.freeze(Object.keys(LOOP_BOUND_CONFIG_RESOLVERS));

export function loopBoundsFromConfig(workspace) {
  return Object.freeze({
    startToCloseMs: startToCloseFromConfig(workspace),
    heartbeatMs: heartbeatFromConfig(workspace),
    scheduleToStartMs: scheduleToStartFromConfig(workspace),
    scheduleToCloseMs: scheduleToCloseFromConfig(workspace),
    startupGraceMs: startupGraceFromConfig(workspace),
    reviewRounds: reviewRoundsFromConfig(workspace),
    buildNoProgressRounds: buildNoProgressRoundsFromConfig(workspace),
    progressMaxResets: progressMaxResetsFromConfig(workspace),
  });
}

export function resolvesLoopBoundConfigKey(key) {
  return Object.prototype.hasOwnProperty.call(LOOP_BOUND_CONFIG_RESOLVERS, key)
    && typeof LOOP_BOUND_CONFIG_RESOLVERS[key] === "function";
}

// ── THE RANGE PROBE (61/ADR-009 §2) ──────────────────────────────────────────
//
// A tuning proposal moves one knob by one notch, and something has to say whether
// the proposed value is allowed. The tempting answer is a table of floors and
// ceilings the proposer reads — and that table would be a SECOND home for a bound
// that already exists where the knob is resolved. Two homes for one number become
// two different numbers the first time either is edited (F-6900 / F-69-V7 /
// F-69-V8 indict exactly that species).
//
// So admissibility is ASKED, not looked up: a proposed value `p` is in range iff
// `resolve(p) === p`. The knob answers for itself, per knob rather than shared, and
// nothing written down anywhere can widen a range because there is nothing written
// down to edit. Note the probe only becomes a bound once the ranges exist: over a
// knob with no ceiling an unbounded resolution returns whatever it is handed, so
// the probe admits everything — which is why the clamp above and this probe are one
// story.
//
// The probe needs a VALUE-shaped resolver and `LOOP_BOUND_CONFIG_RESOLVERS` holds
// workspace-shaped ones, so the same keys are mapped to the callables they already
// funnel through. It is DERIVED from those callables, never a parallel allow-list:
// a value-shaped resolver cannot name a key its config-shaped sibling does not.
export const LOOP_BOUND_VALUE_RESOLVERS = Object.freeze({
  "work.loop.startToCloseMs": resolveStartToCloseMs,
  "work.loop.heartbeatMs": resolveHeartbeatMs,
  "work.loop.scheduleToStartMs": resolveScheduleToStartMs,
  "work.loop.scheduleToCloseMs": resolveScheduleToCloseMs,
  "work.loop.startupGraceMs": resolveStartupGraceMs,
  "work.loop.reviewRounds": resolveReviewRounds,
  "work.loop.buildNoProgressRounds": resolveBuildNoProgressRounds,
  "work.loop.progressMaxResets": resolveProgressMaxResets,
  // 129/ADR-001 §1 — the mode's value-shaped twin, appended last to mirror its config-shaped
  // sibling above; `rangeProbe` answers for the key through this callable alone.
  "work.loop.concurrency": resolveLoopConcurrency,
  // 129/07 — the value-shaped twins of the three above, in the same order.
  "work.loop.dispatch.concurrency": resolveLoopDispatchConcurrency,
  "work.loop.agents.refine.mode": resolveLoopAgentMode,
  "work.loop.agents.build.mode": resolveLoopAgentMode,
  // 143/01 — its value-shaped twin, in the same position.
  "work.loop.refine": resolveLoopRefine,
  // 147/00 — its value-shaped twin, in the same position.
  "work.loop.repair": resolveLoopRepair,
  "work.loop.runtimes": resolveLoopPhaseRuntimes,
  "work.loop.runtime": resolveLoopRuntime,
  // 215 — its value-shaped twin, in the same position.
  "work.loop.autoApprove": resolveLoopAutoApprove,
});

export const LOOP_BOUND_VALUE_KEYS = Object.freeze(Object.keys(LOOP_BOUND_VALUE_RESOLVERS));

// The two ways a proposal fails, kept APART. A key that declares no range has
// nothing to ask, and the one thing the probe must never do with it is report it
// admissible by default: silence and "in range" are different answers.
export const OUTSIDE_DECLARED_RANGE = "outside-declared-range";
export const NO_DECLARED_RANGE = "no-declared-range";

// A step is one knob and one notch (61/ADR-001 §4). A key that resolves to more
// than one bound moves every one of them in a single write, so every step on it is
// compound BY CONSTRUCTION — the refusal is derived from that rule rather than
// invented for any particular key.
export const STEP_WOULD_BE_COMPOUND = "step-would-be-compound";

// The probe. `inEffect` is what the knob answered instead — a refusal reports the
// value that would take effect, and names the knob the answer came from. Pure: a
// read, never a write, and it consults nothing but the knob's own resolver.
export function rangeProbe(key, proposed) {
  const resolve = Object.prototype.hasOwnProperty.call(LOOP_BOUND_VALUE_RESOLVERS, key)
    ? LOOP_BOUND_VALUE_RESOLVERS[key]
    : null;
  if (typeof resolve !== "function") {
    return Object.freeze({ key, proposed, admissible: false, inEffect: null, code: NO_DECLARED_RANGE });
  }
  const inEffect = resolve(proposed);
  return Object.freeze(inEffect === proposed
    ? { key, proposed, admissible: true, inEffect, code: null }
    : { key, proposed, admissible: false, inEffect, code: OUTSIDE_DECLARED_RANGE });
}

// A one-notch step is taken FROM a value in effect, never from what the config file
// says: a knob configured above its ceiling is in effect at the ceiling, and a step
// down from it is one below the ceiling rather than one below the configured value.
export function stepProbe(key, from, step) {
  return Object.freeze({ ...rangeProbe(key, from + step), from, step });
}

export function stepProbeFromConfig(workspace, key, step) {
  const resolveFromConfig = Object.prototype.hasOwnProperty.call(LOOP_BOUND_CONFIG_RESOLVERS, key)
    ? LOOP_BOUND_CONFIG_RESOLVERS[key]
    : null;
  if (typeof resolveFromConfig !== "function") {
    return Object.freeze({ key, proposed: null, admissible: false, inEffect: null, code: NO_DECLARED_RANGE, from: null, step });
  }
  return stepProbe(key, resolveFromConfig(workspace), step);
}

// The refusal, computed from the COUNT of bounds the key resolves to and from
// nothing else — never recorded as a fact about a name. The day a key stops meaning
// two things the refusal stops on its own, with nothing to remember to delete; and
// no amount of evidence, no larger budget and no change to the configured value can
// lift it, because none of them changes how many bounds resolve from the key.
// Returns null when there is nothing to refuse.
export function compoundStepRefusal(proposal) {
  const bounds = Array.isArray(proposal?.bounds) ? [...proposal.bounds] : [];
  if (bounds.length <= 1) return null;
  return Object.freeze({
    code: STEP_WOULD_BE_COMPOUND,
    key: proposal?.key ?? null,
    bounds: Object.freeze(bounds.map((bound) => String(bound))),
  });
}

// Startup grace suppresses only the heartbeat deadline. The attempt and total
// wall clocks are active from the first instant and cannot be extended by grace.
export function deadlineApplicability(policy, attemptElapsedMs) {
  const elapsed = typeof attemptElapsedMs === "number" && Number.isFinite(attemptElapsedMs)
    ? Math.max(0, attemptElapsedMs)
    : 0;
  return Object.freeze({
    heartbeat: elapsed >= policy.startupGraceMs,
    startToClose: true,
    scheduleToClose: true,
  });
}

// 154/ADR-002: execution reads the declared runtime through this same config
// owner. Presence is retained so provenance and malformed values cannot default.
export const EXECUTION_RUNTIMES = Object.freeze(["claude", "codex"]);
export const DEFAULT_EXECUTION_RUNTIME = "claude";
export function resolveLoopRuntime(value) {
  return value === undefined ? DEFAULT_EXECUTION_RUNTIME : EXECUTION_RUNTIMES.includes(value) ? value : null;
}
export function loopRuntimeSettingFromConfig(workspace) {
  const loop = loopConfig(workspace);
  return { present: Object.prototype.hasOwnProperty.call(loop ?? {}, "runtime"), value: loop?.runtime };
}
export function loopRuntimeFromConfig(workspace) {
  return resolveLoopRuntime(loopRuntimeSettingFromConfig(workspace).value);
}
export function resolveLoopPhaseRuntimes(value) {
  if (value === undefined) return {};
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  return Object.entries(value).every(([phase, runtime]) => ["refine", "build", "verify"].includes(phase) && EXECUTION_RUNTIMES.includes(runtime)) ? value : null;
}
export function loopPhaseRuntimesFromConfig(workspace) {
  return resolveLoopPhaseRuntimes(loopConfig(workspace)?.runtimes);
}
// The raw `work.loop.runtimes` setting, unresolved, for the readers that validate it or only ask
// whether it is set, so no module outside this leaf reads `work.loop` itself (FF-6901).
export function loopPhaseRuntimesSettingFromConfig(workspace) {
  const loop = loopConfig(workspace);
  return { present: Object.prototype.hasOwnProperty.call(loop ?? {}, "runtimes"), value: loop?.runtimes };
}

// A loop owns the complete plan; a driven session owns one native envelope.
// 222/00 (ADR-001) — a plan with code review on carries a `review` phase. One without it (code review
// off, or a record written before 222) answers review with its recorded continue envelope.
export function executionForPhase(execution, phase) {
  const reviewed = phase === "review" && execution?.version === 2 && execution.phaseExecutions?.review != null;
  const selected = reviewed ? "review" : phase === "repair" || phase === "review" ? "build" : phase;
  return execution?.version === 2 ? execution.phaseExecutions[selected] : execution;
}
// The resolved `{ runtime, model, modelSource, effort, effortSource }` a phase runs on. Review reads its
// own entry when the plan pins one, and otherwise the recorded continue choice, runtime included.
export function phaseChoiceOf(execution, phase) {
  if (execution == null) return null;
  const native = executionForPhase(execution, phase);
  const key = phase === "review" && native?.phases?.review != null ? "review" : phase === "repair" || phase === "review" ? "build" : phase;
  const entry = native?.phases?.[key];
  return entry == null ? null : { runtime: native.runtime, model: entry.model, modelSource: entry.modelSource, effort: entry.effort, effortSource: entry.effortSource };
}
export function executionRuntimes(execution) {
  return execution == null ? [] : [...new Set(execution.version === 2
    ? Object.values(execution.phaseExecutions).map(value => value.runtime) : [execution.runtime])];
}

export function parseRuntimeChoices(value) {
  const result = {};
  const named = value => typeof value === "string" && value.length > 0;
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const SESSION_PHASES = ["refine", "build", "verify"];
  const fail = (code, path, source, message) => { throw Object.assign(new Error(message), { code, path, source }); };
  if (value === undefined) return result;
  for (const raw of Array.isArray(value) ? value : [value]) {
    if (!named(raw)) fail("unsupported-runtime", "--runtime", "flag", "expected [PHASE=]claude or codex");
    const parts = raw.split("=");
    // 222/00 — the operator spells the code-review phase `code-review`; the plan keys it `review`.
    const phase = parts.length === 1 ? "default" : parts[0] === "code-review" ? "review" : parts[0];
    const runtime = parts.at(-1);
    if (parts.length > 2 || (parts.length === 2 && phase === "default") || !["default", ...SESSION_PHASES, "code-review", "decision-review"].includes(parts.length === 1 ? "default" : parts[0]) || !EXECUTION_RUNTIMES.includes(runtime)) fail("unsupported-runtime", "--runtime", "flag", "expected [refine|build|verify|code-review|decision-review=]claude or codex");
    if (own(result, phase)) fail("unsupported-runtime", "--runtime", "flag", `duplicate ${phase} runtime`);
    result[phase] = runtime;
  }
  return result;
}
