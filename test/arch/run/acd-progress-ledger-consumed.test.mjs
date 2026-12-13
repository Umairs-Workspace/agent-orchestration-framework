import { defaultApplication as _aofApplication } from "aof/default-application";
// F-69-V7: a declared progress authority is not delivered until the production
// build loop consumes it. This guard distinguishes a resolvable ceiling pointer
// from a runtime reader and keeps measurement in loop-progress.mjs.
//
// F-69-V8 widens the same distinction from the ONE bound this story wired to
// EVERY framework loop record that declares a `config:` ceiling. FF-6902 and
// `work-loops-resolved-ceilings` both stop at resolution — they prove a pointer
// names a callable resolver, and are satisfied whether or not anything calls it.
// That is precisely the half F-6900 (69/00's review cap) and F-69-V7 (69/03's
// progress ledger) each slipped through, and the generalisation 69/06's own
// `## Notes` committed to making so there is not a third.
//
// What the F-69-V8 half does NOT reach, stated so it is not mistaken for cover:
// it proves the BOUND has a production reader outside its declaring home, which
// is what the criterion asks. It does not prove that reader is itself reachable
// from a production entry point — `packages/core/src/loop-progress.mjs` read
// `work.loop.buildNoProgressRounds` throughout F-69-V7, while nothing called
// `packages/core/src/loop-progress.mjs`. Reachability for THIS bound is the first test above;
// the quantified check is the register, not the call graph.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

// 54/03 review finding D5 — "is this a usable argv array" is `work:grade`'s own predicate and
// is read here rather than restated, so the declaration and the command that runs it can
// never disagree about what usable means.
const usableCommand = _aofApplication.work.commandTools.grade.usableCommand;
import { LOOP_BOUND_CONFIG_RESOLVERS, resolvesLoopBoundConfigKey } from "@aof/contracts/loop-bounds";
const loadLoops = _aofApplication.graph.work.loops.loadLoops;
import { readRuntimeFiles } from "../../support/read-src-files.mjs";
import { matchedParenSpan } from "../../support/source-slice.mjs";

const root = process.cwd();

// The module that DECLARES a bound cannot be the module that proves it consumed.
// ADR-001 gave the `work.loop.*` family one home; 229/ADR-007 §2 moved the attempt ceiling into it
// (`work.loop.maxAttempts`), so every ceiling the registry cites is resolved by the bounds leaf and has a
// declaring module to exclude. A key the leaf does not resolve would have none.
const BOUND_DECLARING_HOME = "loop-bounds.mjs";
const declaringHomeFor = (key) => (resolvesLoopBoundConfigKey(key) ? BOUND_DECLARING_HOME : null);

// `packages/acd/assets/**` is shipped ASSETS — the loop records themselves and the hook
// bodies installed into a project. An asset mentioning a bound is not the
// running program reading it.
const isProductionUnit = (rel) => !rel.startsWith("bundle/");

