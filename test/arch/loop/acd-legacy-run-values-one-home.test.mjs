// FF-22906 (milestone 229 / ADR-007 §3) — OLD RUN VALUES ARE TRANSLATED IN ONE TABLE.
//
// "Old run-record values are translated in `packages/contracts/src/legacy-run-values.mjs` alone. No
//  source module compares a run's phase with `"continue"` or names `loop:autonomous-cascade`."
//
// A run record is delivered history and keeps the phase it was written with (`continue`); the step is
// `build` now. Every reader of a recorded phase goes through the table, so the old word is spelled in
// exactly one place. Story 06 landed the phase row; story 07 added the loop id (`loop:autonomous-cascade` →
// `loop:plan-cascade`) and the assignment phase (`autonomous` → `start`) to the same table, and leg 5 holds them.
//
// WHAT THE SCAN CALLS A COMPARISON: a quoted `"continue"` on a source line that is not one of the
// ladder's own decision words. The shell's progress rule answers `{ act: "continue" }`, a cycle settles
// `{ next: "continue" }`, a stall check answers `{ action: "continue" }`, and `prototype` moves
// `{ move: "continue" }`: those say "keep going", never a phase, and they are named here so the scan's
// reach is a decision and not an accident. Everything else quoting the word is a phase, and is a
// violation outside the table.
//
// WHAT THIS SCAN DOES NOT SEE: a phase assembled at runtime. The behavioural legs (a halted loop
// resumes at build, the record credits the run to loop:build-to-green, the files stay byte-identical)
// are the suites named `229/06 task02 …`.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LEGACY_RUN_VALUES, currentAssignmentPhase, currentLoopId, currentExecution, currentRunPhase, currentRunRecord, currentRunRecords } from "@aof/contracts/legacy-run-values";
import { stripComments } from "../../support/source-slice.mjs";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HOME = "packages/contracts/src/legacy-run-values.mjs";

// The old phase words, by the table's own kinds.
const RETIRED = Object.freeze(Object.keys(LEGACY_RUN_VALUES.phase));

// The decision vocabulary that is not a phase: `act`, `next`, `action` and `move` answers.
const DECISION = /\b(?:act|next|action|move)\b[^"'`\n]{0,60}["'`]continue["'`]|["'`]continue["'`][^"'`\n]{0,40}\b(?:measured|stalls|failingCount)\b|\.next\b[^"'`\n]{0,20}["'`]continue["'`]|["'`]continue["'`]\s*\)\s*continue\b/u;

function violations(text, word = "continue") {
  const found = [];
  const quoted = new RegExp(`["'\`]${word}["'\`]`, "u");
  stripComments(text).split("\n").forEach((line, index) => {
    if (quoted.test(line) && !DECISION.test(line)) found.push({ line: index + 1, text: line.trim() });
  });
  return found;
}


// 229/06 review close (structural): THE SHAPE THE TABLE REPLACED. The three display maps ADR-007 §3 retired were
// key maps (`{ continue: "build" }`), and a recorded session table is read as `sessions.continue`. Neither quotes
// the word, so leg 4 reads `continue` as an object KEY or a MEMBER, in comment- and string-stripped code, across
// the sources AND the UI's TypeScript. One key is a name, not a phase, and is exempted by its exact line:
// `commandTools.continue` in the application assembly, the namespace of the build door's command tools.
const KEY_EXEMPT = Object.freeze({ "packages/core/src/application/assemble.mjs": ["continue: Object.freeze({"] });
const stripStrings = (code) => code.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/gu, '""');
function keyReads(text, exempt = []) {
  const found = [];
  const lines = stripComments(text).split("\n");
  stripStrings(stripComments(text)).split("\n").forEach((line, index) => {
    if (!/(?:^|[{,(\s])continue\s*:|\.continue\b|\?\.continue\b/u.test(line)) return;
    if (exempt.some((spelling) => lines[index].includes(spelling))) return;
    found.push({ line: index + 1, text: lines[index].trim() });
  });
  return found;
}
async function uiSources(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== "node_modules") out.push(...await uiSources(full)); }
    else if (/\.(?:ts|tsx|mjs|js)$/u.test(entry.name) && !/\.d\.m?ts$/u.test(entry.name)) out.push(full);
  }
  return out;
}

