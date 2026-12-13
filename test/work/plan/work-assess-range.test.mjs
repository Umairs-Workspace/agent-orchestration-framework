import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
// Traceability wiring for milestone 229 / story 04 — wiki/work/229_milestone_work-execute-front-door/
// stories/04_story_aof-work-start-runs-the-plan/tasks/ — the half that runs `aof work assess` over a range:
//   01_a-range-plan-follows-the-coupling.feature  (R2 E6-E10, the range's own folder, the unavailable graph)
//   02_a-spike-decides-what-follows.feature       (the decision node, and none for a spike nothing depends on)
//   03_a-joint-gate-holds-the-set.feature         (E15 `--joint-gate`, a model's added gate)
//
// `aof work assess <first>-<last>` assesses every member as a single item is assessed and writes the range's
// plan beside them: nodes drawn from `depends` and from graph impact over the members' declared files
// (229/ADR-005 §3). The graph is the injected port, so every row hands the command a stub that answers from a
// table; no row builds a real graph. The suite drives the command in process over a scratch stream, and
// spawns the CLI only where the row is about the verb's face.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RANGE_NODE_KINDS, RANGE_NODE_SOURCES, PLAN_FINDING_CODES, serializePlan, validatePlan } from "@aof/contracts/work-plan";
import { createAssessCommand } from "@aof/work/commands/assess";
import { findWork } from "@aof/work/discovery";
import { buildRangeNodes } from "@aof/work/range-assess";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { assembleCommandsAssess, createGraphImpactPort } from "../../../packages/core/src/application/bindings/commands/assess.mjs";

const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const appAssess = _aofApplication.getCommand("work:assess");
const check = _aofApplication.getCommand("work:controls-check");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const CLI = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const NOW = "2026-12-12T00:00:00.000Z";

