// Fitness function: acd-loop-concurrency-single-home (milestone 129 / story 05; FF-12901;
// ADR-001, ADR-006) —
//
//   "The mode has one home and no concurrency number exists."
//
// LEG 1 — THE MAPS. `work.loop.concurrency` is a key of BOTH resolver maps in
// `packages/core/src/loop-bounds.mjs`, mapping to the leaf's own `resolveLoopConcurrency` /
// `loopConcurrencyFromConfig` by identity, and the key SET of each map is pinned: the eight
// FF-6901 numeric keys, this one, and (129/07) the loop's own three — `work.loop.dispatch.concurrency`,
// `work.loop.agents.refine.mode`, `work.loop.agents.build.mode` — and nothing else. A
// thirteenth key — a `work.loop.lanes`, a second number for "lanes at once" beside the one the
// loop already owns — is the twin ADR-006 refuses (the bound on concurrent lanes is
// `work:dispatch`'s own, NARROWED by the loop's key, never a second admission), and the pin is
// what makes that refusal a red build. `rangeProbe` admits exactly the two modes and
// `stepProbe` refuses a notch on a string.
//
// LEG 2 — THE SWEEP. Over a comment-stripped read of `packages/core/src/**`: the literals `"refine_first"` /
// `"sequential"` live in exactly two modules — the bounds home and the engine (`packages/work-loop/src/engine.mjs`,
// whose `decideLoopPhase` branches on the mode it is HANDED, ADR-001 §4) — so a third spelling
// (a `"refine_first"` in `packages/core/src/loop/wave.mjs`) is a second home wearing a branch's shape; the
// pool bound `work.dispatch.concurrency` is read by `packages/core/src/work/dispatch.mjs` and by nothing else;
// the loop's OWN `work.loop.dispatch.concurrency` (129/07) is read by the bounds home — as
// `loopConfig(workspace)?.dispatch?.concurrency` — and by nothing else, so the two readers are
// told apart by the object the read hangs off, never by the key's last two segments; and the
// loop family (`packages/core/src/loop/**`, `packages/core/src/commands/loop.mjs`) reads no dispatch bound of either kind
// and names no `work.loop.<x>` key the maps do not carry. NON-VACUOUS: the sweep must FIND the
// engine's branch and both single reads before it asserts anything about them — an emptied sweep
// is a red naming the file it could not find, never a silent green.
//
// Red probes (VERIFICATION.md's register): add `"work.loop.lanes": resolveLanes` to the value map
// (leg 1, and FF-6111's two-way equality goes red beside it as collateral); spell `"refine_first"`
// in a branch of `packages/core/src/loop/wave.mjs` (leg 2); 129/07: read `loopConfig(ws)?.dispatch?.concurrency`
// from `packages/core/src/loop/wave.mjs` (leg 2 names the loop key's second reader).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { functionBody, matchedBraceBody, stripComments } from "../../support/source-slice.mjs";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const BOUNDS_HOME = "packages/contracts/src/loop-bounds.mjs";
const ENGINE = "packages/work-loop/src/engine.mjs";
const DISPATCH_HOME = "packages/work-loop/src/dispatch.mjs";
const KEY = "work.loop.concurrency";

