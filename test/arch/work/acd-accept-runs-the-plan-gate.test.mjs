// FF-22904 — milestone 229 / ADR-004. "Every move to done reaches plan-gate.mjs. The plan gate's evidence rules
// live only there."
//
// TWO LEGS, because the invariant is two claims.
//
// THE RULES HAVE ONE HOME. `packages/work/src/plan-gate.mjs` is the only source module that spells the gate's
// refusal, its record heading, or the fields a step's passing record is read from. A second module that judged a
// security review, a benchmark or an approval would be a second gate, and the first time the two disagreed an item
// would be refused at one door and accepted at another. The status verb gains only the call.
//
// EVERY MOVE TO DONE REACHES IT. Driven through the SHIPPED status verb with planted collaborators, never by grepping
// for a call: a story, a milestone and a chore whose plans require a step with no passing record are each refused
// `plan-step-missing` on their move to `done`, and nothing is written. Removing the call from the verb, or scoping
// it to one type, reds the matching case.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addPlanStep, defaultPlan, planStep } from "@aof/contracts/work-plan";
import { createItemStatusCommand } from "@aof/work/commands/item-status";
import { writePlan } from "@aof/work/plan-store";
import { appendRegressionRow, regressionRecordPath } from "@aof/work/regression-record";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HOME = "packages/work/src/plan-gate.mjs";
const DOOR = "packages/work/src/commands/item-status.mjs";
// Spelled in fragments so this file is not itself a match.
const NEEDLES = [["plan-step", "missing"].join("-"), ["Plan steps", "skipped"].join(" "), ["benchmark", "result"].join("?."), ["benchmark", "result"].join(".")];

async function sourceFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await sourceFiles(full)));
    else if (entry.name.endsWith(".mjs")) out.push(full);
  }
  return out;
}

async function packageSources() {
  const files = [];
  for (const name of await readdir(path.join(root, "packages"))) {
    try {
      files.push(...(await sourceFiles(path.join(root, "packages", name, "src"))));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  return files;
}

function plantedVerb(item) {
  const transitions = [];
  const { itemStatusCommand } = createItemStatusCommand({
    resolveItem: async () => item,
    resolveItemExact: async () => item,
    requireLocalCheckout: () => {},
    transitionItemStatus: async (target, { toStatus }) => {
      transitions.push(toStatus);
      return { record: { ref: target.ref, status: toStatus, from: target.status }, effects: [] };
    },
    renderWithPropagationWarnings: (text) => text,
    threadPropagationWarnings: (result) => result,
    doctorWork: async () => [],
    headCommit: async () => "c".repeat(40),
    buildNotifyEnvelope: () => ({}),
    notify: async () => {},
    auditItem: async () => ({ findings: [] }),
  });
  return { itemStatusCommand, transitions };
}

async function refusal(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return assert.fail("expected a refusal");
}

export const archTests = [
  {
    name: "arch/229 FF-22904 (1): the plan gate's evidence rules have one home — only plan-gate.mjs spells them",
    async run() {
      for (const needle of NEEDLES) {
        const spelling = [];
        for (const file of await packageSources()) {
          if ((await readFile(file, "utf8")).includes(needle)) spelling.push(path.relative(root, file).split(path.sep).join("/"));
        }
        assert.deepEqual(spelling, [HOME], `exactly one source module spells "${needle}"`);
      }
      const door = await readFile(path.join(root, DOOR), "utf8");
      assert.match(door, /import \{[^}]*\badmitThroughPlan\b[^}]*\} from "\.\.\/plan-gate\.mjs";/u, "the status verb takes the gate from its home");
    },
  },
  ...[
    ["a story", { type: "story", status: "in-review", ref: "9/01", parent: "9" }, ["security-review", "the milestone holds SECURITY.md"]],
    ["a milestone", { type: "milestone", status: "in-review", ref: "9", parent: null }, ["benchmark", "a task scenario is tagged @benchmark"]],
    ["a chore", { type: "chore", status: "in-progress", ref: "10", parent: null }, ["benchmark", "a task scenario is tagged @benchmark"]],
    // A type with no stories is its own story, so its story steps are checked on it too.
    ["a chore's story step", { type: "chore", status: "in-progress", ref: "11", parent: null }, ["security-review", "a task scenario is tagged @security"]],
  ].map(([label, shape, [step, reason]]) => ({
    name: `arch/229 FF-22904 (2): ${label}'s move to done reaches the plan gate, and a required step with no record refuses it`,
    async run() {
      const tmp = await mkdtemp(path.join(os.tmpdir(), "aof-ff22904-"));
      try {
        const dir = path.join(tmp, "wiki", "work", "item");
        await mkdir(dir, { recursive: true });
        const item = { ...shape, dir };
        const plan = addPlanStep(defaultPlan({ item: item.ref, type: item.type, at: "2026-12-12T00:00:00.000Z", attempts: 3 }), planStep(step, { source: "signal", reason, attempts: 3 }));
        await writePlan(dir, plan);
        await writeFile(regressionRecordPath(dir), appendRegressionRow(null, { commit: "a".repeat(40), instant: "2026-12-12T00:00:00Z", scope: "all", result: "green", detail: null }), "utf8");
        const { itemStatusCommand, transitions } = plantedVerb(item);
        const ctx = { workspace: { projectRoot: tmp, workDir: path.join(tmp, "wiki", "work"), config: {} } };
        const error = await refusal(itemStatusCommand.run({ ref: item.ref, status: "done" }, ctx));
        assert.equal(error.code, "plan-step-missing", error.message);
        assert.deepEqual(error.detail.missing.map((answer) => answer.step), [step]);
        assert.deepEqual(transitions, [], "nothing was written");
      } finally {
        await rm(tmp, { recursive: true, force: true });
      }
    },
  })),
];