// A dotted config path inside a QUOTED STRING is a diagnostic, not a read:
// `resolveLoopBound(cap, "reviewRounds", "work.loop.reviewRounds")` names the key
// it could not resolve. Counting that as consumption would let the real reader be
// deleted while the guard stayed green — the exact failure this check exists to
// catch, one level up.
// EXPORTED for 61/FF-6108 (`acd-harness-ruling-ledgered`), which asks the same question of a
// different subject — "does this module SPELL a knob key, as opposed to quoting one in a
// message?" — and must ask it with the same reading. A second copy of this stripper is a
// second definition of what counts as code, and the two would answer differently the first
// time either was touched. (61/FF-6110 and FF-6102, its other importers, were deleted in 228/04.)
export function codeOnly(source) {
  return source
    .replace(/(^|[^:])\/\/[^\n]*/gu, "$1 ")
    .replace(/\/\*[\s\S]*?\*\//gu, " ")
    .replace(/"(?:[^"\\\n]|\\.)*"/gu, '""')
    .replace(/'(?:[^'\\\n]|\\.)*'/gu, "''")
    .replace(/`(?:[^`\\]|\\.)*`/gu, "``");
}

// Three spellings of a read, and no fourth:
//   1. the bound's own resolver, called by name;
//   2. the config path, read directly off the workspace;
//   3. the resolved field, taken off the policy object the declaring home
//      composes — admitted ONLY for a module that imports that home, because a
//      bare field name matches any identifier that happens to share it, and a
//      matcher that broad turns this guard into a formality.
function readsBound(unit, key) {
  const home = declaringHomeFor(key);
  if (home !== null && unit.rel.endsWith(home)) return false;
  const segments = key.split(".");
  const leaf = segments.at(-1);
  const parent = segments.at(-2);
  const capitalised = `${leaf[0].toUpperCase()}${leaf.slice(1)}`;
  const code = codeOnly(unit.code);
  if (new RegExp(`\\b${leaf}FromConfig\\b`, "u").test(code)) return true;
  if (new RegExp(`\\bresolve${capitalised}\\b`, "u").test(code)) return true;
  if (new RegExp(`\\b${parent}\\s*\\??\\.\\s*${leaf}\\b`, "u").test(code)) return true;
  const importsHome = /from\s+["']@aof\/contracts\/loop-bounds["']/u.test(unit.code) || home !== null && new RegExp(`from\\s+"[^"]*${home}"`, "u").test(unit.code);
  return importsHome && new RegExp(`\\b${leaf}\\b`, "u").test(code);
}

// Every `config:` ceiling on every framework loop record, as `{ nodeId, key }`.
function configCeilings(model) {
  return model.nodes
    .filter((node) => node.kind === "loop")
    .flatMap((node) => (Array.isArray(node.fields.ceiling) ? node.fields.ceiling : [])
      .filter((entry) => entry.kind === "pointer"
        && entry.pointer?.scheme === "config"
        && typeof entry.pointer.operand === "string")
      .map((entry) => ({ nodeId: node.id, key: entry.pointer.operand })));
}

// PURE — ceilings in, production units in, findings out. Pure so the unconsumed
// state can be PLANTED without deleting a real production reader in order to
// prove the check can see one missing.
export function unconsumedCeilings(ceilings, units) {
  const production = units.filter((unit) => isProductionUnit(unit.rel));
  return ceilings.flatMap(({ nodeId, key }) => {
    const readers = production.filter((unit) => readsBound(unit, key)).map((unit) => unit.rel);
    if (readers.length > 0) return [];
    return [{
      code: "loop-ceiling-unconsumed",
      nodeId,
      key,
      message: `${nodeId}: ceiling config:${key} RESOLVES but no production module${declaringHomeFor(key) === null ? "" : ` outside src/${BOUND_DECLARING_HOME}`} reads the bound — a resolvable pointer is a declaration, not a caller (F-6900, F-69-V7, F-69-V8).`,
    }];
  });
}

function readerIndex(ceilings, units) {
  const production = units.filter((unit) => isProductionUnit(unit.rel));
  return new Map(ceilings.map(({ key }) => [
    key,
    production.filter((unit) => readsBound(unit, key)).map((unit) => unit.rel).sort(),
  ]));
}

// Strips the read spellings of ONE bound and leaves every other key standing, so
// the planted mutation reports the ceiling that lost its reader rather than every
// ceiling that shared a module with it.
function withoutReadsOf(code, key) {
  const segments = key.split(".");
  const leaf = segments.at(-1);
  const parent = segments.at(-2);
  const capitalised = `${leaf[0].toUpperCase()}${leaf.slice(1)}`;
  return code
    .replaceAll(`${leaf}FromConfig`, "elidedFromConfig")
    .replaceAll(`resolve${capitalised}`, "resolveElided")
    .replace(new RegExp(`${parent}(\\s*\\??\\.\\s*)${leaf}\\b`, "gu"), `${parent}$1elided`)
    .replace(new RegExp(`\\b${leaf}\\b`, "gu"), "elided");
}

