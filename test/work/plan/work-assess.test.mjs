import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
// Traceability wiring for milestone 229 / story 00 — wiki/work/229_milestone_work-execute-front-door/
// stories/00_story_the-plan-is-a-checked-record/tasks/:
//   00_the-assessment-writes-the-default-plan.feature  (R1, E1-E4)
//   01_signals-add-steps-with-their-reasons.feature    (R2, E5-E8)
//   02_controls-check-validates-every-plan.feature     (R3, E9-E14)
//
// `aof work assess` writes an item's plan from its type and the signal table, calling no model
// (229/ADR-001, ADR-002), and `aof work controls check` judges every written plan (ADR-008). The
// suite drives both verbs in process over a scratch stream, and spawns the CLI only where the
// scenario is about the process: an exit code, or the usage aof prints.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { loadBundle, renderBundleOutputs } from "../../../packages/core/src/work/bundle.mjs";

const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const assess = _aofApplication.getCommand("work:assess");
const check = _aofApplication.getCommand("work:controls-check");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const CLI = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const NOW = "2026-12-12T00:00:00.000Z";

const MILESTONE = "11_milestone_m11";
const STORY = `${MILESTONE}/stories/00_story_s00`;

function frontmatter(fields) {
  return `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n`;
}

const record = (type, number, slug, extra = {}) => frontmatter({
  type, number, slug, title: `"${type} ${slug}"`, status: "not-started", created: "2026-12-01", updated: "2026-12-01", schema: 1, ...extra,
});

const feature = (title, scenarios) => [
  "@cli @executable",
  `Feature: ${title}`,
  "",
  ...scenarios.flatMap(([tags, name]) => [...(tags ? [`  ${tags}`] : []), `  Scenario: ${name}`, "    When it runs", "    Then it is fine", ""]),
].join("\n");

