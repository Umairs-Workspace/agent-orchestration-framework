// FF-22901 (milestone 229 / ADR-001 §6, ADR-008) — THE PLAN'S VOCABULARY HAS ONE HOME.
//
// "The step vocabulary, its canonical order, step scopes, the default plan and `validatePlan` have
//  one home, `packages/contracts/src/work-plan.mjs`. No other source module spells the step list."
//
// WHAT COUNTS AS SPELLING THE LIST, stated so the gate's reach is a decision and not an accident:
//   1. a string literal of a step only the plan names: "security-review" or "benchmark". These are
//      the plan's own words; a module that needs one imports it from the home.
//   2. an array literal holding four or more of the seven step names: a copy of the order.
// MEASURED AT HEAD before 229/00: two modules hold a THREE-name array, `["refine", "build",
// "verify"]` — `LESSON_STAGES` (packages/work/src/memory-vocabulary.mjs) and `ASK_PHASES`
// (packages/mesh/src/park-resume.mjs). Both name the phases a lesson or a question belongs to, not
// the plan's steps, so the array threshold sits above them. Four names is the shortest list that
// carries a plan-only step beside the phases.
//
// WHAT THIS SCAN DOES NOT SEE: a step name assembled at runtime, or read from disk. A table keyed by
// some other value whose values are step names is seen only through rule 1.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PLAN_FINDING_CODES, PLAN_STEPS, validatePlan, defaultPlan, requiredSteps, DEFAULT_PLAN_STEPS, PLAN_STEP_SCOPES } from "@aof/contracts/work-plan";
import { readSrcFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HOME = "packages/contracts/src/work-plan.mjs";
const PLAN_ONLY = ["security-review", "benchmark"];

function spellings(text) {
  const found = [];
  for (const name of PLAN_ONLY) if (new RegExp(`["'\`]${name}["'\`]`, "u").test(text)) found.push(`the literal "${name}"`);
  for (const match of text.matchAll(/\[([^[\]]*)\]/gu)) {
    const names = new Set([...match[1].matchAll(/["'`]([a-z-]+)["'`]/gu)].map((each) => each[1]).filter((each) => PLAN_STEPS.includes(each)));
    if (names.size >= 4) found.push(`an array of ${names.size} step names`);
  }
  return found;
}

export const acdPlanVocabularyOneHomeTests = [
  {
    name: "arch/229 FF-22901: the plan's vocabulary, order, scopes, default plan and validatePlan live in @aof/contracts/work-plan",
    run: async () => {
      assert.deepEqual(PLAN_STEPS, ["refine", "decision-review", "build", "code-review", "security-review", "benchmark", "approve", "verify"]);
      assert.deepEqual(Object.keys(PLAN_STEP_SCOPES), PLAN_STEPS, "every step has its scope, in the canonical order");
      assert.deepEqual(Object.keys(DEFAULT_PLAN_STEPS).sort(), ["chore", "milestone", "spike", "story", "uat"]);
      for (const fn of [validatePlan, defaultPlan, requiredSteps]) assert.equal(typeof fn, "function");
      assert.ok(spellings(await readFile(path.join(repoRoot, HOME), "utf8")).length > 0, "non-vacuous: the scan sees the home's own list");
    },
  },
  {
    name: "arch/229 FF-22901: every code validatePlan emits is declared in PLAN_FINDING_CODES, and controls check's own is too",
    run: async () => {
      const step = (name, extra = {}) => ({ step: name, required: true, source: "default", reason: null, budget: { attempts: 3 }, ...extra });
      const plan = (steps) => ({ schema: 1, item: "1", type: "story", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, range: null, steps });
      const defective = [
        null,
        plan([step("build"), "not a step", step("verify")]),
        plan([step("deploy"), step("build"), step("verify")]),
        plan([step("build"), step("build"), step("verify")]),
        plan([step("verify"), step("build")]),
        plan([step("build"), step("benchmark", { source: "model" }), step("verify")]),
        plan([step("build"), step("verify", { budget: {} })]),
        plan([step("refine"), step("build")]),
        plan([step("build", { irreversible: true }), step("verify")]),
        plan([step("build", { source: "elsewhere", reason: "x" }), step("verify")]),
      ];
      const emitted = new Set(defective.flatMap((each) => validatePlan(each, { path: "p" }).map((finding) => finding.code)));
      assert.ok(emitted.size >= 8, `non-vacuous: ${emitted.size} distinct codes emitted`);
      for (const code of emitted) assert.ok(PLAN_FINDING_CODES.includes(code), `${code} is declared`);
      const check = await readFile(path.join(repoRoot, "packages/work-graph/src/commands/controls-check.mjs"), "utf8");
      for (const [, code] of check.matchAll(/code:\s*"(plan-[a-z-]+)"/gu)) assert.ok(PLAN_FINDING_CODES.includes(code), `${code} (controls check) is declared`);
    },
  },
  {
    name: "arch/229 FF-22901: no other source module spells the step list",
    run: async () => {
      const files = (await readSrcFiles(repoRoot, { runtime: "node" })).filter((file) => /\.(?:mjs|js|cjs)$/u.test(file.path));
      assert.ok(files.length > 100, `non-vacuous: ${files.length} runtime modules scanned`);
      const offenders = [];
      for (const file of files) {
        const rel = path.relative(repoRoot, file.path).replaceAll("\\", "/");
        if (rel === HOME) continue;
        const found = spellings(await readFile(file.path, "utf8"));
        if (found.length > 0) offenders.push(`${rel}: ${found.join(", ")}`);
      }
      assert.deepEqual(offenders, [], "import the step names from @aof/contracts/work-plan instead");
    },
  },
];