export const archTests = [
  {
    name: "arch/229 FF-22906 leg 1: the table maps the old phase to build, and a read never mutates or rewrites a record",
    run: async () => {
      assert.deepEqual(RETIRED, ["continue"]);
      // 229/07 — the loop id and the assignment phase are rows of the same table, read the same way.
      assert.equal(currentLoopId("loop:autonomous-cascade"), "loop:plan-cascade");
      assert.equal(currentLoopId("loop:build-to-green"), "loop:build-to-green", "a current id answers itself");
      assert.equal(currentAssignmentPhase("autonomous"), "start");
      const cascade = Object.freeze({ runId: "r3", brief: Object.freeze({ loop: Object.freeze({ loopRunId: "L", id: "loop:autonomous-cascade", parent: "loop:autonomous-cascade", phase: "refine" }) }) });
      assert.equal(currentRunRecord(cascade).brief.loop.id, "loop:plan-cascade");
      assert.equal(currentRunRecord(cascade).brief.loop.parent, "loop:plan-cascade");
      assert.equal(cascade.brief.loop.id, "loop:autonomous-cascade", "the record that was read still carries the old id");
      assert.equal(currentRunPhase("continue"), "build");
      assert.equal(currentAssignmentPhase("continue"), "build");
      for (const current of ["refine", "build", "verify", "review", "repair", null, undefined]) assert.equal(currentRunPhase(current), current, "a current or absent phase answers itself");
      assert.ok(Object.isFrozen(LEGACY_RUN_VALUES) && Object.isFrozen(LEGACY_RUN_VALUES.phase), "the table is frozen data");

      const old = Object.freeze({
        runId: "r1",
        brief: Object.freeze({ phase: "continue", loop: Object.freeze({ phase: "continue", sessions: Object.freeze({ continue: Object.freeze({ model: "opus", effortSource: "inherit-continue" }) }) }) }),
        execution: Object.freeze({ version: 2, phases: Object.freeze({ continue: Object.freeze({ model: null }) }), phaseExecutions: Object.freeze({ continue: Object.freeze({ version: 1, phases: Object.freeze({ continue: Object.freeze({ effortSource: "inherit-continue" }) }) }) }) }),
      });
      const read = currentRunRecord(old);
      assert.equal(read.brief.phase, "build");
      assert.equal(read.brief.loop.phase, "build");
      assert.deepEqual(Object.keys(read.brief.loop.sessions), ["build"]);
      assert.equal(read.brief.loop.sessions.build.effortSource, "inherit-build");
      assert.deepEqual(Object.keys(read.execution.phases), ["build"]);
      assert.deepEqual(Object.keys(read.execution.phaseExecutions.build.phases), ["build"]);
      assert.equal(old.brief.loop.phase, "continue", "the record that was read still says continue");
      const current = { runId: "r2", brief: { loop: { phase: "build" } } };
      assert.equal(currentRunRecord(current), current, "a record with nothing to translate is returned as it is");
      assert.deepEqual(currentExecution(null), null);
      assert.deepEqual(currentRunRecords([old]).map((run) => run.brief.loop.phase), ["build"]);
    },
  },
  {
    name: "arch/229 FF-22906 leg 2: the scan is armed — it catches a phase comparison, a phase default and a phase list, and spares the ladder's own decisions",
    run: async () => {
      for (const planted of [
        'if (run.brief.loop.phase === "continue") found();',
        'const phase = declaration?.phase ?? "continue";',
        'const PHASES = ["refine", "continue", "verify"];',
        "const table = { phase: 'continue' };",
      ]) assert.equal(violations(planted).length, 1, `caught: ${planted}`);
      for (const spared of [
        'return { next: "continue", gradeRecord };',
        'if (progressDecision.act === "continue") {',
        'return Object.freeze({ action: "continue", stalls, resets });',
        'return { move: "continue", ref: item.ref };',
        'if (settled.next === "continue") continue;',
        '// phase: "continue" in a comment',
      ]) assert.equal(violations(spared).length, 0, `spared: ${spared}`);
      assert.equal(violations(await readFile(path.join(repoRoot, HOME), "utf8")).length, 0, "the table's own home spells the word as a key, never as a quoted comparison");
      assert.match(await readFile(path.join(repoRoot, HOME), "utf8"), /phase: Object\.freeze\(\{ continue: "build" \}\)/u, "non-vacuous: the home names the old phase");
    },
  },
  {
    name: "arch/229 FF-22906 leg 3: no source module outside the table spells the old phase as a quoted value",
    run: async () => {
      const files = (await readRuntimeFiles(repoRoot, { runtime: "all" })).filter((file) => file.path.endsWith(".mjs"));
      assert.ok(files.length > 400, `guard: the walk reaches the sources (${files.length})`);
      const problems = [];
      for (const file of files) {
        const rel = path.relative(repoRoot, file.path).split(path.sep).join("/");
        if (rel === HOME || rel.includes("/node_modules/") || rel.includes("/test/")) continue;
        for (const found of violations(await readFile(file.path, "utf8"))) problems.push(`${rel}:${found.line}  ${found.text.slice(0, 120)}`);
      }
      assert.deepEqual(problems, [], `translate a recorded phase through ${HOME}; these lines quote the old word:\n${problems.join("\n")}`);
    },
  },
  {
    name: "arch/229 FF-22906 leg 4: no source or UI module outside the table keys a map by the old phase or reads it as a member",
    run: async () => {
      // Each planted shape of a second translation home is caught; the ladder's own words are not.
      for (const planted of ['const WORDS = { continue: "build" };', "const choice = sessions.continue;", "const effort = brief?.loop?.sessions?.continue?.effort;", "f({ refine: 1, continue: 2 });"]) {
        assert.equal(keyReads(planted).length, 1, `caught: ${planted}`);
      }
      for (const spared of ["for (;;) { if (x) continue; }", 'const list = "continue: is a word in a string";', "// sessions.continue in a comment", 'return { next: "continue" };']) {
        assert.equal(keyReads(spared).length, 0, `spared: ${spared}`);
      }
      const files = (await readRuntimeFiles(repoRoot, { runtime: "all" })).map((file) => file.path).filter((file) => file.endsWith(".mjs"));
      const ui = await uiSources(path.join(repoRoot, "apps", "ui", "src"));
      assert.ok(files.length > 400 && ui.length > 20, `guard: the walk reaches the sources (${files.length}) and the UI (${ui.length})`);
      const problems = [];
      for (const file of [...files, ...ui]) {
        const rel = path.relative(repoRoot, file).split(path.sep).join("/");
        if (rel === HOME || rel.includes("/node_modules/") || rel.includes("/test/")) continue;
        for (const found of keyReads(await readFile(file, "utf8"), KEY_EXEMPT[rel] ?? [])) problems.push(`${rel}:${found.line}  ${found.text.slice(0, 120)}`);
      }
      assert.deepEqual(problems, [], `a map keyed by the old phase, or a read of it as a member, is a second translation home; read it through ${HOME}:\n${problems.join("\n")}`);
      for (const [rel, spellings] of Object.entries(KEY_EXEMPT)) {
        const text = await readFile(path.join(repoRoot, rel), "utf8");
        for (const spelling of spellings) assert.ok(text.includes(spelling), `${rel}: the exempted line "${spelling}" is gone — drop the exemption`);
      }
    },
  },
  {
    name: "arch/229 FF-22906 leg 5: no source outside the table names the retired loop id or the retired assignment phase",
    run: async () => {
      const LOOP_IDS = Object.keys(LEGACY_RUN_VALUES.loopId);
      const ASSIGNMENT_WORDS = Object.keys(LEGACY_RUN_VALUES.assignmentPhase).filter((word) => word !== "continue");
      assert.deepEqual([LOOP_IDS, ASSIGNMENT_WORDS], [["loop:autonomous-cascade"], ["autonomous"]]);
      // A retired loop id is any quoted spelling of it; a retired assignment phase is the word quoted on a line that is
      // about a phase (`--autonomous`, a `by: "autonomous"` decision source and the flag's own words are not).
      const loopIds = (text) => stripComments(text).split("\n").map((line, index) => ({ line: index + 1, text: line.trim() })).filter(({ text: t }) => LOOP_IDS.some((id) => t.includes(id)));
      const phases = (text) => stripComments(text).split("\n").map((line, index) => ({ line: index + 1, text: line.trim() })).filter(({ text: t }) => ASSIGNMENT_WORDS.some((word) => new RegExp(`["'\`]${word}["'\`]`, "u").test(t)) && /phase|ASSIGNMENT/iu.test(t));
      assert.equal(loopIds('const SHELL = "loop:autonomous-cascade";').length, 1, "armed: a quoted old id is caught");
      assert.equal(phases('export const ASSIGNMENT_PHASES = ["refine", "autonomous"];').length, 1, "armed: an old assignment phase is caught");
      assert.equal(phases('const decided = { by: "autonomous", at: clock() };').length, 0, "spared: a decision source is not a phase");
      const files = (await readRuntimeFiles(repoRoot, { runtime: "all" })).map((file) => file.path).filter((file) => file.endsWith(".mjs"));
      assert.ok(files.length > 400, `guard: the walk reaches the sources (${files.length})`);
      const problems = [];
      for (const file of files) {
        const rel = path.relative(repoRoot, file).split(path.sep).join("/");
        if (rel === HOME || rel.includes("/node_modules/") || rel.includes("/test/")) continue;
        const text = await readFile(file, "utf8");
        for (const found of [...loopIds(text), ...phases(text)]) problems.push(`${rel}:${found.line}  ${found.text.slice(0, 120)}`);
      }
      assert.deepEqual(problems, [], `translate a recorded loop id or assignment phase through ${HOME}:\n${problems.join("\n")}`);
    },
  },
];