// THE EIGHT FF-6901 KEYS, spelled here so the pin is a pin: a ninth number appended to the leaf
// would otherwise be admitted by a set derived from the leaf itself.
export const NUMERIC_LOOP_KEYS = Object.freeze([
  "work.loop.startToCloseMs",
  "work.loop.heartbeatMs",
  "work.loop.scheduleToStartMs",
  "work.loop.scheduleToCloseMs",
  "work.loop.startupGraceMs",
  "work.loop.reviewRounds",
  "work.loop.buildNoProgressRounds",
  "work.loop.progressMaxResets",
]);
// THE THREE OF 129/07 — the loop's own lane bound and per-phase modes, each answering null when
// unset (the lane bound inherits its workspace twin; a mode takes its phase's default at the phase
// level, 140); pinned here for the same reason the eight are.
export const SELF_CONTAINED_LOOP_KEYS = Object.freeze([
  "work.loop.dispatch.concurrency",
  "work.loop.agents.refine.mode",
  "work.loop.agents.build.mode",
]);
// 143/01 (ADR-002 §1) — the refine scope, a mode with this key's discipline, appended after the three.
export const REFINE_SCOPE_KEY = "work.loop.refine";
// 147/00 (R1) — the repair switch, a boolean with this key's discipline, appended after the refine scope.
export const REPAIR_SWITCH_KEY = "work.loop.repair";
// 154/ADR-002: a runtime choice is the fifteenth key; numeric bounds stay closed.
export const RUNTIME_SELECTION_KEY = "work.loop.runtime";
// 156 adds phase selection without introducing another concurrency bound.
// 215 adds the auto-approve opt-in: an object of decisions about claude's prompts, no number at all.
export const AUTO_APPROVE_OPT_IN_KEY = "work.loop.autoApprove";
export const PINNED_LOOP_KEYS = Object.freeze([...NUMERIC_LOOP_KEYS, KEY, ...SELF_CONTAINED_LOOP_KEYS, REFINE_SCOPE_KEY, REPAIR_SWITCH_KEY, RUNTIME_SELECTION_KEY, "work.loop.runtimes", AUTO_APPROVE_OPT_IN_KEY].sort());

// The two modules that may spell a mode literal, by path (ADR-001 §1 and §4).
export const MODE_LITERAL_HOMES = Object.freeze([BOUNDS_HOME, ENGINE]);
const MODE_LITERAL_RE = /["'](?:refine_first|sequential)["']/gu;
// Any `dispatch.concurrency` read; the LOOP's own is the one hanging off `loopConfig(…)` (the
// bounds home's accessor for `work.loop`), the POOL's is every other. A key string
// `"work.loop.dispatch.concurrency"` matches the any-read form too, which is what keeps the family
// from spelling it: it reads the number through the home's resolver.
const DISPATCH_BOUND_READ_RE = /\bdispatch\??\.concurrency\b/gu;
// The POOL read alone: any read that is not the loop key's own spelling (`…loop.dispatch.concurrency`,
// the map entries in the home) and not the home's `loopConfig(…)` read, which is subtracted.
const POOL_DISPATCH_BOUND_READ_RE = /(?<!loop\.)\bdispatch\??\.concurrency\b/gu;
const LOOP_DISPATCH_BOUND_READ_RE = /\bloopConfig\([^)]*\)\??\.dispatch\??\.concurrency\b/gu;
// A dotted key is read WHOLE (`work.loop.agents.refine.mode`, never `work.loop.agents`).
const WORK_LOOP_KEY_RE = /\bwork\.loop\.([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)*)/gu;

const toPosix = (value) => String(value).split(path.sep).join("/");