// withStream(body, { codeReview, security, tasks, architecture }) — a scratch repository whose stream holds a
// chore, a milestone with two stories, a spike, a uat session and one backlog chore.
async function withStream(body, { codeReview = false, security = false, tasks = {}, architecture = null } = {}) {
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-assess-")));
  const root = path.join(tmp, "repo");
  const workDir = path.join(root, "wiki", "work");
  const env = { AOF_GLOBAL_HOME: path.join(tmp, "home") };
  try {
    const write = async (relative, text) => {
      await mkdir(path.dirname(path.join(workDir, relative)), { recursive: true });
      await writeFile(path.join(workDir, relative), text, "utf8");
    };
    await write("10_chore_tidy/CHORE.md", record("chore", 10, "tidy"));
    await write(`${MILESTONE}/SPEC.md`, record("milestone", 11, "m11"));
    await write(`${STORY}/STORY.md`, record("story", "00", "s00", { parent: 11 }));
    await write(`${MILESTONE}/stories/01_story_s01/STORY.md`, record("story", "01", "s01", { parent: 11 }));
    await write("12_spike_probe/SPIKE.md", record("spike", 12, "probe"));
    await write("13_uat_accept/SESSION.md", record("uat", 13, "accept"));
    await write("backlog/chore_tidy-up/CHORE.md", record("chore", "", "tidy-up"));
    if (security) await write(`${MILESTONE}/SECURITY.md`, "# Threat model\n");
    if (architecture != null) await write(`${MILESTONE}/ARCHITECTURE.md`, architecture);
    for (const [name, text] of Object.entries(tasks)) await write(`${STORY}/tasks/${name}`, text);

    await mkdir(path.join(root, ".aof"), { recursive: true });
    const config = { name: "assess-fixture", work: { dir: "./wiki/work", intake: "backlog", ...(codeReview ? { agents: { codeReview: {} } } : {}) } };
    await writeFile(path.join(root, ".aof", "aof.config.json"), `${JSON.stringify(config, null, 2)}\n`, "utf8");
    const workspace = await loadWorkspace(root, undefined, { env });
    const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } };
    // `cli(...args)`, or `cli({ ENV: value }, ...args)` to lay extra variables over the fixture's.
    const cli = (...args) => {
      const extra = typeof args[0] === "object" ? args.shift() : {};
      return spawnCliSync(process.execPath, [CLI, ...args], { cwd: root, encoding: "utf8", windowsHide: true, env: { ...process.env, ...env, NODE_NO_WARNINGS: "1", ...extra } });
    };
    return await body({ root, workDir, ctx, cli });
  } finally {
    await rm(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}

const run = (fx, ref, extra = {}) => assess.run({ ref, now: NOW, ...extra }, fx.ctx);
const dry = (fx, ref) => run(fx, ref, { dryRun: true });
const stepsOf = (result) => result.plan.steps.map((step) => step.step);
const stepNamed = (result, name) => result.plan.steps.find((step) => step.step === name);
const planFile = (fx, folder) => path.join(fx.workDir, folder, "execution", "plan.json");
const exists = (file) => stat(file).then(() => true, () => false);

async function refusal(promise) {
  try {
    await promise;
  } catch (error) {
    return error.code;
  }
  assert.fail("expected a refusal");
}

// A hand-edited plan, written straight to disk the way a person would, never through the store.
async function plantPlan(fx, folder, plan) {
  await mkdir(path.dirname(planFile(fx, folder)), { recursive: true });
  await writeFile(planFile(fx, folder), typeof plan === "string" ? plan : `${JSON.stringify(plan, null, 2)}\n`, "utf8");
}
const step = (name, extra = {}) => ({ step: name, required: true, source: "default", reason: null, budget: { attempts: 3 }, ...extra });
const handPlan = (steps) => ({ schema: 1, item: "11/00", type: "story", assessed: { at: NOW, stage: "intake" }, range: null, steps });
const checked = async (fx) => check.cli.json(await check.run({}, fx.ctx));
const planErrors = (json, code) => json.plans.findings.filter((finding) => finding.code === code);

// The 229/01 background: a story assessed by `aof work assess`, carrying the pending marker.
async function judged(fx, ref = "11/00") {
  await run(fx, ref);
  const folder = ref === "11" ? MILESTONE : STORY;
  const text = await readFile(planFile(fx, folder), "utf8");
  return { text, before: JSON.parse(text) };
}
async function additionsFile(fx, additions) {
  const file = path.join(fx.root, "..", `additions-${Math.random().toString(16).slice(2)}.json`);
  await writeFile(file, typeof additions === "string" ? additions : JSON.stringify(additions), "utf8");
  return file;
}
async function added(fx, additions, ref = "11/00") {
  const result = await assess.run({ ref, add: await additionsFile(fx, additions), now: NOW }, fx.ctx);
  return result.plan;
}
const ADRS = "# 11 · architecture\n\n## ADR-001: the first\n\nIt decides the first.\n\n## ADR-002: the second\n\nIt decides the second.\n\n## ADR-003: the third\n\nIt decides the third.\n";

const A00 = "229/01 task00";
const A03 = "229/01 task03";
const T00 = "229/00 task00";
const T01 = "229/00 task01";
const T02 = "229/00 task02";

export const workAssessTests = [
  {
    name: "236/03 E4 · interrupted escalation retains the owner, approval, edits and register exactly once",
    run: () => withStream(async fx => {
      const dir = path.join(fx.workDir, MILESTONE);
      const file = name => path.join(dir, name);
      const get = name => readFile(file(name), "utf8");
      const initial = record("milestone", 11, "m11", { delivery: "spec", depends: "[10]", status: "in-progress" }) + "\n## Acceptance\n- [page] agent | Export the page\n";
      const d1 = "# Decisions\n\n## D1 · Output?\n\n- **Settles:** export\n- **Decision:** CSV\n- **Why:** portable\n- **Evidence:** SPEC.md\n- **Taken:** operator\n";
      await writeFile(file("SPEC.md"), initial);
      await writeFile(file("DECISIONS.md"), d1);
      await writeFile(file("STATE.md"), "# State\nEdits ready\n");
      await writeFile(file("FEEDBACK.ndjson"), "operator feedback\n");
      const first = await run(fx, "11");
      const add = path.join(fx.root, "add.json");
      await writeFile(add, JSON.stringify({ add: [{ step: "approve", reason: "Owner consent" }] }));
      await run(fx, "11", { add });
      const before = await get("execution/plan.json");
      fx.ctx.workspace.config.work.deliveryRequirement = "scenarios";
      const preview = await dry(fx, "11");
      assert.equal(preview.plan.assessed.delivery, "acceptance-criteria");
      assert.match(preview.plan.assessed.deliveryReason, /Scenario/);
      assert.notEqual(preview.plan.assessed.revision, first.plan.assessed.revision);
      assert.equal(await get("SPEC.md"), initial);
      assert.equal(await get("DECISIONS.md"), d1);
      await run(fx, "11");
      // Interruption after checkpoint and method writes, before plan replacement.
      await writeFile(file("execution/plan.json"), before);
      const resumed = await run(fx, "11");
      assert.deepEqual(stepsOf(resumed), ["refine", "build", "approve", "verify"]);
      assert.equal(stepNamed(resumed, "approve").reason, "Owner consent");
      assert.equal((await run(fx, "11")).written, false);
      assert.equal((await get("STATE.md")).match(/Delivery checkpoint/g).length, 1);
      assert.match(await get("STATE.md"), /Edits ready/);
      assert.equal((await get("DECISIONS.md")).slice(0, d1.length), d1);
      assert.equal((await get("DECISIONS.md")).match(/Delivery checkpoint/g).length, 1);
      assert.match(await get("SPEC.md"), /depends: \[10\]/);
      assert.equal(await get("FEEDBACK.ndjson"), "operator feedback\n");
      const status = await _aofApplication.invoke("work:status", { ref: "11" }, fx.ctx);
      assert.equal(status.delivery, "acceptance-criteria");
      assert.match(status.deliveryReason, /Scenario/);
      await assert.rejects(_aofApplication.invoke("work:status", { ref: "11", status: "done" }, fx.ctx), {
        code: "plan-step-missing", message: /Refine and accept the stories/,
      });
    }),
  },
  {
    name: "236/03 E5 · review alone keeps spec, while evidence and decision edits invalidate the revision",
    run: () => withStream(async fx => {
      const dir = path.join(fx.workDir, MILESTONE);
      const file = path.join(dir, "SPEC.md");
      await writeFile(file, record("milestone", 11, "m11", { delivery: "spec" }) + "Mention security review.\n\n## Acceptance\n- [page] agent | Export the page\n");
      const first = await run(fx, "11");
      assert.deepEqual(stepsOf(first), ["build", "code-review", "security-review", "verify"]);
      assert.equal((await dry(fx, "11")).current, true);
      await writeFile(path.join(dir, "DECISIONS.md"), "# Decisions\n## D1 · Retention?\n- **Assumption:** 10 days\n");
      assert.equal((await dry(fx, "11")).current, false);
    }, { security: true, codeReview: true }),
  },
  {
    name: "236/03 E6 · active downgrade refuses reassessment and direct acceptance, retaining approval",
    run: () => withStream(async fx => {
      const file = path.join(fx.workDir, MILESTONE, "SPEC.md");
      const text = record("milestone", 11, "m11", { delivery: "acceptance-criteria", status: "in-progress" });
      await writeFile(file, text);
      await run(fx, "11");
      const add = path.join(fx.root, "approval.json");
      await writeFile(add, JSON.stringify({ add: [{ step: "approve", reason: "Owner consent" }] }));
      await run(fx, "11", { add });
      const before = await readFile(planFile(fx, MILESTONE), "utf8");
      await writeFile(file, text.replace("acceptance-criteria", "spec"));
      assert.equal(await refusal(run(fx, "11")), "delivery-conflict");
      assert.equal(await refusal(_aofApplication.invoke("work:status", { ref: "11", status: "done" }, fx.ctx)), "delivery-conflict");
      assert.equal(await readFile(planFile(fx, MILESTONE), "utf8"), before);
    }),
  },
  ...["scenarios", "security-document", "compliance-document", "clarification", undefined].map(requirement => ({
    name: "236/03 · policy controls pre-start reselection and preserves specialist records · " + requirement,
    run: () => withStream(async fx => {
      const dir = path.join(fx.workDir, MILESTONE);
      const file = path.join(dir, "SPEC.md");
      const fields = { delivery: "acceptance-criteria", ...(requirement ? { deliveryRequirement: requirement } : {}) };
      await writeFile(file, record("milestone", 11, "m11", fields) + "\n## Acceptance\n- [page] agent | Export the page\n");
      await writeFile(path.join(dir, "COMPLIANCE.md"), "Owner remains assigned.");
      if (requirement === "clarification") {
        assert.equal(await refusal(run(fx, "11", { delivery: "spec" })), "delivery-clarification");
        return;
      }
      await run(fx, "11");
      const result = await run(fx, "11", { delivery: "spec" });
      assert.equal(result.plan.assessed.delivery, requirement ? "acceptance-criteria" : "spec");
      assert.equal(stepsOf(result).includes("refine"), Boolean(requirement));
      assert.equal(await readFile(path.join(dir, "COMPLIANCE.md"), "utf8"), "Owner remains assigned.");
      await writeFile(file, record("milestone", 11, "m11", { delivery: "acceptance-criteria", status: "done" }));
      assert.equal(await refusal(run(fx, "11", { delivery: "spec" })), "delivery-conflict");
    }),
  })),
  {
    name: "236/00 the CLI resolves exactly one method and refuses repeated flags",
    run: () => withStream(({ cli }) => {
      const resolve = (...args) => cli("work", "insert-milestone", "example", "--resolve-delivery", ...args, "--json");
      const result = resolve("--delivery", "acd");
      assert.equal(result.status, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).delivery, "acceptance-criteria");
      const repeated = resolve("--delivery", "spec", "--delivery=acd");
      assert.notEqual(repeated.status, 0);
      assert.match(repeated.stderr + repeated.stdout, /only once/);
    }),
  },
  {
    name: "236/00 invalid delivery stops start before any plan or session is written",
    run: () => withStream(async ({ workDir, cli }) => {
      const dir = path.join(workDir, MILESTONE);
      const spec = path.join(dir, "SPEC.md");
      const original = record("milestone", 11, "m11", { delivery: "fast" });
      await writeFile(spec, original);
      const result = cli("work", "start", "11", "--dry-run", "--json");
      assert.notEqual(result.status, 0);
      assert.match(result.stderr + result.stdout, /invalid.delivery/i);
      assert.equal(await readFile(spec, "utf8"), original);
      await assert.rejects(readFile(path.join(dir, "execution", "plan.json")), { code: "ENOENT" });
    }),
  },
  {
    name: "230/03 task00 E1 E2 · assessment follows the owner's first decisions and shares a single budget",
    run: () => withStream(async fx => {
      fx.ctx.workspace.config.work.agents = { decisionReview: {} };
      const count = result => stepsOf(result).filter(name => name === "decision-review").length;
      for (const ref of ["10", "11", "12"]) assert.equal(count(await dry(fx, ref)), 0);
      await writeFile(path.join(fx.workDir, MILESTONE, "ARCHITECTURE.md"), ADRS);
      const assessed = await run(fx, "11");
      assert.deepEqual(stepsOf(assessed), ["refine", "decision-review", "build", "verify"]);
      const review = stepNamed(assessed, "decision-review");
      assert.equal(review.budget.attempts, 3);
      assert.equal(review.source, "signal");
      assert.match(review.reason, /decisionReview/);
      assert.equal(count(await run(fx, "11")), 1);
      for (const ref of ["11/00", "11/01"]) assert.equal(count(await run(fx, ref)), 0);
    }),
  },
  {
    name: "230/03 task00 · standalone decisions added after intake count, operational entries do not",
    run: () => withStream(async fx => {
      fx.ctx.workspace.config.work.agents = { decisionReview: {} };
      const dir = path.join(fx.workDir, "14_story_standalone");
      await mkdir(dir);
      await writeFile(path.join(dir, "STORY.md"), record("story", 14, "standalone"));
      const decision = stage => "## D1 · Which client?\n\n- **Settles:** 14 Q1\n- **Decision:** External.\n- **Evidence:** STORY.md\n- **Why:** Shared service.\n- **Taken:** run example\n- **Stage:** " + stage + "\n";
      await writeFile(path.join(dir, "DECISIONS.md"), decision("verify"));
      assert.equal(stepNamed(await run(fx, "14"), "decision-review"), undefined);
      await writeFile(path.join(dir, "DECISIONS.md"), decision("refine"));
      assert.equal(stepNamed(await run(fx, "14"), "decision-review").required, true);
    }),
  },
  {
    name: "230/03 task00 E3 · controls check review order, justification, uniqueness and positive attempt budgets",
    run: () => withStream(async fx => {
      const refine = step("refine"), review = step("decision-review", { budget: { attempts: 1 } });
      for (const [steps, expected] of [
        [[refine, review], null],
        [[review, refine], "plan-step-out-of-order"],
        [[refine, step("build"), review, step("verify")], "plan-step-out-of-order"],
        [[refine, review, review], "plan-step-duplicate"],
        [[refine, { ...review, source: "signal" }], "plan-step-unexplained"],
        ...[undefined, 0, -1].map(attempts => [[refine, { ...review, budget: { attempts } }], "plan-step-unbudgeted"]),
      ]) {
        await plantPlan(fx, STORY, handPlan(steps));
        const errors = (await checked(fx)).plans.findings;
        if (!expected) assert.deepEqual(errors, []);
        else assert.ok(errors.some(e => e.code === expected && e.step === "decision-review" || e.code === expected && expected === "plan-step-out-of-order"), JSON.stringify(errors));
      }
    }),
  },
  // ---- task 00 · the assessment writes the default plan ------------------------------------
  {
    name: `${T00} E1 — a plain chore resolves without a model and a dry run writes nothing`,
    run: () => withStream(async (fx) => {
      const result = await dry(fx, "10");
      assert.deepEqual(stepsOf(result), ["build", "verify"]);
      assert.equal(result.judgement, "not-needed");
      assert.equal(await exists(planFile(fx, "10_chore_tidy")), false, "no execution/plan.json under the chore");
      // No model session, proved on the process: the CLI's own dry run, with every runtime a session
      // could start replaced on PATH by a stub that records being called.
      const stubs = path.join(fx.root, "stubs");
      const called = path.join(fx.root, "called");
      await mkdir(stubs, { recursive: true });
      for (const runtime of ["claude", "codex", "opencode"]) {
        await writeFile(path.join(stubs, runtime), `#!/bin/sh\necho ${runtime} >> "${called}"\n`, { mode: 0o755 });
      }
      const spawned = fx.cli({ PATH: `${stubs}${path.delimiter}${process.env.PATH}` }, "work", "assess", "10", "--dry-run", "--json");
      assert.equal(spawned.status, 0, spawned.stderr || spawned.stdout);
      assert.equal(JSON.parse(spawned.stdout).judgement, "not-needed");
      assert.equal(await exists(called), false, "no runtime was started");
      assert.equal(await exists(planFile(fx, "10_chore_tidy")), false, "the CLI's --dry-run wrote nothing");
    }),
  },
  {
    name: `${T00} E2 — a milestone's default plan needs judgement`,
    run: () => withStream(async (fx) => {
      const result = await dry(fx, "11");
      assert.deepEqual(stepsOf(result), ["refine", "build", "verify"]);
      assert.equal(result.judgement, "needed");
    }),
  },
  {
    name: `${T00} E4 — without --dry-run the plan is written in the canonical form`,
    run: () => withStream(async (fx) => {
      await run(fx, "11/00");
      const plan = JSON.parse(await readFile(planFile(fx, STORY), "utf8"));
      assert.deepEqual(Object.keys(plan), ["schema", "item", "type", "assessed", "range", "steps"]);
      assert.equal(plan.schema, 1);
      assert.equal(plan.item, "11/00");
      assert.equal(plan.type, "story");
      assert.equal(plan.assessed.stage, "intake");
      for (const each of plan.steps) {
        assert.equal(each.source, "default", each.step);
        assert.equal(each.required, true, each.step);
        assert.equal(each.budget.attempts, 3, each.step);
      }
    }),
  },
  ...[
    ["story", "11/00", ["refine", "build", "verify"], "needed"],
    ["spike", "12", ["build", "verify"], "not-needed"],
    ["uat (E3)", "13", ["verify"], "not-needed"],
  ].map(([type, ref, steps, judgement]) => ({
    name: `${T00} outline — each type's default plan: ${type}`,
    run: () => withStream(async (fx) => {
      const result = await dry(fx, ref);
      assert.deepEqual(stepsOf(result), steps);
      assert.equal(result.judgement, judgement);
    }),
  })),
  ...[
    ["999", "item-not-found"],
    ["backlog/chore_tidy-up", "phase-backlog-ref"],
  ].map(([ref, code]) => ({
    name: `${T00} outline — a ref the assessment cannot plan is refused and writes nothing: ${ref}`,
    run: () => withStream(async (fx) => {
      assert.equal(await refusal(run(fx, ref)), code);
      const spawned = fx.cli("work", "assess", ref, "--json");
      assert.equal(spawned.status, 1, spawned.stderr || spawned.stdout);
      assert.match(`${spawned.stdout}${spawned.stderr}`, new RegExp(code));
      assert.equal(await exists(path.join(fx.workDir, "backlog", "chore_tidy-up", "execution")), false);
    }),
  })),
  {
    name: `${T00} — an unchanged item reassesses to a byte-identical plan`,
    run: () => withStream(async (fx) => {
      await run(fx, "11/00");
      const before = await readFile(planFile(fx, STORY), "utf8");
      const again = await assess.run({ ref: "11/00", now: "2026-12-13T09:00:00.000Z" }, fx.ctx);
      assert.equal(again.written, false);
      assert.equal(await readFile(planFile(fx, STORY), "utf8"), before);
    }),
  },
  {
    name: `${T00} — the assessment is listed in aof work's help`,
    run: () => withStream(async (fx) => {
      const spawned = fx.cli("work", "no-such-verb");
      assert.ok(`${spawned.stdout}${spawned.stderr}`.includes("aof work assess <ref|range> [--dry-run] [--json]"), spawned.stderr);
    }),
  },

  // ---- task 01 · signals add steps with their reasons --------------------------------------
  {
    name: `${T01} E5 — configured code review is a plan step`,
    run: () => withStream(async (fx) => {
      const result = await dry(fx, "11/00");
      assert.deepEqual(stepsOf(result), ["refine", "build", "code-review", "verify"]);
      assert.equal(stepNamed(result, "code-review").source, "signal");
      assert.equal(stepNamed(result, "code-review").reason, "work.agents.codeReview is set");
    }, { codeReview: true }),
  },
  {
    name: `${T01} E6 — a milestone's SECURITY.md adds a security review to its stories`,
    run: () => withStream(async (fx) => {
      const result = await dry(fx, "11/00");
      const steps = stepsOf(result);
      assert.ok(steps.indexOf("build") < steps.indexOf("security-review") && steps.indexOf("security-review") < steps.indexOf("verify"), steps.join(", "));
      assert.match(stepNamed(result, "security-review").reason, /SECURITY\.md/u);
    }, { security: true }),
  },
  {
    name: `${T01} E7 — tagged scenarios add one step per tag, whatever the count`,
    run: () => withStream(async (fx) => {
      const result = await dry(fx, "11/00");
      assert.equal(stepsOf(result).filter((name) => name === "security-review").length, 1);
      assert.equal(stepsOf(result).filter((name) => name === "benchmark").length, 1);
      assert.match(stepNamed(result, "security-review").reason, /tasks\/00_guarded\.feature › tokens are checked/u);
      assert.match(stepNamed(result, "benchmark").reason, /tasks\/01_fast\.feature › it answers quickly/u);
    }, {
      tasks: {
        "00_guarded.feature": feature("Guarded", [["@security", "tokens are checked"], ["@security", "secrets are redacted"]]),
        "01_fast.feature": feature("Fast", [[null, "plain"], ["@benchmark", "it answers quickly"]]),
      },
    }),
  },
  ...[
    ["the milestone holds SECURITY.md", "11", "security-review", { security: true }],
    ["a task scenario is tagged @security", "11/00", "security-review", { tasks: { "00_a.feature": feature("A", [["@security", "guarded"]]) } }],
    ["a task scenario is tagged @benchmark", "11/00", "benchmark", { tasks: { "00_a.feature": feature("A", [["@benchmark", "timed"]]) } }],
    ["work.agents.codeReview is set", "11", "code-review", { codeReview: true }],
  ].map(([signal, ref, name, options]) => ({
    name: `${T01} outline — each signal and the step it adds: ${signal}`,
    run: () => withStream(async (fx) => {
      assert.equal(stepNamed(await dry(fx, ref), name)?.source, "signal");
    }, options),
  })),
  {
    name: `${T01} — code review is a story-level step, so configuring it adds nothing to a chore`,
    run: () => withStream(async (fx) => {
      assert.deepEqual(stepsOf(await dry(fx, "10")), ["build", "verify"]);
    }, { codeReview: true }),
  },
  {
    name: `${T01} E8 — a signal already in the plan is not added twice`,
    run: () => withStream(async (fx) => {
      await run(fx, "11/00");
      const before = await readFile(planFile(fx, STORY), "utf8");
      assert.equal(JSON.parse(before).steps.filter((each) => each.step === "security-review").length, 1);
      await assess.run({ ref: "11/00", now: "2026-12-13T09:00:00.000Z" }, fx.ctx);
      assert.equal(await readFile(planFile(fx, STORY), "utf8"), before);
    }, { security: true }),
  },
  {
    name: `${T01} — steps always appear in the canonical order`,
    run: () => withStream(async (fx) => {
      assert.deepEqual(stepsOf(await dry(fx, "11/00")), ["refine", "build", "code-review", "security-review", "benchmark", "verify"]);
    }, { codeReview: true, security: true, tasks: { "00_a.feature": feature("A", [["@benchmark", "timed"]]) } }),
  },

  // ---- 229/01 task 00 · the judgement half only adds ---------------------------------------
  {
    name: `${A00} E1 — an addition is stored with its reason and clears the pending marker`,
    run: () => withStream(async (fx) => {
      const { before } = await judged(fx);
      assert.equal(before.assessed.judgement, "pending", "the background: the plan carries the pending marker");
      const plan = await added(fx, { add: [{ step: "security-review", reason: "ADR-002 changes how the session token is signed" }] });
      assert.deepEqual(plan.steps.map((each) => each.step), ["refine", "build", "code-review", "security-review", "verify"]);
      const security = plan.steps.find((each) => each.step === "security-review");
      assert.deepEqual([security.source, security.reason], ["model", "ADR-002 changes how the session token is signed"]);
      assert.notEqual(plan.assessed.judgement, "pending", "the pending marker is cleared");
    }, { codeReview: true }),
  },
  ...[
    ["E2 · adds benchmark with an empty reason", { add: [{ step: "benchmark", reason: "" }] }, "plan-step-unexplained"],
    ["E3 · sets required false on code-review", { change: [{ step: "code-review", required: false }] }, "plan-weakened"],
    ["E4 · adds the step deploy", { add: [{ step: "deploy", reason: "ship it" }] }, "plan-step-unknown"],
    ["E5 · marks build irreversible, with no approve before it", { change: [{ step: "build", irreversible: true }] }, "plan-irreversible-unapproved"],
    ["changes the reason recorded on code-review", { change: [{ step: "code-review", reason: "the model prefers this" }] }, "plan-weakened"],
    ["is not a JSON object", "[1, 2, 3]", "plan-additions-unreadable"],
  ].map(([addition, file, code]) => ({
    name: `${A00} outline — an addition that is not a pure, explained widening is refused and the plan is unchanged: ${addition}`,
    run: () => withStream(async (fx) => {
      const { text } = await judged(fx);
      const additions = await additionsFile(fx, file);
      assert.equal(await refusal(assess.run({ ref: "11/00", add: additions, now: NOW }, fx.ctx)), code);
      assert.equal(await readFile(planFile(fx, STORY), "utf8"), text, "execution/plan.json is byte-identical");
      const spawned = fx.cli("work", "assess", "11/00", "--add", additions, "--json");
      assert.equal(spawned.status, 1, spawned.stdout);
      assert.match(`${spawned.stdout}${spawned.stderr}`, new RegExp(code));
    }, { codeReview: true }),
  })),
  {
    name: `${A00} — an approve placed before the irreversible step is accepted with both entries`,
    run: () => withStream(async (fx) => {
      await judged(fx);
      const plan = await added(fx, {
        add: [{ step: "approve", before: "build", reason: "ADR-003 drops the legacy table" }],
        change: [{ step: "build", irreversible: true }],
      });
      assert.deepEqual(plan.steps.map((each) => each.step), ["refine", "approve", "build", "code-review", "verify"]);
      assert.equal(plan.steps.find((each) => each.step === "build").irreversible, true);
    }, { codeReview: true }),
  },
  {
    name: `${A00} — a per-step model override is stored on the step`,
    run: () => withStream(async (fx) => {
      await judged(fx);
      const plan = await added(fx, { add: [{ step: "security-review", reason: "auth change", model: "opus" }] });
      assert.equal(plan.steps.find((each) => each.step === "security-review").model, "opus");
    }, { codeReview: true }),
  },
  {
    name: `${A00} — an approve named by its default place is the approve the plan already holds (one identity rule)`,
    run: () => withStream(async (fx) => {
      await judged(fx);
      await added(fx, { add: [{ step: "approve", reason: "the operator signs off the release" }] });
      const plan = await added(fx, { add: [{ step: "approve", before: "verify", reason: "a second wording of the same gate" }] });
      assert.equal(plan.steps.filter((each) => each.step === "approve").length, 1, "the same approve, not a duplicate and not a weakening");
    }, { codeReview: true }),
  },
  {
    name: `${A00} — an addition of a step already in the plan keeps the existing entry`,
    run: () => withStream(async (fx) => {
      await judged(fx);
      const plan = await added(fx, { add: [{ step: "code-review", reason: "the model wants it" }] });
      const review = plan.steps.find((each) => each.step === "code-review");
      assert.deepEqual([review.source, review.reason], ["signal", "work.agents.codeReview is set"]);
    }, { codeReview: true }),
  },

  // ---- 229/01 task 03 · refine re-assesses at its close ------------------------------------
  {
    name: `${A03} E12 — a SECURITY.md that refine wrote adds a security review`,
    run: () => withStream(async (fx) => {
      await run(fx, "11/00");
      await writeFile(path.join(fx.workDir, MILESTONE, "SECURITY.md"), "# Threat model\n", "utf8");
      await run(fx, "11/00");
      const plan = JSON.parse(await readFile(planFile(fx, STORY), "utf8"));
      assert.deepEqual(plan.steps.map((each) => each.step), ["refine", "build", "security-review", "verify"]);
      assert.equal(plan.assessed.stage, "refined");
    }),
  },
  {
    name: `${A03} E13 — a step the model added survives a re-assessment no signal backs`,
    run: () => withStream(async (fx) => {
      await judged(fx);
      await added(fx, { add: [{ step: "benchmark", reason: "ADR-001 promises the walk stays under a second" }] });
      await run(fx, "11/00");
      const benchmark = JSON.parse(await readFile(planFile(fx, STORY), "utf8")).steps.find((each) => each.step === "benchmark");
      assert.deepEqual([benchmark?.source, benchmark?.reason], ["model", "ADR-001 promises the walk stays under a second"]);
    }),
  },
  ...[
    ["E14 · nothing in ARCHITECTURE.md changed", (text) => text, false, "not-needed"],
    ["E15 · ADR-004 was added", (text) => `${text}\n## ADR-004: a fourth decision\n\nIt decides.\n`, false, "needed"],
    ["SECURITY.md was written", (text) => text, true, "needed"],
    ["ADR-002's text was amended, with no new id", (text) => text.replace("It decides the second.", "It decides the second, amended."), false, "not-needed"],
  ].map(([change, edit, security, judgement]) => ({
    name: `${A03} outline — re-assessment asks for judgement only when refine produced new decisions: ${change}`,
    run: () => withStream(async (fx) => {
      await run(fx, "11");
      await added(fx, { add: [] }, "11");
      const architecture = path.join(fx.workDir, MILESTONE, "ARCHITECTURE.md");
      await writeFile(architecture, edit(await readFile(architecture, "utf8")), "utf8");
      if (security) await writeFile(path.join(fx.workDir, MILESTONE, "SECURITY.md"), "# Threat model\n", "utf8");
      assert.equal((await dry(fx, "11")).judgement, judgement);
    }, { architecture: ADRS }),
  })),
  ...[["claude", 1], ["claude", 2], ["codex", 1], ["codex", 2]].map(([runtime, version]) => ({
    name: `${A03} outline — refine's prompt re-assesses before it hands back: ${runtime} under prompt version ${version}`,
    run: () => {
      const file = runtime === "claude" ? ".claude/commands/aof/refine.md" : ".agents/skills/aof-refine/procedure.md";
      const outputs = renderBundleOutputs(loadBundle({ config: { version } }), { runtimes: [runtime] });
      const text = outputs.find((output) => String(output.path).replaceAll("\\", "/") === file)?.content.replace(/\s+/gu, " ");
      assert.ok(text, `${runtime} renders ${file}`);
      const contracts = text.indexOf("Once the contracts are written");
      const assessed = text.indexOf("run `aof work assess <ref> --json`", contracts);
      const completed = text.indexOf("Close the run at the phase's close", assessed);
      assert.ok(contracts >= 0 && assessed > contracts && completed > assessed, "assess runs after the contracts are written and before the run is completed");
    },
  })),

  // ---- task 02 · controls check validates every plan ---------------------------------------
  {
    name: `${T02} E14 — plans the assessment wrote pass`,
    run: () => withStream(async (fx) => {
      for (const ref of ["10", "11", "11/00", "11/01", "12", "13"]) await run(fx, ref);
      const json = await checked(fx);
      assert.equal(json.plans.plans, 6, "every written plan was read");
      assert.deepEqual(json.plans.findings.filter((finding) => finding.code.startsWith("plan-")), []);
      const spawned = fx.cli("work", "controls", "check");
      assert.equal(spawned.status, 0, spawned.stderr || spawned.stdout);
    }, { codeReview: true, security: true }),
  },
  {
    name: `${T02} E9 — an unknown step is refused with the plan's path`,
    run: () => withStream(async (fx) => {
      await plantPlan(fx, STORY, handPlan([step("build"), step("deploy"), step("verify")]));
      const spawned = fx.cli("work", "controls", "check");
      assert.equal(spawned.status, 1, spawned.stdout);
      const line = spawned.stdout.split("\n").find((text) => text.includes("plan-step-unknown"));
      assert.ok(line, spawned.stdout);
      assert.match(line, /stories\/00_story_s00\/execution\/plan\.json/u);
      assert.match(line, /deploy/u);
    }),
  },
  ...[
    ["E10 · build with no verifier", [step("build")], "plan-producer-unverified", "build"],
    ["refine with no verify", [step("refine"), step("build"), step("code-review")], "plan-producer-unverified", "refine"],
    ["E11 · irreversible build with no approve", [step("build", { irreversible: true }), step("verify")], "plan-irreversible-unapproved", "build"],
    ["E12 · verify with no budget", [step("build"), (({ budget, ...rest }) => rest)(step("verify"))], "plan-step-unbudgeted", "verify"],
    ["E13 · model-sourced security-review with no reason", [step("build"), step("security-review", { source: "model" }), step("verify")], "plan-step-unexplained", "security-review"],
    ["verify listed before build", [step("refine"), step("verify"), step("build")], "plan-step-out-of-order", "verify"],
  ].map(([defect, steps, code, name]) => ({
    name: `${T02} outline — each control rule is an error naming the plan and the step: ${defect}`,
    run: () => withStream(async (fx) => {
      await plantPlan(fx, STORY, handPlan(steps));
      const json = await checked(fx);
      const found = planErrors(json, code).filter((finding) => finding.step === name);
      assert.equal(found.length, 1, JSON.stringify(json.plans.findings));
      assert.equal(found[0].severity, "error");
      assert.match(found[0].path, /stories\/00_story_s00\/execution\/plan\.json$/u);
      assert.equal(check.cli.exit(await check.run({}, fx.ctx)), 1);
    }),
  })),
  {
    name: `${T02} — an approve that names its irreversible step satisfies the rule`,
    run: () => withStream(async (fx) => {
      // ADR-001 §3: an approve sits immediately before the step its `before` names.
      await plantPlan(fx, STORY, handPlan([step("approve", { before: "build", source: "model", reason: "the build publishes" }), step("build", { irreversible: true }), step("verify")]));
      const json = await checked(fx);
      assert.deepEqual(planErrors(json, "plan-irreversible-unapproved"), []);
      assert.deepEqual(json.plans.findings, [], "a correctly placed approve earns no plan finding at all");
    }),
  },
  {
    name: `${T02} — a range plan under work.dir/execution/<first>-<last>/ is checked too (ADR-008 §1)`,
    run: () => withStream(async (fx) => {
      const rangeDir = path.join(fx.workDir, "execution", "10-13");
      await mkdir(rangeDir, { recursive: true });
      await writeFile(path.join(rangeDir, "plan.json"), JSON.stringify({ ...handPlan([step("build"), step("deploy"), step("verify")]), item: "10-13", type: "range" }), "utf8");
      const json = await checked(fx);
      const found = planErrors(json, "plan-step-unknown");
      assert.equal(found.length, 1, JSON.stringify(json.plans.findings));
      assert.match(found[0].path, /execution\/10-13\/plan\.json$/u);
    }),
  },
  {
    name: `${T02} — a plan file that is not JSON is reported, never skipped`,
    run: () => withStream(async (fx) => {
      await plantPlan(fx, STORY, "not json");
      const spawned = fx.cli("work", "controls", "check");
      assert.equal(spawned.status, 1, spawned.stdout);
      const line = spawned.stdout.split("\n").find((text) => text.includes("plan-unreadable"));
      assert.ok(line, spawned.stdout);
      assert.match(line, /stories\/00_story_s00\/execution\/plan\.json/u);
    }),
  },
  {
    name: `${T02} — the registry checks still run beside the plan checks`,
    run: () => withStream(async (fx) => {
      await plantPlan(fx, STORY, handPlan([step("build"), (({ budget, ...rest }) => rest)(step("verify"))]));
      const json = await checked(fx);
      assert.ok(json.validation && Array.isArray(json.validation.findings), "the registry validation is still there");
      assert.ok(json.groundedness && typeof json.groundedness.state === "string", "the groundedness report is still there");
      assert.equal(planErrors(json, "plan-step-unbudgeted").length, 1, "the plan's finding sits under its own key");
      assert.equal(json.validation.findings.some((finding) => String(finding.code).startsWith("plan-")), false, "and not among the registry's");
    }),
  },
];
