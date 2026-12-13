// 229/06 (ADR-007 §3) — THE TRANSLATION TABLE FOR OLD RUN VALUES. It has one home, and nothing else
// in the source names an old value.
//
// A run record is delivered history (ADR-007 §5): it keeps the value it was written with, and is
// never rewritten. So the values a record or an assignment was written with are mapped to today's on
// READ, here, and every reader of a recorded phase goes through this module. It is not the rename
// ledger and adds nothing to it; a renamed COMMAND, KEY or FLAG is refused, never translated.
//
// Shaped as a table so a later rename adds one row, never a second place that knows an old name
// (229/07 added `loop:autonomous-cascade` → `loop:plan-cascade` and the assignment phase
// `autonomous` → `start`). The arch test `acd-legacy-run-values-one-home` (FF-22906) holds the home.

import { commandError } from "./error.mjs";

// kind → { value a record was written with → the value it is read as }.
export const LEGACY_RUN_VALUES = Object.freeze({
  // `run.brief.loop.phase`, `run.brief.phase`, a lineage row's phase, a declaration's phase — and
  // the phase KEYS of the maps a record carries (`execution.phases`, `brief.loop.sessions`).
  phase: Object.freeze({ continue: "build" }),
  // The phase a mesh assignment was written with.
  // 229/07: `autonomous` was the cascade's dispatch phase; the loop it launched is what `start` launches.
  assignmentPhase: Object.freeze({ continue: "build", autonomous: "start" }),
  // 229/07: the registry id a run's `brief.loop.id` (and `parent`) was stamped with.
  loopId: Object.freeze({ "loop:autonomous-cascade": "loop:plan-cascade" }),
  // The `effortSource` / `modelSource` a recorded execution envelope names a phase's inheritance by.
  inheritance: Object.freeze({ "inherit-continue": "inherit-build" }),
});

// legacyRunValue(kind, value) → the current value; a value the table does not name answers itself.
export function legacyRunValue(kind, value) {
  const table = LEGACY_RUN_VALUES[kind];
  if (table === undefined || typeof value !== "string") return value;
  return Object.hasOwn(table, value) ? table[value] : value;
}

// currentRunPhase(phase) → the phase a recorded value reads as (`continue` → `build`).
export const currentRunPhase = (phase) => legacyRunValue("phase", phase);

// currentAssignmentPhase(phase) → the phase a recorded assignment reads as.
export const currentAssignmentPhase = (phase) => legacyRunValue("assignmentPhase", phase);

// currentLoopId(id) → the registry id a recorded loop id reads as (`loop:autonomous-cascade` → `loop:plan-cascade`).
export const currentLoopId = (id) => legacyRunValue("loopId", id);

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// The keys of a phase-keyed map, read through the table, in their order. The same object when no key
// changes, so an up-to-date record costs nothing.
function currentPhaseKeys(map, each = (value) => value) {
  if (!isObject(map)) return map;
  let changed = false;
  const entries = Object.entries(map).map(([key, value]) => {
    const phase = currentRunPhase(key);
    const next = each(value);
    if (phase !== key || next !== value) changed = true;
    return [phase, next];
  });
  return changed ? Object.fromEntries(entries) : map;
}

function currentChoice(choice) {
  if (!isObject(choice)) return choice;
  const modelSource = legacyRunValue("inheritance", choice.modelSource);
  const effortSource = legacyRunValue("inheritance", choice.effortSource);
  return modelSource === choice.modelSource && effortSource === choice.effortSource ? choice : { ...choice, modelSource, effortSource };
}

// currentExecution(execution) → a recorded execution envelope as today's code reads it: the phase
// keys of `phases` and `phaseExecutions` (and of each native envelope inside one) read through the
// table. A COPY along the path that changes; the envelope on disk is untouched.
export function currentExecution(execution) {
  if (!isObject(execution)) return execution;
  const phases = currentPhaseKeys(execution.phases, currentChoice);
  const phaseExecutions = currentPhaseKeys(execution.phaseExecutions, currentExecution);
  if (phases === execution.phases && phaseExecutions === execution.phaseExecutions) return execution;
  return { ...execution, ...(phases === execution.phases ? {} : { phases }), ...(phaseExecutions === execution.phaseExecutions ? {} : { phaseExecutions }) };
}