async function productionUnits() {
  const files = await readRuntimeFiles(root);
  return Promise.all(files.map(async (file) => ({ rel: file.rel.replace(/^src\//u, ""), code: await readFile(file.path, "utf8") })));
}

export const archTests = [
  {
    name: "arch/69 F-69-V7 the loop command reaches the progress producer and decision authority",
    run: async () => {
      // 129/04 (ADR-008 §3) — the per-story ladder, and with it the progress producer and the
      // rung-3 grade, moved from the shell to `packages/core/src/loop/cycle.mjs`; the shell reaches both
      // through `settleStoryCycle` and holds no producer of its own. The reach this control
      // protects is therefore read off the LADDER, and the shell is held to reaching the ladder.
      const shell = await readFile(path.join(root, "packages", "work-loop", "src", "commands", "loop.mjs"), "utf8");
      const command = await readFile(path.join(root, "packages", "work-loop", "src", "cycle.mjs"), "utf8");
      const engine = await readFile(path.join(root, "packages", "work-loop", "src", "engine.mjs"), "utf8");
      assert.match(shell, /settleStoryCycle\(phaseRun, bookkeeping, ctx, \{/u, "the shell reaches the producer through the ladder");
      assert.doesNotMatch(shell, /recordBuildProgress\(/u, "…and holds no producer call of its own");
      assert.match(command, /sampleWorktreeProgress/u);
      assert.match(command, /appendProgressSample/u);
      assert.match(shell, /readProgressSamples/u, "the shell still reads the ledger at resume and at the fresh gate");
      assert.match(command, /readProgressSamples/u);
      // RE-AIMED 2026-08-27 (milestone 55 / VERIFICATION F-55-M-5), and re-aimed rather than
      // re-pinned. This asserted one literal ARGUMENT SPELLING —
      // `invokeRegistered("work:grade", { ref: act.ref, run: true }` with `}` required
      // immediately after `run: true` — so 55/02's provenance work adding a THIRD key
      // (`claimRun: phaseRun.record.runId`) and wrapping the call across lines turned it red
      // without touching the reach it exists to protect. Re-measuring the regex to the new
      // spelling would restore green and leave the same tripwire for the next refactor; the
      // rule is that the loop REACHES the grade with the acting item and a real run, not how
      // the object is typed. The call's own argument span is cut by MATCHING PARENS through
      // the one home, so a moved or renamed call fails as NOT FOUND rather than as a false
      // claim about the rule, and extra keys are admitted while a missing `ref`/`run` is not.
      const gradeCall = command.indexOf('invokeRegistered("work:grade"');
      assert.ok(gradeCall >= 0, "the loop command invokes work:grade through the registry");
      const gradeArgs = matchedParenSpan(command, gradeCall);
      assert.ok(gradeArgs != null, "the work:grade invocation's argument list is balanced and closes");
      assert.match(gradeArgs.body, /\bref\b/u, "the grade is taken for the ACTING item — the ladder's own ref, the settled drive's item — not a re-derived one");
      assert.match(gradeArgs.body, /\brun:\s*true\b/u, "the grade is RUN, not read from a stale record");
      assert.match(command, /decideLoopProgress/u);
      assert.match(engine, /evaluateProgressPolicy/u);
      assert.match(engine, /decideBuildProgress/u);
      const productionWrite = command.indexOf("const sample = await recordBuildProgress({");
      const productionDecision = command.indexOf("const progressDecision = decideLoopProgress({", productionWrite);
      assert.ok(productionWrite >= 0 && productionDecision > productionWrite, "the producer runs before its decision is consumed");
      assert.ok(engine.indexOf("evaluateProgressPolicy(") < engine.indexOf("decideBuildProgress("), "attempt stalls are decided before the failing-count derivative");
    },
  },
  {
    name: "arch/69 F-69-V7 the command creates no second progress measurement home",
    run: async () => {
      const command = await readFile(path.join(root, "packages", "work-loop", "src", "commands", "loop.mjs"), "utf8");
      for (const rel of ["packages/work-loop/src/commands/loop.mjs", "packages/work-loop/src/cycle.mjs", "packages/work-loop/src/wave.mjs"]) {
        const member = await readFile(path.join(root, rel), "utf8");
        assert.doesNotMatch(member, /\["status",\s*"--porcelain"\]/u, `${rel} measures no porcelain of its own`);
        assert.doesNotMatch(member, /\["diff",\s*"--numstat"/u, `${rel} measures no numstat of its own`);
        assert.doesNotMatch(member, /\["rev-list",\s*"--count"/u, `${rel} counts no commits of its own`);
      }
      assert.match(command, /commit:\s*head\.trim\(\)/u, "capturing the round's starting commit is not a second measurement");
    },
  },
  {
    name: "arch/69 F-69-V7 this repository declares a runnable grade rubric",
    run: async () => {
      // RE-AIMED AT WHAT THIS CONTROL'S NAME CLAIMS (54/03 review finding D5, cross-lane;
      // recorded in `54/STATE.md` citing 54/02's standing rule). It pinned the literal
      // `["node", "scripts/test.mjs"]` — and on this control node that command is exactly
      // what a runnable rubric is NOT: it spawns the whole suite with no `AOF_GLOBAL_HOME`
      // (fixtures into the real `~/.aof`, which this repo's own PreToolUse hook exists to
      // block) and `global-work-propagation` binds `:4182`, which the live control daemon
      // holds, so the declaration this control froze could never grade green here. A control
      // whose assertion contradicts its own name is the m45/R5 shape; the name is the
      // contract, so the assertions are the name's.
      const config = JSON.parse(await readFile(path.join(root, ".aof", "aof.config.json"), "utf8"));
      const rubric = config.work.rubric;
      // DECLARED, and as an argv ARRAY — through `work:grade`'s OWN predicate rather than a
      // second copy of it (`54/ADR-004` §1: never a shell string).
      assert.ok(rubric != null && typeof rubric === "object", "a rubric is declared");
      assert.equal(usableCommand(rubric.command), true, "…as a usable argv array, never a shell string");
      // RUNNABLE: the runner it names is a file this repository actually carries. A
      // declaration naming a script nobody wrote grades `runner-spawn-failed` forever, and
      // that is the failure this control exists to catch before a loop meets it.
      const runner = rubric.command.find((element) => element.endsWith(".mjs") || element.endsWith(".js"));
      assert.ok(runner != null, `the declared command names a runner script: ${JSON.stringify(rubric.command)}`);
      assert.equal(existsSync(path.resolve(root, runner)), true, `the declared runner exists on disk: ${runner}`);
      // AND ITS REPORT IS DECLARED, with a floor that is real evidence rather than one case.
      assert.equal(rubric.report.format, "tap");
      assert.ok(rubric.report.floor > 0);
    },
  },
  {
    name: "arch/69 F-69-V8 every framework config ceiling has a production reader outside the module that declares it",
    run: async () => {
      const model = await loadLoops(path.join(root, "packages", "acd", "assets"));
      const ceilings = configCeilings(model);
      const units = await productionUnits();

      // Non-vacuity, both sides: a real registry with real ceilings, measured
      // against a real src tree. A check that walks nothing passes everything.
      assert.ok(units.length > 50, `the src tree was actually read: ${units.length} modules`);
      assert.ok(ceilings.length >= 3, `the registry supplied config ceilings to resolve: ${ceilings.length}`);
      assert.deepEqual(
        [...new Set(ceilings.map((entry) => entry.key))].sort(),
        ["work.loop.buildNoProgressRounds", "work.loop.maxAttempts", "work.loop.reviewRounds"],
        "the quantification covers every config ceiling on disk, not a hand-listed subset",
      );

      assert.deepEqual(
        unconsumedCeilings(ceilings, units),
        [],
        "a ceiling whose pointer resolves but whose bound nothing reads is a declaration, not a caller",
      );

      // Name the readers rather than counting them, so a failure says which
      // module was carrying the bound and is now gone.
      for (const [key, readers] of readerIndex(ceilings, units)) {
        assert.ok(readers.length > 0, `${key}: at least one production reader`);
        assert.ok(
          readers.every((rel) => declaringHomeFor(key) === null || !rel.endsWith(BOUND_DECLARING_HOME)),
          `${key}: the declaring home does not count as its own consumer (${readers.join(", ")})`,
        );
      }
    },
  },
  {
    name: "arch/69 F-69-V8 a ceiling that resolves but is read by nothing names itself unconsumed",
    run: async () => {
      const model = await loadLoops(path.join(root, "packages", "acd", "assets"));
      const ceilings = configCeilings(model);
      const units = await productionUnits();
      const subject = "work.loop.buildNoProgressRounds";

      // RESOLUTION and CONSUMPTION are the two states this check exists to tell
      // apart: the planted bound still resolves to a callable, so FF-6902 and
      // work-loops-resolved-ceilings stay green on exactly the tree this reports.
      assert.equal(resolvesLoopBoundConfigKey(subject), true);
      assert.equal(typeof LOOP_BOUND_CONFIG_RESOLVERS[subject], "function");

      const readers = readerIndex(ceilings, units).get(subject);
      assert.ok(readers.length > 0, "the mutation has something real to remove");
      const silenced = units.map((unit) => ({ rel: unit.rel, code: withoutReadsOf(unit.code, subject) }));

      const findings = unconsumedCeilings(ceilings, silenced);
      assert.deepEqual(findings.map((finding) => finding.code), ["loop-ceiling-unconsumed"]);
      assert.deepEqual(findings.map((finding) => finding.key), [subject]);
      assert.match(findings[0].nodeId, /build-to-green/u);
      assert.match(findings[0].message, /RESOLVES but no production module/u);

      // The other ceilings are untouched by the mutation — the check reports the
      // bound that lost its reader, not every bound in the registry.
      assert.equal(unconsumedCeilings(ceilings, units).length, 0);
    },
  },
  {
    name: "arch/69 F-69-V8 the reader detector admits the three real spellings and refuses a quoted key",
    run: () => {
      const key = "work.loop.buildNoProgressRounds";
      const unit = (code) => ({ rel: "commands/probe.mjs", code });
      assert.equal(readsBound(unit("const n = buildNoProgressRoundsFromConfig(ws);\n"), key), true, "the declared resolver");
      assert.equal(readsBound(unit("const n = resolveBuildNoProgressRounds(raw);\n"), key), true, "the pure resolver");
      assert.equal(readsBound(unit("const n = config?.work?.loop?.buildNoProgressRounds;\n"), key), true, "a direct config read");
      assert.equal(
        readsBound(unit('import { loopBoundsFromConfig } from "../loop-bounds.mjs";\nconst { buildNoProgressRounds } = loopBoundsFromConfig(ws);\n'), key),
        true,
        "the resolved field, off the policy the declaring home composes",
      );

      // A diagnostic naming the key it could not resolve is not a read. Without
      // this, deleting the real reader would leave the guard green on the error
      // string that reports the deletion.
      assert.equal(readsBound(unit('throw new Error("work.loop.buildNoProgressRounds is unset");\n'), key), false, "a quoted config path");
      assert.equal(readsBound(unit("// reads work.loop.buildNoProgressRounds one day\n"), key), false, "a comment");
      assert.equal(readsBound(unit("const { buildNoProgressRounds } = somethingElse();\n"), key), false, "a bare field name with no import of the declaring home");
      assert.equal(readsBound({ rel: "loop-bounds.mjs", code: "export const resolveBuildNoProgressRounds = (v) => v;\n" }, key), false, "the declaring home is not its own consumer");

      // 229/ADR-007 §2: the attempt ceiling is a member of the bounds leaf's maps, so the leaf declares it and is excluded;
      // its four resolution sites read it through the leaf's accessor.
      assert.equal(declaringHomeFor("work.loop.maxAttempts"), "loop-bounds.mjs");
      assert.equal(readsBound(unit("const cap = maxAttemptsFromConfig(ctx.workspace.config) ?? 3;\n"), "work.loop.maxAttempts"), true);
      assert.equal(readsBound({ rel: "loop-bounds.mjs", code: "export const maxAttemptsFromConfig = (config) => config?.work?.loop?.maxAttempts;\n" }, "work.loop.maxAttempts"), false, "the declaring leaf is not its own consumer");
    },
  },
];