const frontmatter = (fields) => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n`;
const record = (type, number, slug, extra = {}) => frontmatter({
  type, number, slug, title: `"${type} ${slug}"`, status: "not-started", created: "2026-12-01", updated: "2026-12-01", schema: 1, ...extra,
});
const list = (items) => `[${items.join(", ")}]`;

// A stub of the graph port core injects: it answers from `table` (declared file → its dependencies and
// dependents) and records every ask. A file the table lacks is `present: false`, which the graph says of a
// file it does not cover.
function stubGraph(table = {}) {
  const asked = [];
  const port = async (paths) => {
    asked.push([...paths]);
    return { files: paths.map((file) => (table[file] ? { file, present: true, dependencies: [], dependents: [], ...table[file] } : { file, present: false, dependencies: [], dependents: [] })) };
  };
  port.asked = asked;
  return port;
}

// The command built the way core builds it, over a stub port; resolution reads the scratch stream.
const commandWith = (graphImpact) => createAssessCommand({
  resolveItemExact: async (ctx, ref) => (await findWork(ctx.workspace.workDir, ref)).find((row) => row.ref === ref) ?? null,
  requireLocalCheckout: (item) => item,
  resolveAttemptCeiling: () => 3,
  codeReviewSetting: () => null,
  graphImpact,
}).assessCommand;

// withRange(members, body, { graph }) — a scratch repository whose stream holds `members`:
//   { number, type?, slug, depends?, stories?: [files[]] }  a milestone (default) with one story per entry of
//   `stories`, each declaring its `files:`; a spike holds no stories. `graph` is the port the command is given.
async function withRange(members, body, { graph } = {}) {
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-assess-range-")));
  const root = path.join(tmp, "repo");
  const workDir = path.join(root, "wiki", "work");
  const env = { AOF_GLOBAL_HOME: path.join(tmp, "home") };
  try {
    const write = async (relative, text) => {
      await mkdir(path.dirname(path.join(workDir, relative)), { recursive: true });
      await writeFile(path.join(workDir, relative), text, "utf8");
    };
    for (const member of members) {
      const type = member.type ?? "milestone";
      const folder = `${member.number}_${type}_${member.slug}`;
      const doc = { milestone: "SPEC.md", spike: "SPIKE.md", chore: "CHORE.md" }[type];
      await write(`${folder}/${doc}`, record(type, member.number, member.slug, member.depends ? { depends: list(member.depends) } : {}));
      for (const [index, files] of (member.stories ?? []).entries()) {
        const number = String(index).padStart(2, "0");
        await write(`${folder}/stories/${number}_story_s${number}/STORY.md`, record("story", number, `s${number}`, { parent: member.number, files: list(files) }));
      }
    }
    await mkdir(path.join(root, ".aof"), { recursive: true });
    await writeFile(path.join(root, ".aof", "aof.config.json"), `${JSON.stringify({ name: "assess-range-fixture", work: { dir: "./wiki/work", intake: "backlog" } }, null, 2)}\n`, "utf8");
    const workspace = await loadWorkspace(root, undefined, { env });
    const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } };
    const cli = (...args) => spawnCliSync(process.execPath, [CLI, ...args], { cwd: root, encoding: "utf8", windowsHide: true, env: { ...process.env, ...env, NODE_NO_WARNINGS: "1" } });
    const command = commandWith(graph === undefined ? stubGraph() : graph);
    const assess = (ref, extra = {}) => command.run({ ref, now: NOW, ...extra }, ctx);
    return await body({ root, workDir, ctx, cli, assess, command });
  } finally {
    await rm(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}

const exists = (file) => stat(file).then(() => true, () => false);
const rangeFile = (fx, range) => path.join(fx.workDir, "execution", range, "plan.json");
const memberPlanFile = (fx, folder) => path.join(fx.workDir, folder, "execution", "plan.json");
const dry = (fx, ref, extra = {}) => fx.assess(ref, { dryRun: true, ...extra });
const nodeOf = (result, id) => result.plan.nodes.find((node) => node.id === id);
const idsOf = (result) => result.plan.nodes.map((node) => node.id);

async function refusal(promise) {
  try {
    await promise;
  } catch (error) {
    return error.code;
  }
  assert.fail("expected a refusal");
}

async function additionsFile(fx, additions) {
  const file = path.join(fx.root, "..", `additions-${Math.random().toString(16).slice(2)}.json`);
  await writeFile(file, typeof additions === "string" ? additions : JSON.stringify(additions), "utf8");
  return file;
}

// Two milestones that `depends` leaves independent, each with one story declaring one file.
const TWO = [
  { number: 20, slug: "alpha", stories: [["src/a.mjs"]] },
  { number: 21, slug: "beta", stories: [["src/b.mjs"]] },
];

const T01 = "229/04 01";
const T02 = "229/04 02";
const T03 = "229/04 03";

export const workAssessRangeTests = [
  // ---- task 01 · a range plan follows the coupling -----------------------------------------
  {
    name: `${T01} E6 · a depends chain is sequential: 228, then 229 after 228, then 230 after 229`,
    run: () => withRange([
      { number: 228, slug: "first" },
      { number: 229, slug: "second", depends: [228] },
      { number: 230, slug: "third", depends: [229] },
    ], async (fx) => {
      const result = await dry(fx, "228-230");
      assert.equal(result.type, "range");
      assert.equal(result.item, "228-230");
      assert.deepEqual(result.plan.members, ["228", "229", "230"]);
      assert.deepEqual(result.plan.nodes, [
        { id: "228", kind: "item", ref: "228", after: [], source: "assessment", reason: null },
        { id: "229", kind: "item", ref: "229", after: ["228"], source: "assessment", reason: "229 depends on 228" },
        { id: "230", kind: "item", ref: "230", after: ["229"], source: "assessment", reason: "230 depends on 229" },
      ]);
      assert.deepEqual(result.plan.assessed, { at: NOW, stage: "intake" });
      assert.equal(result.written, false);
    }),
  },
  {
    name: `${T01} E6 · a chain orders every pair, so graph impact is never asked, and a dependency outside the range draws nothing`,
    run: () => {
      const graph = stubGraph();
      return withRange([
        { number: 228, slug: "first", stories: [["src/a.mjs"]] },
        { number: 229, slug: "second", depends: [228, 100], stories: [["src/b.mjs"]] },
      ], async (fx) => {
        const result = await dry(fx, "228-229");
        assert.deepEqual(nodeOf(result, "229").after, ["228"]);
        assert.equal(nodeOf(result, "229").reason, "229 depends on 228");
        assert.deepEqual(graph.asked, [], "no pair was left for the graph to judge");
      }, { graph });
    },
  },
  {
    name: `${T01} E7 · independent, uncoupled members are parallel branches, and a join waits for both`,
    run: () => {
      const graph = stubGraph({ "src/a.mjs": { dependencies: ["src/shared.mjs"] }, "src/b.mjs": { dependencies: ["src/other.mjs"] } });
      return withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.deepEqual(nodeOf(result, "20").after, []);
        assert.deepEqual(nodeOf(result, "21").after, [], "no edge between the two item nodes");
        assert.equal(nodeOf(result, "21").reason, null);
        assert.deepEqual(nodeOf(result, "join"), { id: "join", kind: "join", after: ["20", "21"], source: "assessment", reason: "the range ends when every branch has" });
        assert.deepEqual(idsOf(result), ["20", "21", "join"]);
        assert.deepEqual(graph.asked, [["src/a.mjs", "src/b.mjs"]], "one ask, for the two members' declared files");
      }, { graph });
    },
  },
  {
    name: `${T01} E8 · coupled members are sequential, and the reason names both files`,
    run: () => {
      // 21's declared file imports 20's: the coupling is in graph impact's dependencies of 21's file.
      const graph = stubGraph({ "src/a.mjs": {}, "src/b.mjs": { dependencies: ["src/a.mjs"] } });
      return withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.deepEqual(nodeOf(result, "20").after, []);
        assert.deepEqual(nodeOf(result, "21").after, ["20"], "the second runs after the first");
        assert.equal(nodeOf(result, "21").reason, "21 is coupled to 20: src/a.mjs and src/b.mjs");
        assert.equal(nodeOf(result, "join"), undefined, "one chain ends in one node, so it has no join");
      }, { graph });
    },
  },
  {
    name: `${T01} E8 · coupling is found from either member's side, and two members declaring the same file are coupled`,
    run: async () => {
      // 20's file is imported BY 21's (a dependent of 20's file), the other direction from the row above.
      await withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.equal(nodeOf(result, "21").reason, "21 is coupled to 20: src/a.mjs and src/b.mjs");
      }, { graph: stubGraph({ "src/a.mjs": { dependents: ["src/b.mjs"] }, "src/b.mjs": {} }) });
      await withRange([
        { number: 20, slug: "alpha", stories: [["src/same.mjs"]] },
        { number: 21, slug: "beta", stories: [["src/same.mjs"]] },
      ], async (fx) => {
        const result = await dry(fx, "20-21");
        assert.deepEqual(nodeOf(result, "21").after, ["20"]);
        assert.equal(nodeOf(result, "21").reason, "21 is coupled to 20: src/same.mjs and src/same.mjs");
      }, { graph: stubGraph({ "src/same.mjs": {} }) });
    },
  },
  {
    name: `${T01} E9 · unknown coupling is sequential, never parallel: a member with no stories has no declared files`,
    run: () => withRange([
      { number: 20, slug: "alpha", stories: [["src/a.mjs"]] },
      { number: 21, slug: "beta" },
    ], async (fx) => {
      const result = await dry(fx, "20-21");
      assert.deepEqual(nodeOf(result, "21").after, ["20"]);
      assert.equal(nodeOf(result, "21").reason, "coupling unknown: 21 has no declared files");
      assert.equal(nodeOf(result, "join"), undefined);
    }, { graph: stubGraph({ "src/a.mjs": {} }) }),
  },
  {
    name: `${T01} E9 · a story that declares an empty files list declares nothing, and a file the graph does not cover is unknown`,
    run: async () => {
      await withRange([
        { number: 20, slug: "alpha", stories: [[]] },
        { number: 21, slug: "beta", stories: [["src/b.mjs"]] },
      ], async (fx) => {
        const result = await dry(fx, "20-21");
        assert.equal(nodeOf(result, "21").reason, "coupling unknown: 20 has no declared files");
      }, { graph: stubGraph({ "src/b.mjs": {} }) });
      // `present: false` is a coverage gap, not "no coupling" (the graph's own rule).
      await withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.deepEqual(nodeOf(result, "21").after, ["20"]);
        assert.equal(nodeOf(result, "21").reason, "coupling unknown: src/b.mjs is not covered by the code graph");
      }, { graph: stubGraph({ "src/a.mjs": {} }) });
    },
  },
  {
    name: `${T01} E10 · a shared upstream feeds its dependents in parallel: A first, then B and C after A with no edge between them`,
    run: () => withRange([
      { number: 20, slug: "upstream", stories: [["src/a.mjs"]] },
      { number: 21, slug: "left", depends: [20], stories: [["src/b.mjs"]] },
      { number: 22, slug: "right", depends: [20], stories: [["src/c.mjs"]] },
    ], async (fx) => {
      const result = await dry(fx, "20-22");
      assert.deepEqual(nodeOf(result, "20").after, []);
      assert.deepEqual(nodeOf(result, "21").after, ["20"]);
      assert.deepEqual(nodeOf(result, "22").after, ["20"]);
      assert.equal(nodeOf(result, "22").reason, "22 depends on 20", "no coupling edge to 21");
      assert.deepEqual(nodeOf(result, "join").after, ["21", "22"]);
    }, { graph: stubGraph({ "src/a.mjs": {}, "src/b.mjs": {}, "src/c.mjs": {} }) }),
  },
  {
    name: `${T01} a written range plan lives in the range's own folder, and each member's own plan names it`,
    run: () => withRange([
      { number: 228, slug: "first" },
      { number: 229, slug: "second", depends: [228] },
      { number: 230, slug: "third", depends: [229] },
    ], async (fx) => {
      // 228 was assessed alone first: its plan keeps its steps and gains the range.
      await fx.assess("228");
      const alone = JSON.parse(await readFile(memberPlanFile(fx, "228_milestone_first"), "utf8"));
      assert.equal(alone.range, null);

      const result = await fx.assess("228-230");
      assert.equal(result.written, true);
      assert.equal(result.path, "wiki/work/execution/228-230/plan.json");
      const text = await readFile(rangeFile(fx, "228-230"), "utf8");
      assert.ok(text.endsWith("}\n") && !text.endsWith("\n\n"), "one trailing newline");
      assert.deepEqual(JSON.parse(text), result.plan);
      assert.deepEqual(Object.keys(JSON.parse(text)), ["schema", "item", "type", "assessed", "members", "nodes"]);
      assert.deepEqual(Object.keys(JSON.parse(text).nodes[1]), ["id", "kind", "ref", "after", "source", "reason"]);
      assert.ok(text.startsWith('{\n  "schema": 1,\n  "item": "228-230",\n  "type": "range",\n'), "two-space JSON in the fixed key order");

      for (const [folder, ref] of [["228_milestone_first", "228"], ["229_milestone_second", "229"], ["230_milestone_third", "230"]]) {
        const member = JSON.parse(await readFile(memberPlanFile(fx, folder), "utf8"));
        assert.equal(member.range, "228-230", `${ref}'s plan names the range`);
        assert.equal(member.item, ref);
        assert.equal(member.type, "milestone");
      }
      const kept = JSON.parse(await readFile(memberPlanFile(fx, "228_milestone_first"), "utf8"));
      assert.deepEqual(kept.steps, alone.steps, "an existing member plan keeps its steps");
      assert.deepEqual(result.members.map((member) => member.ref), ["228", "229", "230"]);
      assert.equal(result.members[0].path, "wiki/work/228_milestone_first/execution/plan.json");
      assert.equal(result.members[0].judgement, "needed");

      // Assessed again from the same facts, nothing is rewritten.
      const again = await fx.assess("228-230", { now: "2026-12-13T00:00:00.000Z" });
      assert.equal(again.written, false);
      assert.equal(await readFile(rangeFile(fx, "228-230"), "utf8"), text);

      // controls check judges the written range plan as it does every plan.
      const checked = check.cli.json(await check.run({}, fx.ctx));
      assert.equal(checked.plans.plans, 4, "the range's plan and its three members'");
      assert.deepEqual(checked.plans.findings, []);
    }),
  },
  {
    name: `${T01} a dry run writes nothing, and a range that resolves no member refuses item-not-found`,
    run: () => withRange(TWO, async (fx) => {
      const result = await dry(fx, "20-21");
      assert.equal(result.dryRun, true);
      assert.equal(result.written, false);
      assert.equal(await exists(path.join(fx.workDir, "execution")), false);
      assert.equal(await exists(memberPlanFile(fx, "20_milestone_alpha")), false);
      assert.equal(await refusal(fx.assess("90-95")), "item-not-found");
      assert.equal(await refusal(fx.assess("21-20")), "item-not-found", "a range runs low to high");
      assert.deepEqual((await readdir(fx.workDir)).filter((name) => name === "execution"), []);
    }),
  },
  {
    name: `${T01} a graph that cannot be built makes every edge sequential, with a reason naming the unavailable graph`,
    run: async () => {
      const reason = (why) => `coupling unknown: the code graph is unavailable (${why})`;
      // The port answers `unavailable` (no graph built, or an unreadable one).
      await withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.deepEqual(nodeOf(result, "21").after, ["20"]);
        assert.equal(nodeOf(result, "21").reason, reason("no-graph"));
        assert.equal(nodeOf(result, "join"), undefined);
      }, { graph: async () => ({ unavailable: "no-graph" }) });
      // The port throws.
      await withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.equal(nodeOf(result, "21").reason, reason("graph-unreadable"));
      }, { graph: async () => { throw Object.assign(new Error("boom"), { code: "graph-unreadable" }); } });
      // No port at all, and the application as core assembles it here: nothing answers, so nothing is parallel.
      await withRange(TWO, async (fx) => {
        const result = await dry(fx, "20-21");
        assert.deepEqual(nodeOf(result, "21").after, ["20"]);
        assert.match(nodeOf(result, "21").reason, /^coupling unknown: the code graph is unavailable \(.+\)$/u);
        const viaApplication = await appAssess.run({ ref: "20-21", dryRun: true, now: NOW }, fx.ctx);
        assert.deepEqual(nodeOf(viaApplication, "21").after, ["20"], "the real command draws the same edge");
        assert.match(nodeOf(viaApplication, "21").reason, /^coupling unknown: the code graph is unavailable \(.+\)$/u);
      }, { graph: null });
    },
  },

  {
    name: `${T01} core's graph port reduces the code engine's relations to files in the order asked, or an unavailable answer`,
    run: async () => {
      const ctx = { workspace: { projectRoot: "/repo" } };
      const calls = [];
      const served = createGraphImpactPort({ relations: async (paths, options) => { calls.push([paths, options]); return { served: true, available: true, files: paths.map((file) => ({ file, present: true, dependencies: [], dependents: [] })) }; } });
      assert.deepEqual((await served(["a.mjs", "b.mjs"], ctx)).files.map((entry) => entry.file), ["a.mjs", "b.mjs"]);
      assert.deepEqual(calls, [[["a.mjs", "b.mjs"], { projectRoot: "/repo" }]]);
      assert.deepEqual(await createGraphImpactPort({ relations: async () => ({ served: true, available: false, unavailable: "no-graph", files: [] }) })(["a.mjs"], ctx), { unavailable: "no-graph" });
      assert.deepEqual(await createGraphImpactPort({ relations: async () => ({ served: false, code: "no-code-backend" }) })(["a.mjs"], ctx), { unavailable: "no-code-backend" });
      // Assembled without the code engine, the command still stands: its graph reads as unavailable.
      const resolvers = { resolveItemExact: async () => null, requireLocalCheckout: () => null };
      assert.equal(typeof assembleCommandsAssess({ commandsResolveServices: resolvers, commandsRunRetryServices: { resolveAttemptCeiling: () => 3 } }).assessCommand.run, "function");
      assert.equal(typeof assembleCommandsAssess({ commandsResolveServices: resolvers, commandsRunRetryServices: { resolveAttemptCeiling: () => 3 }, knowledgeEngineServices: { codeEngine: { relations: async () => ({}) } } }).assessCommand.run, "function");
    },
  },

  // ---- task 02 · a spike decides what follows -----------------------------------------------
  {
    name: `${T02} a spike in a range is assessed with a decision node, after the spike and gating its dependent`,
    run: () => withRange([
      { number: 226, type: "spike", slug: "probe" },
      { number: 227, slug: "build", depends: [226], stories: [["src/a.mjs"]] },
    ], async (fx) => {
      const result = await dry(fx, "226-227");
      assert.deepEqual(result.plan.nodes, [
        { id: "226", kind: "item", ref: "226", after: [], source: "assessment", reason: null },
        { id: "decision-226", kind: "decision", ref: "226", after: ["226"], source: "assessment", reason: "227 depends on spike 226" },
        { id: "227", kind: "item", ref: "227", after: ["decision-226"], source: "assessment", reason: "227 depends on 226" },
      ]);
      assert.equal(nodeOf(result, "join"), undefined);
    }),
  },
  {
    name: `${T02} a spike with several dependents joins their reasons, and each waits on the decision`,
    run: () => withRange([
      { number: 226, type: "spike", slug: "probe" },
      { number: 227, slug: "left", depends: [226], stories: [["src/a.mjs"]] },
      { number: 228, slug: "right", depends: [226], stories: [["src/b.mjs"]] },
    ], async (fx) => {
      const result = await dry(fx, "226-228");
      assert.equal(nodeOf(result, "decision-226").reason, "227 depends on spike 226; 228 depends on spike 226");
      assert.deepEqual(nodeOf(result, "227").after, ["decision-226"]);
      assert.deepEqual(nodeOf(result, "228").after, ["decision-226"]);
      assert.deepEqual(nodeOf(result, "join").after, ["227", "228"]);
      assert.equal(result.plan.nodes.filter((node) => node.kind === "decision").length, 1);
    }, { graph: stubGraph({ "src/a.mjs": {}, "src/b.mjs": {} }) }),
  },
  {
    name: `${T02} a spike with no dependent in the range gets no decision node`,
    run: () => withRange([
      { number: 226, type: "spike", slug: "probe" },
      { number: 227, slug: "other", stories: [["src/a.mjs"]] },
      { number: 228, slug: "later", depends: [100], stories: [["src/b.mjs"]] },
    ], async (fx) => {
      // Started alone, it is a single item: its plan is its steps, and holds no node at all.
      const alone = await dry(fx, "226");
      assert.equal(alone.type, "spike");
      assert.equal(alone.plan.nodes, undefined);
      assert.deepEqual(alone.plan.steps.map((step) => step.step), ["build", "verify"]);
      // A range holding it, with nothing depending on it, draws no decision either.
      const ranged = await dry(fx, "226-228");
      assert.equal(ranged.plan.nodes.some((node) => node.kind === "decision"), false);
      assert.equal(nodeOf(ranged, "226").kind, "item");
      const single = await dry(fx, "226-226");
      assert.deepEqual(idsOf(single), ["226"]);
    }, { graph: stubGraph({ "src/a.mjs": {}, "src/b.mjs": {} }) }),
  },

  // ---- task 03 · a joint gate holds the set -------------------------------------------------
  {
    name: `${T03} E15 · --joint-gate puts a gate node over the range's members with the reason "requested with --joint-gate"`,
    run: () => withRange([
      { number: 228, slug: "first" },
      { number: 229, slug: "second", depends: [228] },
    ], async (fx) => {
      const result = await dry(fx, "228-229", { jointGate: true });
      assert.deepEqual(nodeOf(result, "gate"), { id: "gate", kind: "gate", members: ["228", "229"], after: ["228", "229"], source: "operator", reason: "requested with --joint-gate" });
      assert.deepEqual(idsOf(result), ["228", "229", "gate"], "the gate comes after both items, and a single end needs no join");
      assert.equal(result.written, false);

      // Written, the gate stays: a re-assessment without the flag never removes it.
      await fx.assess("228-229", { jointGate: true });
      assert.deepEqual(JSON.parse(await readFile(rangeFile(fx, "228-229"), "utf8")).nodes.at(-1).source, "operator");
      const again = await dry(fx, "228-229");
      assert.deepEqual(nodeOf(again, "gate"), nodeOf(result, "gate"));
      assert.equal(await refusal(fx.assess("228", { jointGate: true })), "joint-gate-needs-range", "a gate needs a set to hold");
    }),
  },
  {
    name: `${T03} E15 · the join waits on the gate rather than on the gated members`,
    run: () => withRange([
      { number: 20, slug: "alpha", stories: [["src/a.mjs"]] },
      { number: 21, slug: "beta", stories: [["src/b.mjs"]] },
    ], async (fx) => {
      const result = await dry(fx, "20-21", { jointGate: true });
      assert.deepEqual(nodeOf(result, "gate").after, ["20", "21"]);
      assert.equal(nodeOf(result, "join"), undefined, "the gate is the one end, so there is nothing to join");
    }, { graph: stubGraph({ "src/a.mjs": {}, "src/b.mjs": {} }) }),
  },
  {
    name: `${T03} the model may add a joint gate, with its reason, stored with source "model"`,
    run: () => withRange([
      { number: 228, slug: "api", stories: [["src/a.mjs"]] },
      { number: 229, slug: "client", stories: [["src/b.mjs"]] },
      { number: 230, slug: "elsewhere", stories: [["src/c.mjs"]] },
    ], async (fx) => {
      const reason = "the API and its client must release together";
      const file = await additionsFile(fx, { add: [{ kind: "gate", members: ["228", "229"], reason }] });
      const result = await fx.assess("228-230", { add: file });
      assert.deepEqual(nodeOf(result, "gate"), { id: "gate", kind: "gate", members: ["228", "229"], after: ["228", "229"], source: "model", reason });
      assert.deepEqual(nodeOf(result, "join").after, ["230", "gate"], "the join waits on the gate, and on the member outside it");
      assert.equal(result.written, true);
      const written = JSON.parse(await readFile(rangeFile(fx, "228-230"), "utf8"));
      assert.deepEqual(written.nodes.find((node) => node.id === "gate"), nodeOf(result, "gate"));
      assert.deepEqual(written.nodes.filter((node) => node.kind === "item").map((node) => node.after), [[], [], []]);

      // A model only adds: a later operator gate sits beside it, and the model's stays.
      const both = await fx.assess("228-230", { jointGate: true });
      assert.deepEqual(both.plan.nodes.filter((node) => node.kind === "gate").map((node) => [node.id, node.source]), [["gate", "model"], ["gate-2", "operator"]]);
      assert.equal(validatePlan(both.plan).length, 0);
    }, { graph: stubGraph({ "src/a.mjs": {}, "src/b.mjs": {}, "src/c.mjs": {} }) }),
  },
  {
    name: `${T03} an addition to a range is a gate over its members with a reason, or nothing is written`,
    run: () => withRange(TWO, async (fx) => {
      const refuse = async (additions, code) => {
        assert.equal(await refusal(fx.assess("20-21", { add: await additionsFile(fx, additions) })), code);
        assert.equal(await exists(rangeFile(fx, "20-21")), false, "nothing was written");
      };
      await refuse({ add: [{ kind: "gate", members: ["20", "21"] }] }, "plan-node-unexplained");
      await refuse({ add: [{ kind: "gate", members: ["20", "21"], reason: "  " }] }, "plan-node-unexplained");
      await refuse({ add: [{ kind: "gate", members: ["20", "99"], reason: "x" }] }, "plan-additions-unreadable");
      await refuse({ add: [{ kind: "decision", members: ["20"], reason: "x" }] }, "plan-additions-unreadable");
      await refuse({ add: [{ kind: "gate", members: [], reason: "x" }] }, "plan-additions-unreadable");
      await refuse({ add: [{ kind: "gate", members: ["20"], reason: "x", after: [] }] }, "plan-additions-unreadable");
      await refuse({ remove: ["gate"] }, "plan-additions-unreadable");
      await refuse("not json", "plan-additions-unreadable");
      assert.equal(await refusal(fx.assess("20-21", { add: path.join(fx.root, "no-such-file.json") })), "plan-additions-unreadable");
    }, { graph: stubGraph({ "src/a.mjs": {}, "src/b.mjs": {} }) }),
  },

  // ---- the range plan's vocabulary and its judgement ----------------------------------------
  {
    name: `${T01} the node vocabulary is the contract's, and validatePlan judges a range plan's nodes`,
    run: () => {
      assert.deepEqual([...RANGE_NODE_KINDS], ["item", "decision", "join", "gate"]);
      assert.deepEqual([...RANGE_NODE_SOURCES], ["assessment", "operator", "model"]);
      const node = (id, extra = {}) => ({ id, kind: "item", ref: id, after: [], source: "assessment", reason: null, ...extra });
      const plan = (nodes) => ({ schema: 1, item: "1-2", type: "range", assessed: { at: NOW, stage: "intake" }, members: ["1", "2"], nodes });
      const codes = (nodes) => validatePlan(plan(nodes)).map((finding) => finding.code);
      assert.deepEqual(codes([node("1"), node("2", { after: ["1"], reason: "2 depends on 1" })]), []);
      assert.deepEqual(codes([node("1"), node("2", { kind: "fork" })]), ["plan-node-kind-unknown"]);
      assert.deepEqual(codes([node("1"), node("1")]), ["plan-node-duplicate"]);
      assert.deepEqual(codes([node("1", { after: ["9"], reason: "x" })]), ["plan-node-after-unknown"]);
      assert.deepEqual(codes([node("1", { after: ["2"], reason: "x" }), node("2", { after: ["1"], reason: "y" })]), ["plan-node-cycle"]);
      assert.deepEqual(codes([node("1"), node("2", { after: ["1"] })]), ["plan-node-unexplained"]);
      assert.deepEqual(codes([node("1"), node("2", { source: "someone" })]), ["plan-malformed"]);
      assert.deepEqual(validatePlan({ schema: 1, item: "1-2", type: "range", nodes: [] }).map((finding) => finding.code), ["plan-malformed"]);
      assert.deepEqual(codes([node("1"), { id: "join", kind: "join", after: ["1"], source: "assessment", reason: null }]), [], "a join needs no reason");
      for (const code of ["plan-node-kind-unknown", "plan-node-duplicate", "plan-node-after-unknown", "plan-node-cycle", "plan-node-unexplained"]) {
        assert.ok(PLAN_FINDING_CODES.includes(code), `${code} is declared`);
      }
      assert.ok(PLAN_FINDING_CODES.every((code) => code.startsWith("plan-")));
      // The canonical text of a range plan is its own; an item plan's is untouched.
      assert.ok(serializePlan(plan([node("1")])).startsWith('{\n  "schema": 1,\n  "item": "1-2",\n  "type": "range",\n  "assessed": {'));
    },
  },
  {
    name: `${T01} the builder is pure: members, depends and a coupling answer in, nodes out, and a depends cycle is the plan's finding to name`,
    run: async () => {
      const member = (ref, extra = {}) => ({ ref, number: ref, type: "milestone", depends: [], files: [], ...extra });
      const cycle = buildRangeNodes({ members: [member("1", { depends: ["2"] }), member("2", { depends: ["1"] })] });
      assert.deepEqual(cycle.map((node) => node.after), [["2"], ["1"]]);
      assert.deepEqual(validatePlan({ schema: 1, item: "1-2", type: "range", assessed: { at: NOW, stage: "intake" }, members: ["1", "2"], nodes: cycle }).map((finding) => finding.code), ["plan-node-cycle"]);
      // Zero-padded numbers match a bare depends entry by value.
      const padded = buildRangeNodes({ members: [member("07", { number: "07" }), member("08", { number: "08", depends: ["7"] })] });
      assert.deepEqual(padded[1].after, ["07"]);
      assert.equal(padded[1].reason, "08 depends on 07");
    },
  },
  {
    name: `${T01} the CLI face: --json answers the range plan and the members, the human render lists one node per line, --joint-gate is a flag`,
    run: () => withRange([
      { number: 228, slug: "first" },
      { number: 229, slug: "second", depends: [228] },
    ], async (fx) => {
      const json = fx.cli("work", "assess", "228-229", "--dry-run", "--joint-gate", "--json");
      assert.equal(json.status, 0, json.stderr);
      const answer = JSON.parse(json.stdout);
      assert.equal(answer.type, "range");
      assert.equal(answer.dryRun, true);
      assert.equal(answer.written, false);
      assert.equal(answer.path, "wiki/work/execution/228-229/plan.json");
      assert.deepEqual(answer.members.map((member) => member.ref), ["228", "229"]);
      assert.deepEqual(answer.plan.nodes.map((node) => node.id), ["228", "229", "gate"]);

      const human = fx.cli("work", "assess", "228-229");
      assert.equal(human.status, 0, human.stderr);
      const lines = human.stdout.trimEnd().split("\n");
      assert.match(lines[0], /^228-229 \(range\)/u);
      assert.ok(lines.some((line) => /^ {2}229 \(item\) after 228 — 229 depends on 228$/u.test(line)), human.stdout);
      assert.ok(/Wrote wiki\/work\/execution\/228-229\/plan\.json/u.test(lines.at(-1)), human.stdout);
      assert.equal(await exists(rangeFile(fx, "228-229")), true);
    }),
  },
];