// currentRunRecord(run) → the run as a reader sees it: `brief.phase`, `brief.loop.phase`, the loop
// declaration's phase-keyed `sessions` and `execution`, and the record's own `execution`, all read
// through the table. A COPY along the paths that change and the same object when nothing does, so a
// read never rewrites the record on disk (E12).
export function currentRunRecord(run) {
  if (!isObject(run)) return run;
  const brief = run.brief;
  let next = run;
  if (isObject(brief)) {
    const loop = brief.loop;
    const phase = currentRunPhase(brief.phase);
    const loopPhase = isObject(loop) ? currentRunPhase(loop.phase) : undefined;
    const sessions = isObject(loop) ? currentPhaseKeys(loop.sessions, currentChoice) : undefined;
    const loopExecution = isObject(loop) ? currentExecution(loop.execution) : undefined;
    const loopId = isObject(loop) ? currentLoopId(loop.id) : undefined;
    const loopParent = isObject(loop) ? currentLoopId(loop.parent) : undefined;
    const loopChanged = isObject(loop) && (loopPhase !== loop.phase || sessions !== loop.sessions || loopExecution !== loop.execution || loopId !== loop.id || loopParent !== loop.parent);
    if (phase !== brief.phase || loopChanged) {
      next = {
        ...next,
        brief: {
          ...brief,
          ...(phase === brief.phase ? {} : { phase }),
          ...(loopChanged ? { loop: { ...loop, ...(loopPhase === loop.phase ? {} : { phase: loopPhase }), ...(sessions === loop.sessions ? {} : { sessions }), ...(loopExecution === loop.execution ? {} : { execution: loopExecution }), ...(loopId === loop.id ? {} : { id: loopId }), ...(loopParent === loop.parent ? {} : { parent: loopParent }) } } : {}),
        },
      };
    }
  }
  const execution = currentExecution(run.execution);
  return execution === run.execution ? next : { ...next, execution };
}

// currentRunRecords(runs) → each run of a list, through `currentRunRecord`.
export const currentRunRecords = (runs) => (Array.isArray(runs) ? runs.map(currentRunRecord) : runs);

// ── RENAMED CONFIG KEYS (229/ADR-007 §1, §4) ─────────────────────────────────────────────────────
//
// A config key that named the old phase is REFUSED where a session launch is resolved (the loop, `start`
// and the drive) and reported by the doctor as an error — never read, never ignored, because an ignored
// key would run with a default the operator did not choose. `aof work update` rewrites each one. This
// table is the ONE list both read; `*` stands for any one segment (the per-runtime session maps).
// A row names a single leaf, so a rewrite moves the value it holds and nothing beside it.
export const LEGACY_CONFIG_KEYS = Object.freeze([
  Object.freeze({ from: "work.agents.session.models.continue", to: "work.agents.session.models.build" }),
  Object.freeze({ from: "work.agents.session.effort.continue", to: "work.agents.session.effort.build" }),
  Object.freeze({ from: "work.agents.runtimes.*.session.models.continue", to: "work.agents.runtimes.*.session.models.build" }),
  Object.freeze({ from: "work.agents.runtimes.*.session.effort.continue", to: "work.agents.runtimes.*.session.effort.build" }),
  Object.freeze({ from: "work.loop.agents.continue.mode", to: "work.loop.agents.build.mode" }),
  Object.freeze({ from: "work.loop.runtimes.continue", to: "work.loop.runtimes.build" }),
  // 229/07: the loop's drive ceiling lives with the rest of the loop's keys (FF-6901). The update also drops
  // `work.autonomous` when this was its only key, so no empty block is left to read as a setting.
  Object.freeze({ from: "work.autonomous.maxAttempts", to: "work.loop.maxAttempts" }),
]);

// The concrete dotted paths in `config` a row names: `*` expands over the keys present at that level.
function expandPaths(root, segments, prefix = []) {
  if (segments.length === 0) return [prefix];
  if (!isObject(root)) return [];
  const [head, ...rest] = segments;
  if (head === "*") return Object.keys(root).flatMap((key) => expandPaths(root[key], rest, [...prefix, key]));
  return Object.hasOwn(root, head) ? expandPaths(root[head], rest, [...prefix, head]) : [];
}

// renamedConfigKeys(config) → each row of the table the config holds, as concrete paths:
// `[{ from, to, value }]` in the table's order. `[]` for a config that holds none.
export function renamedConfigKeys(config) {
  const found = [];
  for (const row of LEGACY_CONFIG_KEYS) {
    const fromSegments = row.from.split(".");
    const toSegments = row.to.split(".");
    for (const path of expandPaths(config, fromSegments)) {
      const wildcards = fromSegments.map((segment, index) => (segment === "*" ? path[index] : null)).filter((segment) => segment !== null);
      let at = 0;
      const to = toSegments.map((segment) => (segment === "*" ? wildcards[at++] : segment)).join(".");
      let value = config;
      for (const key of path) value = value[key];
      found.push({ from: path.join("."), to, value });
    }
  }
  return found;
}

// renamedConfigKeysMessage(keys) → one sentence naming every old key, its new name and the verb that moves it.
export function renamedConfigKeysMessage(keys) {
  const named = keys.map(({ from, to }) => `${from} is now ${to}`).join("; ");
  return `This config still holds ${keys.length === 1 ? "a renamed key" : "renamed keys"}: ${named}. Run \`aof work update\` to rewrite ${keys.length === 1 ? "it" : "them"}; aof does not read the old spelling.`;
}

// assertNoRenamedConfigKeys(config) → throws the `config-key-renamed` refusal naming each old key, its
// new name and `aof work update`, before any session starts. Answers nothing when the config is current.
export function assertNoRenamedConfigKeys(config) {
  const keys = renamedConfigKeys(config);
  if (keys.length === 0) return;
  const error = commandError(renamedConfigKeysMessage(keys), "config-key-renamed", 400);
  error.keys = keys.map(({ from, to }) => ({ from, to }));
  throw error;
}