// PURE — the sweep over `[{ rel, code }]` (comment-stripped), so a plant is drivable without a
// checkout. Answers `{ problems, found }`: `found` is what the non-vacuity guard needs.
export function sweepModeLiterals(units) {
  const problems = [];
  const homes = new Set(MODE_LITERAL_HOMES);
  const found = { bounds: false, engine: false, engineBranch: false };
  for (const { rel, code } of units) {
    const literals = [...code.matchAll(MODE_LITERAL_RE)].map((match) => match[0]);
    if (literals.length === 0) continue;
    if (!homes.has(rel)) {
      problems.push(`${rel} spells the mode literal ${[...new Set(literals)].join(" / ")} — the mode has one home (${BOUNDS_HOME}) and one branch (${ENGINE}'s decideLoopPhase); a third spelling is a second home (129/ADR-001 §1)`);
      continue;
    }
    if (rel === BOUNDS_HOME) found.bounds = true;
    if (rel === ENGINE) {
      found.engine = true;
      // The engine's branch: `decideLoopPhase` reaches the literal — directly, or through the
      // module-scope binding that holds it (`const REFINE_FIRST = "refine_first"`) and the helper
      // that reads it.
      const body = functionBody(code, "function decideLoopPhase(");
      const binding = /\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*["']refine_first["']/u.exec(code)?.[1] ?? null;
      const reaches = (text) => text != null && (/["']refine_first["']/u.test(text) || (binding != null && new RegExp(`\\b${binding}\\b`, "u").test(text)));
      let branch = body != null && reaches(body);
      if (!branch && body != null) {
        for (const call of body.matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/gu)) {
          const helper = functionBody(code, `function ${call[1]}(`);
          if (reaches(helper)) { branch = true; break; }
        }
      }
      found.engineBranch = branch;
    }
  }
  return { problems, found };
}

export function sweepDispatchBoundReads(units) {
  const problems = [];
  let found = 0;
  let loopFound = 0;
  for (const { rel, code } of units) {
    const loopReads = [...code.matchAll(LOOP_DISPATCH_BOUND_READ_RE)].length;
    const poolReads = [...code.matchAll(POOL_DISPATCH_BOUND_READ_RE)].length - loopReads;
    if (loopReads > 0) {
      if (rel === BOUNDS_HOME) loopFound = loopReads;
      else problems.push(`${rel} reads \`work.loop.dispatch.concurrency\` — ${BOUNDS_HOME} is the loop key's only reader (129/07; 69/ADR-001), and the family takes the number from its resolver`);
    }
    if (poolReads === 0) continue;
    if (rel === DISPATCH_HOME) found = poolReads;
    else problems.push(`${rel} reads \`dispatch.concurrency\` — ${DISPATCH_HOME} is the pool bound's only reader (129/ADR-006), and the loop family asks the bound through work:dispatch's admission`);
  }
  return { problems, found, loopFound };
}

// The loop family names no `work.loop.<x>` key outside the pinned set — a key whose resolver
// would answer a NUMBER the eight FF-6901 names do not carry is a concurrency number in a coat.
export function sweepFamilyKeys(units) {
  const problems = [];
  // 229/ADR-007 §2: the attempt ceiling is the one `work.loop.*` key the family may NAME without a resolver-map entry — it is
  // two bounds (61/ADR-009 §4), so the maps carry no range for it; the loop names it in the refusal that tells the operator what to set.
  const pinned = new Set([...PINNED_LOOP_KEYS, "work.loop.maxAttempts"]);
  for (const { rel, code } of units) {
    if (!((rel.startsWith("packages/core/src/loop/") || rel.startsWith("packages/work-loop/src/")) || rel === "packages/work-loop/src/commands/loop.mjs")) continue;
    for (const match of code.matchAll(WORK_LOOP_KEY_RE)) {
      const key = match[0];
      if (!pinned.has(key)) problems.push(`${rel} names \`${key}\`, which neither resolver map carries — the family reads its bounds through packages/core/src/loop-bounds.mjs's thirteen keys and holds no number of its own`);
    }
    // Dispatch now shares this package; its one pool-bound read is checked by sweepDispatchBoundReads.
    if (rel !== DISPATCH_HOME && [...code.matchAll(DISPATCH_BOUND_READ_RE)].length > 0) {
      problems.push(`${rel} reads \`dispatch.concurrency\` — the family never reads the dispatch bound (129/ADR-006)`);
    }
  }
  return problems;
}

async function srcUnits() {
  const units = [];
  for (const file of await readRuntimeFiles(repoRoot)) {
    units.push({ rel: file.rel, code: stripComments(await readFile(file.path, "utf8")) });
  }
  return units;
}

export const archTests = [
  {
    name: "arch/129/05 FF-12901: leg 1 (the maps) — work.loop.concurrency resolves in src/loop-bounds.mjs as a mode, both maps carry exactly the thirteen keys, and the range probe admits the two modes and nothing else",
    run: async () => {
      // Lazily — the harness's entry-key sweep (FF-5311) imports every arch file, and a leaf
      // imported at module scope is a leaf whose absence takes the whole index down.
      const loopBounds = await import("@aof/contracts/loop-bounds");
      assert.equal(typeof loopBounds.resolveLoopConcurrency, "function", `${BOUNDS_HOME}: NOT FOUND — resolveLoopConcurrency is not exported`);
      assert.equal(typeof loopBounds.loopConcurrencyFromConfig, "function", `${BOUNDS_HOME}: NOT FOUND — loopConcurrencyFromConfig is not exported`);
      assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS[KEY], loopBounds.resolveLoopConcurrency, `LOOP_BOUND_VALUE_RESOLVERS["${KEY}"] is resolveLoopConcurrency by identity`);
      assert.equal(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS[KEY], loopBounds.loopConcurrencyFromConfig, `LOOP_BOUND_CONFIG_RESOLVERS["${KEY}"] is loopConcurrencyFromConfig by identity`);

      // THE PIN. Both key sets equal the eight FF-6901 keys, this one and 129/07's three — a
      // thirteenth key is named by the map it appeared in.
      for (const [mapName, map] of [["LOOP_BOUND_VALUE_RESOLVERS", loopBounds.LOOP_BOUND_VALUE_RESOLVERS], ["LOOP_BOUND_CONFIG_RESOLVERS", loopBounds.LOOP_BOUND_CONFIG_RESOLVERS]]) {
        const keys = Object.keys(map).sort();
        const extra = keys.filter((key) => !PINNED_LOOP_KEYS.includes(key));
        const missing = PINNED_LOOP_KEYS.filter((key) => !keys.includes(key));
        assert.deepEqual(
          keys,
          [...PINNED_LOOP_KEYS],
          `${mapName} carries exactly the eight FF-6901 keys plus ${KEY} plus the three of 129/07 plus 143/01's refine scope${extra.length > 0 ? ` — a key outside the thirteen: ${extra.join(", ")} (a second concurrency number is the twin 129/ADR-006 refuses)` : ""}${missing.length > 0 ? ` — missing: ${missing.join(", ")}` : ""}`,
        );
      }

      // In the source the map's entry for the key is a BARE identifier — never a quoted name.
      const home = stripComments(await readFile(path.join(repoRoot, BOUNDS_HOME), "utf8"));
      for (const mapName of ["LOOP_BOUND_VALUE_RESOLVERS", "LOOP_BOUND_CONFIG_RESOLVERS"]) {
        const declaredAt = home.indexOf(`${mapName} = Object.freeze(`);
        assert.ok(declaredAt >= 0, `${BOUNDS_HOME}: NOT FOUND — ${mapName} is not declared`);
        const literal = matchedBraceBody(home, declaredAt);
        assert.ok(literal != null, `${BOUNDS_HOME}: NOT FOUND — ${mapName}'s object literal could not be cut`);
        const entry = new RegExp(`"${KEY.replace(/[.*+?^${}()|[\]\\/]/gu, "\\$&")}"\\s*:\\s*([^,\\n]+)`, "u").exec(literal);
        assert.ok(entry != null, `${BOUNDS_HOME}: NOT FOUND — ${mapName} has no entry for ${KEY}`);
        assert.match(entry[1].trim(), /^[A-Za-z_$][\w$]*$/u, `${mapName}'s ${KEY} entry is a bare identifier`);
      }

      // THE RANGE: a mode, not a number. `resolve(p) === p` iff `p` is a mode (61/ADR-009 §2).
      for (const mode of ["sequential", "refine_first"]) {
        assert.equal(loopBounds.rangeProbe(KEY, mode).admissible, true, `${mode} is admissible`);
      }
      for (const proposed of [0, 1, 3, "parallel", "Sequential", " refine_first"]) {
        assert.equal(loopBounds.rangeProbe(KEY, proposed).admissible, false, `${JSON.stringify(proposed)} is not admissible`);
      }
      assert.equal(loopBounds.stepProbe(KEY, "sequential", 1).admissible, false, "a one-notch step on a mode is refused");
      assert.deepEqual([...loopBounds.LOOP_CONCURRENCY_MODES], ["sequential", "refine_first"], "the vocabulary is the two modes, in order");
      assert.equal(loopBounds.resolveLoopConcurrency(undefined), "sequential", "unset is sequential");

      // 129/07 — the three self-contained keys map to the leaf's own resolvers by identity, sit
      // AFTER the mode in the declared order, and answer null when unset (155: a mode's fallback is
      // the session chain's, in `agent-mode.mjs`, never the key resolver's).
      assert.deepEqual(loopBounds.LOOP_BOUND_CONFIG_KEYS.slice(9, 12), [...SELF_CONTAINED_LOOP_KEYS], "the three are appended after the mode, in order");
      assert.deepEqual(loopBounds.LOOP_BOUND_VALUE_KEYS.slice(9, 12), [...SELF_CONTAINED_LOOP_KEYS], "…in both maps");
      // 143/01 — the refine scope follows them, in both maps; 147/00 — the repair switch follows it, last.
      // 215 — the auto-approve opt-in is appended after the runtimes, last.
      assert.deepEqual(loopBounds.LOOP_BOUND_CONFIG_KEYS.slice(12), [REFINE_SCOPE_KEY, REPAIR_SWITCH_KEY, "work.loop.runtimes", RUNTIME_SELECTION_KEY, AUTO_APPROVE_OPT_IN_KEY]);
      assert.deepEqual(loopBounds.LOOP_BOUND_VALUE_KEYS.slice(12), [REFINE_SCOPE_KEY, REPAIR_SWITCH_KEY, "work.loop.runtimes", RUNTIME_SELECTION_KEY, AUTO_APPROVE_OPT_IN_KEY]);
      assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS["work.loop.runtimes"], loopBounds.resolveLoopPhaseRuntimes);
      assert.equal(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS["work.loop.runtimes"], loopBounds.loopPhaseRuntimesFromConfig);
      assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS[RUNTIME_SELECTION_KEY], loopBounds.resolveLoopRuntime);
      assert.equal(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS[RUNTIME_SELECTION_KEY], loopBounds.loopRuntimeFromConfig);
      for (const runtime of ["claude", "codex"]) assert.equal(loopBounds.rangeProbe(RUNTIME_SELECTION_KEY, runtime).admissible, true);
      assert.equal(loopBounds.rangeProbe(RUNTIME_SELECTION_KEY, "other").admissible, false);
      assert.equal(loopBounds.resolveLoopRuntime(undefined), "claude");
      assert.equal(loopBounds.rangeProbe(REPAIR_SWITCH_KEY, true).admissible, true, "true is admissible");
      assert.equal(loopBounds.rangeProbe(REPAIR_SWITCH_KEY, false).admissible, true, "false is admissible");
      // (`null` is not probed: the probe reads `resolve(p) === p`, and `null` is what every mode
      // key answers for an unresolvable value, so it is the launch's refusal that covers it.)
      for (const proposed of ["false", 0, "true", 1]) {
        assert.equal(loopBounds.rangeProbe(REPAIR_SWITCH_KEY, proposed).admissible, false, `${JSON.stringify(proposed)} is not a boolean and is not admissible`);
      }
      assert.equal(loopBounds.resolveLoopRepair(undefined), true, "unset is on");
      assert.equal(loopBounds.rangeProbe(REFINE_SCOPE_KEY, "whole-item").admissible, true, "whole-item is admissible");
      assert.equal(loopBounds.rangeProbe(REFINE_SCOPE_KEY, "Whole-Item").admissible, false, "a case variant is not");
      assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS["work.loop.dispatch.concurrency"], loopBounds.resolveLoopDispatchConcurrency, "the lane bound's value resolver by identity");
      assert.equal(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS["work.loop.dispatch.concurrency"], loopBounds.loopDispatchConcurrencyFromConfig, "…and its config resolver");
      assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS["work.loop.agents.refine.mode"], loopBounds.resolveLoopAgentMode, "the refine mode's value resolver by identity");
      assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS["work.loop.agents.build.mode"], loopBounds.resolveLoopAgentMode, "the continue mode's value resolver by identity");
      assert.equal(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS["work.loop.agents.refine.mode"], loopBounds.loopAgentRefineModeFromConfig, "…and the refine config resolver");
      assert.equal(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS["work.loop.agents.build.mode"], loopBounds.loopAgentBuildModeFromConfig, "…and the continue config resolver");
      for (const key of SELF_CONTAINED_LOOP_KEYS) {
        assert.equal(loopBounds.LOOP_BOUND_VALUE_RESOLVERS[key](undefined), null, `${key}: unset answers null at the key — the lane bound inherits its workspace twin and a mode its phase's default, neither resolved here`);
      }
      assert.equal(loopBounds.rangeProbe("work.loop.dispatch.concurrency", 2).admissible, true, "a positive integer lane bound is admissible");
      assert.equal(loopBounds.rangeProbe("work.loop.dispatch.concurrency", 0).admissible, false, "zero is not");
      assert.equal(loopBounds.rangeProbe("work.loop.agents.refine.mode", "solo").admissible, true, "solo is admissible");
      assert.equal(loopBounds.rangeProbe("work.loop.agents.build.mode", "inline").admissible, false, "inline is not a mode");
    },
  },
  {
    name: "arch/129/05 FF-12901: leg 2 (the sweep) — the mode literals live in the bounds home and the engine's branch only, work.dispatch.concurrency is read by src/work/dispatch.mjs alone and work.loop.dispatch.concurrency by src/loop-bounds.mjs alone, and the loop family holds no bound of its own",
    run: async () => {
      const units = await srcUnits();
      assert.ok(units.length > 100, `packages/core/src/** was actually read: ${units.length} modules`);

      const literals = sweepModeLiterals(units);
      // NON-VACUOUS — the sweep found what it sweeps for before anything is asserted about it.
      assert.ok(literals.found.bounds, `${BOUNDS_HOME}: NOT FOUND — the bounds home spells no mode literal; the sweep is reading the wrong tree`);
      assert.ok(literals.found.engine, `${ENGINE}: NOT FOUND — the engine spells no mode literal; the sweep is reading the wrong tree`);
      assert.ok(literals.found.engineBranch, `${ENGINE}: NOT FOUND — decideLoopPhase does not reach the "refine_first" branch (129/ADR-001 §4: the engine routes on the mode it is handed)`);
      assert.deepEqual(literals.problems, [], `the mode literals have two homes and no third:\n${literals.problems.join("\n")}`);

      const reads = sweepDispatchBoundReads(units);
      assert.ok(reads.found > 0, `${DISPATCH_HOME}: NOT FOUND — the one dispatch.concurrency read is absent; the sweep is reading the wrong tree`);
      assert.equal(reads.found, 1, `${DISPATCH_HOME} reads dispatch.concurrency exactly once (${reads.found} found)`);
      assert.ok(reads.loopFound > 0, `${BOUNDS_HOME}: NOT FOUND — the one work.loop.dispatch.concurrency read is absent; the sweep is reading the wrong tree`);
      assert.equal(reads.loopFound, 1, `${BOUNDS_HOME} reads work.loop.dispatch.concurrency exactly once (${reads.loopFound} found)`);
      assert.deepEqual(reads.problems, [], `each dispatch bound has one reader:\n${reads.problems.join("\n")}`);

      const family = sweepFamilyKeys(units);
      assert.ok(units.some((unit) => (unit.rel.startsWith("packages/core/src/loop/") || unit.rel.startsWith("packages/work-loop/src/"))) && units.some((unit) => unit.rel === "packages/work-loop/src/commands/loop.mjs"), "the family was read");
      assert.deepEqual(family, [], `the loop family names no key the maps do not carry and no dispatch bound:\n${family.join("\n")}`);
    },
  },
  {
    name: "arch/129/05 FF-12901: self-check — each planted defect is caught by the sweep the real tree is measured by, and a literal in a comment is not a spelling",
    run: async () => {
      const units = await srcUnits();
      const planted = (rel, mutate) => units.map((unit) => (unit.rel === rel ? { ...unit, code: mutate(unit.code) } : unit));

      // A third spelling, in code.
      const wave = sweepModeLiterals(planted("packages/work-loop/src/wave.mjs", (code) => `${code}\nexport function plant(mode) { return mode === "refine_first"; }\n`));
      assert.ok(wave.problems.some((problem) => problem.includes("packages/work-loop/src/wave.mjs") && problem.includes("refine_first")), `a spelling in wave.mjs is named:\n${wave.problems.join("\n")}`);
      // …and the same spelling inside a comment is not a spelling: the sweep reads through the
      // one stripper, so the plant is applied to the RAW source and stripped as the real read is.
      const commented = sweepModeLiterals(units.map((unit) => (unit.rel === "packages/work-loop/src/wave.mjs" ? { ...unit, code: stripComments(`${unit.code}\n// the mode is "refine_first" here\n`) } : unit)));
      assert.deepEqual(commented.problems, [], "a literal inside a // comment leaves the sweep green");

      // The engine's branch removed: NOT FOUND, never a green.
      const noBranch = sweepModeLiterals(planted(ENGINE, (code) => code.replace(/["']refine_first["']/gu, '"refine-first"')));
      assert.equal(noBranch.found.engine, false, "with the engine's literal respelled the sweep no longer finds the engine");
      const blindBranch = sweepModeLiterals(planted(ENGINE, (code) => code.replace(/function decideLoopPhase\(/u, "function decideLoopPhaseRenamed(")));
      assert.equal(blindBranch.found.engineBranch, false, "with decideLoopPhase renamed the branch is NOT FOUND");

      // The one dispatch read removed: NOT FOUND; a second reader: named.
      const noRead = sweepDispatchBoundReads(planted(DISPATCH_HOME, (code) => code.replace(DISPATCH_BOUND_READ_RE, "dispatch?.lanes")));
      assert.equal(noRead.found, 0, "with the read removed the sweep finds nothing");
      const secondReader = sweepDispatchBoundReads(planted("packages/work-loop/src/wave.mjs", (code) => `${code}\nexport const plant = (w) => w.config.work.dispatch.concurrency;\n`));
      assert.ok(secondReader.problems.some((problem) => problem.includes("packages/work-loop/src/wave.mjs")), "a second reader is named");
      // 129/07 — the loop's own key read outside the home is named as the LOOP key's second
      // reader; the home's own read is the one found; a spelled key string in the family is a read.
      const loopReader = sweepDispatchBoundReads(planted("packages/work-loop/src/wave.mjs", (code) => `${code}\nexport const plant = (ws) => loopConfig(ws)?.dispatch?.concurrency;\n`));
      assert.ok(loopReader.problems.some((problem) => problem.includes("packages/work-loop/src/wave.mjs") && problem.includes("work.loop.dispatch.concurrency")), `a loop-key read outside the home is named:\n${loopReader.problems.join("\n")}`);
      assert.equal(loopReader.loopFound, 1, "…and the home's own read is still the one found");
      const noLoopRead = sweepDispatchBoundReads(planted(BOUNDS_HOME, (code) => code.replace(LOOP_DISPATCH_BOUND_READ_RE, "loopConfig(workspace)?.dispatch?.lanes")));
      assert.equal(noLoopRead.loopFound, 0, "with the home's read removed the sweep finds no loop read");
      const spelled = sweepFamilyKeys(planted("packages/work-loop/src/wave.mjs", (code) => `${code}\nexport const plant = "work.loop.dispatch.concurrency";\n`));
      assert.ok(spelled.some((problem) => problem.includes("packages/work-loop/src/wave.mjs") && problem.includes("dispatch.concurrency")), "the family spelling the loop key is a read, and is named");
      const dotted = sweepFamilyKeys(planted("packages/work-loop/src/commands/loop.mjs", (code) => `${code}\nexport const plant = "work.loop.agents.refine.wrong";\n`));
      assert.ok(dotted.some((problem) => problem.includes("work.loop.agents.refine.wrong")), `a dotted key is read whole and named whole:\n${dotted.join("\n")}`);
      const dottedOk = sweepFamilyKeys(planted("packages/work-loop/src/commands/loop.mjs", (code) => `${code}\nexport const plant = "work.loop.agents.refine.mode";\n`));
      assert.deepEqual(dottedOk.filter((problem) => problem.includes("agents.refine.mode")), [], "a pinned dotted key spelled whole is admitted");

      // A tenth key named by the family.
      const tenth = sweepFamilyKeys(planted("packages/work-loop/src/commands/loop.mjs", (code) => `${code}\nexport const plant = "work.loop.lanes";\n`));
      assert.ok(tenth.some((problem) => problem.includes("work.loop.lanes") && problem.includes("packages/work-loop/src/commands/loop.mjs")), "a key outside the twelve, named by the family, is reported");
    },
  },
];

// ══════════════ 143/01 — FF-14302: the refine scope has one home (ADR-002 §1, §4) ══════════════
//
// Folded in beside FF-12901 rather than a new file: `test/arch/loop` sits at its directory-budget
// ceiling, and this is the same subject — a loop MODE's vocabulary and where it may be spelled. The
// members are a frozen array exported once from the bounds home; outside it, comment-stripped
// `packages/**/src` spells `"whole-item"` exactly once, in the engine's one comparison constant.

async function packageSourceFiles() {
  const packages = path.join(repoRoot, "packages");
  const files = [];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(target);
      else if (entry.name.endsWith(".mjs")) files.push(target);
    }
  }
  for (const entry of await readdir(packages, { withFileTypes: true })) {
    const src = path.join(packages, entry.name, "src");
    if (entry.isDirectory() && existsSync(src)) await walk(src);
  }
  return files;
}

const WHOLE_ITEM_LITERAL = /(["'`])whole-item\1/gu;
const REFINE_MODES_EXPORT = /export\s+const\s+LOOP_REFINE_MODES\s*=\s*Object\.freeze\(\s*\[\s*"per-story"\s*,\s*"whole-item"\s*\]\s*\)/gu;

archTests.push({
  name: "arch/143 FF-14302 (acd-loop-concurrency-single-home, extended): the refine scope's members are one frozen export, and \"whole-item\" is spelled once outside it, in the engine",
  run: async () => {
    const loopBounds = await import("@aof/contracts/loop-bounds");
    const files = await packageSourceFiles();
    assert.ok(files.length >= 200, `NOTHING WAS READ: packages/**/src walked ${files.length} file(s)`);
    const exports = [];
    const literals = [];
    for (const file of files) {
      const rel = path.relative(repoRoot, file).split(path.sep).join("/");
      const code = stripComments(await readFile(file, "utf8"));
      for (const _ of code.matchAll(REFINE_MODES_EXPORT)) exports.push(rel);
      if (rel === BOUNDS_HOME) continue;
      for (const _ of code.matchAll(WHOLE_ITEM_LITERAL)) literals.push(rel);
    }
    assert.deepEqual(exports, [BOUNDS_HOME], "the two members are one frozen array, exported once, from the bounds home");
    assert.deepEqual(literals, [ENGINE], `outside the bounds home "whole-item" is spelled once, in the engine's comparison constant: ${literals.join(", ")}`);
    assert.equal(Object.isFrozen(loopBounds.LOOP_REFINE_MODES), true);
    assert.deepEqual([...loopBounds.LOOP_REFINE_MODES], ["per-story", "whole-item"]);

    // Both detectors are armed.
    assert.equal([...'const x = "whole-item";'.matchAll(WHOLE_ITEM_LITERAL)].length, 1);
    assert.equal([..."const x = `whole-item`;".matchAll(WHOLE_ITEM_LITERAL)].length, 1);
    assert.equal([...'const x = "whole-items";'.matchAll(WHOLE_ITEM_LITERAL)].length, 0, "a different word is not the member");
    assert.equal([...'export const LOOP_REFINE_MODES = Object.freeze(["per-story", "whole-item"]);'.matchAll(REFINE_MODES_EXPORT)].length, 1);
  },
});
