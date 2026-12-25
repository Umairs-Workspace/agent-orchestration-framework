import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
// Traceability wiring for milestone 229 / story 03 — wiki/work/229_milestone_work-execute-front-door/
// stories/03_story_acceptance-requires-the-plans-steps/tasks/:
//   00_refuse-an-item-missing-a-required-step.feature  (R1 E1-E5, R2 E6-E8, R3 E9)
//   01_only-the-operator-skips-a-step.feature          (R4 E10-E13)
//
// The move to `done` reads the item's plan and refuses until each step it requires has a passing record
// (229/ADR-004). Every row drives the REAL `work:status` over a hermetic stream with its own
// `AOF_GLOBAL_HOME`; the plan is written through the plan store and every run through the application's
// own run store, the records the loop writes. The contract's `229/03` is the fixture's `22/05`.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { addPlanStep, defaultPlan, planStep } from "@aof/contracts/work-plan";
import { createTestRecord } from "@aof/work/testing/record";
import { createTestCommand } from "@aof/work/commands/test";
import { runBounded } from "@aof/execution/bounded-process";
import { writePlan } from "@aof/work/plan-store";
import { appendRegressionRow, regressionRecordPath } from "@aof/work/regression-record";
import { plantAuditorRecord } from "../../support/work/auditor-record-fixture.mjs";
import { CLEAN_RATCHET } from "../../support/work/ratchet-fixture.mjs";

const git = promisify(execFile);
const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const invoke = _aofApplication.invoke;
const runs = _aofApplication.execution.runs;
const asks = _aofApplication.loop.askRequest;

const LOOP = "c0de0000-0000-4000-8000-000000000229";
const COMMIT = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const instant = (minute) => `2026-12-12T10:${String(minute).padStart(2, "0")}:00.000Z`;
const ATTEMPTS = 3;

const specDoc = (status) => [
  "---", "type: milestone", "number: 22", "slug: plan", 'title: "Plan"',
  `status: ${status}`, "created: 2026-12-01", "updated: 2026-12-01", "depends: []", "---",
  "# 22 · Plan", "",
].join("\n");
const storyDoc = (number, status) => [
  "---", "type: story", `number: ${number}`, `slug: s${number}`, "parent: 22", `title: "Story ${number}"`,
  `status: ${status}`, "created: 2026-12-01", "updated: 2026-12-01", "---",
  `# 22/${number} · Story ${number}`, "",
].join("\n");

async function withStream({ milestone = "in-progress", stories = { "05": "in-review" } } = {}, body) {
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-plan-gate-")));
  const home = path.join(tmp, "home");
  const root = path.join(tmp, "repo");
  const mDir = path.join(root, "wiki", "work", "22_milestone_plan");
  await mkdir(home, { recursive: true });
  await plantAuditorRecord(root);
  await writeFile(path.join(root, ".aof", "aof.config.json"), `${JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" } }, null, 2)}\n`, "utf8");
  await mkdir(mDir, { recursive: true });
  await writeFile(path.join(mDir, "SPEC.md"), specDoc(milestone), "utf8");
  const items = { "22": { ref: "22", type: "milestone", dir: mDir, doc: "SPEC.md" } };
  for (const [number, status] of Object.entries(stories)) {
    const dir = path.join(mDir, "stories", `${number}_story_s${number}`);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "STORY.md"), storyDoc(number, status), "utf8");
    items[number] = { ref: `22/${number}`, type: "story", dir, doc: "STORY.md" };
  }
  await git("git", ["init", "-q", "-b", "main"], { cwd: root });
  await git("git", ["-c", "user.email=fixture@aof.local", "-c", "user.name=fixture", "-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", "fixture"], { cwd: root });
  const env = { AOF_GLOBAL_HOME: home };
  const workspace = await loadWorkspace(root, undefined, { env });
  const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env }, ...CLEAN_RATCHET };
  try {
    await body({ root, ctx, mDir, items });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

// The item's plan: its type's default plan plus each `[step, reason, extra]` the signal table or a model added.
async function plan(item, added) {
  let written = defaultPlan({ item: item.ref, type: item.type, at: instant(0), stage: "refined", attempts: ATTEMPTS });
  for (const [step, reason, extra = {}] of added) written = addPlanStep(written, { ...planStep(step, { source: "signal", reason, attempts: ATTEMPTS }), ...extra });
  await writePlan(item.dir, written);
}

async function loopBuild(item, minute) {
  const run = await runs.startRun(item, { brief: { loop: { loopRunId: LOOP, scope: "22", phase: "build" } }, now: instant(minute) });
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}

// A review of `buildRunId` with its validated verdict; `lens: "security"` makes it a security review (ADR-003 §2).
async function review(item, minute, buildRunId, verdict, { phase = "security-review", lens = "security", record = true } = {}) {
  const run = await runs.startRun(item, { brief: { loop: { loopRunId: LOOP, scope: "22", phase } }, now: instant(minute) });
  if (record) {
    const blockers = verdict === "blockers" ? [{ class: "production-defect", finding: "an injection", file: "src/x.mjs", line: 3, evidence: "ran it" }] : [];
    const findings = verdict === "clean" ? [] : [{ severity: verdict === "blockers" ? "blocker" : "important", summary: "a finding" }];
    await runs.recordReviewResult(item, { runId: run.runId, review: { status: "complete", verdict, ref: item.ref, buildRunId, changeId: null, reviewRunId: run.runId, ...(lens == null ? {} : { lens }), findings, blockers } });
  }
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}

async function benchmark(item, minute, result) {
  const run = await runs.startRun(item, { brief: { loop: { loopRunId: LOOP, scope: "22", phase: "benchmark" }, benchmark: { result, exitCode: result === "pass" ? 0 : 3 } }, now: instant(minute) });
  await runs.completeRun(item, { runId: run.runId, outcome: result === "pass" ? "done" : "failed", now: instant(minute) });
  return run.runId;
}

async function approval(item, minute, answer) {
  const run = await runs.startRun(item, { brief: { loop: { loopRunId: LOOP, scope: "22", phase: "approve" } }, now: instant(minute) });
  await runs.openRunAsk(item, run.runId, { question: `Approve verify for ${item.ref}?`, phase: "approve", now: instant(minute) });
  if (answer != null) await runs.answerRunAsk(item, run.runId, { answer, by: "operator", now: instant(minute) });
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}

// An approval whose loop never heard an answer: its run is still running, with the question standing.
async function leftApproval(item, minute, { parked = false, node } = {}) {
  const run = await runs.startRun(item, { brief: { loop: { loopRunId: LOOP, scope: "22", phase: "approve" }, approve: { before: "verify", reason: "release" } }, node, now: instant(minute) });
  await runs.openRunAsk(item, run.runId, { question: `Approve verify for ${item.ref}?`, phase: null, now: instant(minute) });
  if (parked) await runs.parkRunAsk(item, run.runId, { now: instant(minute + 1) });
  return run.runId;
}

// The ask file that run's loop listens to, for item 22.
async function askFile(ctx, runId, minute) {
  const dir = asks.loopAsksDir(_aofApplication.loop.ask.askEnvFor(ctx));
  const { site } = _aofApplication.loop.ask.askContext({ ctx });
  await asks.openAsk(dir, { runId, ref: "22", workspaceId: site.workspaceId, scope: "22", question: "Approve?", now: () => new Date(instant(minute)) });
  return dir;
}

async function refusalOf(fn) {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  return assert.fail("expected a refusal");
}

const recordOf = (item) => readFile(path.join(item.dir, item.doc), "utf8");
const statusOf = async (item) => (await recordOf(item)).match(/^status: (.+)$/mu)[1];
const moveDone = (ctx, item, extra = {}) => invoke("work:status", { ref: item.ref, status: "done", now: instant(59), ...extra }, ctx);
const greenGate = (mDir) => writeFile(regressionRecordPath(mDir), appendRegressionRow(null, { commit: COMMIT, instant: "2026-12-12T10:00:00Z", scope: "all", result: "green", detail: null }), "utf8");

async function assertRefused(ctx, item, code, extra = {}) {
  const before = await statusOf(item);
  const error = await refusalOf(() => moveDone(ctx, item, extra));
  assert.equal(error.code, code, error.message);
  assert.equal(await statusOf(item), before, "the item's status is unchanged");
  return error;
}

const SECURITY = ["security-review", "SECURITY.md exists"];

// 236/04 — exercise the registered application and its real filesystem, plan,
// Git content key, ask, review and transition stores together.
async function directExport(fx, extra = "", security = false, { build: built = true } = {}) {
  const { ctx, items, mDir } = fx;
  const item = items["22"];
  const source = specDoc("in-review").replace("type: milestone", "type: milestone\ndelivery: spec")
    + "\n## Acceptance\n- [order] agent | Export in displayed order.\n" + extra;
  await writeFile(path.join(mDir, "SPEC.md"), source);
  if (security) await writeFile(path.join(mDir, "SECURITY.md"), "# Security\n");
  const { plan } = await invoke("work:assess", { ref: "22" }, ctx);
  const start = (phase, minute, fields = {}) => runs.startRun(item, {
    brief: { loop: { phase, scope: "22", loopRunId: LOOP }, deliveryRevision: plan.assessed.revision, ...fields },
    now: instant(minute),
  });
  const finish = run => runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(44) });
  const build = built ? await start("build", 1) : null;
  if (build) await finish(build);
  const status = (options = {}) => invoke("work:status", { ref: "22", evidence: true, ...options }, ctx);
  const observe = async (run, verdict = "pass", id = "order", procedure = "Compare descending CSV") => {
    const file = path.join(fx.root, "..", "checks.json");
    await writeFile(file, JSON.stringify([{ id, procedure, observed: verdict === "pass" ? "19, 7" : "7, 19", verdict }]));
    return (await status({ observe: file, run: run.runId })).specEvidence;
  };
  return { item, start, finish, build, status, observe, plan };
}

export const acceptPlanGateTests = [
  {
    name: "236/04 E1 E2 E5 · only fresh owner-bound case results count, including the newest failure",
    run: () => withStream({ stories: {} }, async fx => {
      const { ctx, mDir } = fx;
      const { item, start, observe } = await directExport(fx, "- [empty] test export/empty | Header only.\n");
      await greenGate(mDir);
      const suite = "test/export.test.mjs";
      let pass = true;
      const { testCommand } = createTestCommand({
        testRecord: createTestRecord({ runBounded }), storyWorkItems: async () => [item],
        walkSuiteFiles: async () => [suite],
        resolveTestToolchain: () => ({ ok: true, toolchain: { roots: ["test"], report: { format: "tap" } } }),
        launchRunner: async () => ({ outcome: "exited", exitCode: pass ? 0 : 1, status: pass ? 0 : 1,
          stdout: pass ? "ok - export/empty\n" : "not ok - export/empty\n" }),
      });
      const headers = () => testCommand.run({ files: [suite], reason: "export headers", item: item.ref }, ctx);
      const verify = await start("verify", 3);
      await headers();
      await observe(verify, "fail");
      const mismatch = await assertRefused(ctx, item, "spec-evidence-missing");
      assert.match(mismatch.message, /order/);
      assert.doesNotMatch(mismatch.message, /empty/);
      await observe(verify);
      pass = false;
      const failed = await headers();
      const red = await assertRefused(ctx, item, "spec-evidence-missing");
      assert.ok(red.message.includes(failed.recorded.id));
      pass = true;
      const green = await headers();
      await moveDone(ctx, item);
      const signed = await recordOf(item);
      assert.match(signed, /export\/empty/u);
      const href = "execution/evidence/tests/" + green.recorded.id + ".json";
      assert.ok(signed.includes(href));
      assert.equal(JSON.parse(await readFile(path.join(mDir, href), "utf8")).cases[0].status, "passed");
    }),
  },
  {
    name: "236/04 E1 E2 E4 E6 · status checks agent evidence and a green gate on the same tree, then signs once",
    run: () => withStream({ stories: {} }, async fx => {
      const { ctx, mDir, root } = fx;
      const { item, start, status, observe } = await directExport(fx);
      const verify = await start("verify", 3);
      await assertRefused(ctx, item, "spec-evidence-missing");
      await assert.rejects(observe(verify, "pass", "order", ""), /procedure/);
      const failed = await observe(verify, "fail");
      assert.match(failed.missing.join(), /order.*failed/);
      assert.equal(failed.failures[0].observed, "7, 19");
      await assertRefused(ctx, item, "spec-evidence-missing");
      assert.doesNotMatch(await recordOf(item), /## Sign-off/);
      await assert.rejects(readFile(path.join(mDir, "OUTCOME.md")), { code: "ENOENT" });
      await observe(verify);
      await writeFile(path.join(root, "export.js"), "export default 1;");
      assert.match((await status()).specEvidence.missing.join(), /stale/);
      await observe(verify);
      await writeFile(regressionRecordPath(mDir), appendRegressionRow(null, { commit: COMMIT, instant: instant(5), scope: "all", result: "red", detail: "failure" }));
      await assertRefused(ctx, item, "regression-gate-red");
      await assertRefused(ctx, item, "spec-check-required", { gateOverride: "reason" });
      await greenGate(mDir);
      assert.equal((await moveDone(ctx, item)).status, "done");
      assert.equal((await moveDone(ctx, item)).moved, false);
      const signed = await recordOf(item);
      assert.equal(signed.split("## Sign-off").length, 2);
      assert.match(signed, /19, 7/);
      for (const [, href] of signed.matchAll(/\]\(([^)]+\.json)\)/gu)) await readFile(path.join(mDir, href));
      assert.match(await readFile(path.join(mDir, "OUTCOME.md"), "utf8"), /SPEC.md#sign-off/);
    }),
  },
  {
    name: "236/04 E3 · operator evidence comes from the ask, withdrawal wins, changes invalidate the agreement",
    run: () => withStream({ stories: {} }, async fx => {
      const { ctx, mDir } = fx;
      const { item, start, finish, status, observe, plan } = await directExport(fx, "- [ui] human | Owner checks display.\n\n## Notes\nPASS\n");
      assert.ok(plan.steps.some(s => s.step === "approve" && s.before === "verify"));
      await greenGate(mDir);
      const answer = async (word, minute) => {
        const spec = (await status()).specEvidence.approval;
        const run = await start("approve", minute, { approve: { before: "verify", spec } });
        await runs.openRunAsk(item, run.runId, { question: "Approve [ui]?", phase: "approve", now: instant(minute) });
        await runs.answerRunAsk(item, run.runId, { answer: word, by: "owner", now: instant(minute) });
        await finish(run);
      };
      const verify = await start("verify", 3);
      await assert.rejects(observe(verify, "pass", "ui"), /agent result/);
      await observe(verify);
      await finish(verify);
      assert.match((await assertRefused(ctx, item, "spec-evidence-missing")).message, /operator/);
      await answer("Approve", 5);
      assert.deepEqual((await status()).specEvidence.missing, []);
      await answer("Reject", 7);
      await assertRefused(ctx, item, "spec-evidence-missing");
      await answer("Approve", 8);
      await writeFile(path.join(mDir, "DECISIONS.md"), "# Decisions\nMaterial change\n");
      await assertRefused(ctx, item, "delivery-conflict");
      await rm(path.join(mDir, "DECISIONS.md"));
      await moveDone(ctx, item);
      assert.match(await recordOf(item), /Operator approval · owner/);
    }),
  },
  {
    name: "aof:start · a spec milestone is built, approved, verified and signed on runs minted by hand, with no loop",
    run: () => withStream({ stories: {} }, async fx => {
      const { ctx, mDir } = fx;
      const { item, observe, finish, status, plan } = await directExport(fx, "- [ui] human | Owner checks display.\n", false, { build: false });
      const mint = (phase, minute, extra = {}) => invoke("work:run-start", { ref: "22", brief: { phase, ...extra }, now: instant(minute) }, ctx);
      await greenGate(mDir);
      const build = await mint("build", 1, { deliveryRevision: "claimed by the caller" });
      assert.equal(build.brief.deliveryRevision, plan.assessed.revision, "the plan supplies the revision, never the caller");
      await finish(build);
      const verify = await mint("verify", 3);
      await observe(verify);
      await finish(verify);
      assert.match((await assertRefused(ctx, item, "spec-evidence-missing")).message, /\[ui\].*operator/);
      await invoke("work:approve", { ref: "22", reject: true, as: "owner", now: instant(4) }, ctx);
      await assertRefused(ctx, item, "spec-evidence-missing");
      await invoke("work:approve", { ref: "22", as: "owner", now: instant(5) }, ctx);
      assert.deepEqual((await status()).specEvidence.missing, []);
      await moveDone(ctx, item);
      const signed = await recordOf(item);
      assert.match(signed, /Operator approval · owner/);
      assert.match(signed, /19, 7/);
      assert.ok((await runs.readRuns(item)).every(run => run.brief.loop === undefined), "no run on the record came from a loop");
    }),
  },
  {
    name: "236/04 R1 · observations cannot replace a mandatory reviewer",
    run: () => withStream({ stories: {} }, async fx => {
      const { item, start, observe } = await directExport(fx, "", true);
      await greenGate(fx.mDir);
      await observe(await start("verify", 3));
      const error = await assertRefused(fx.ctx, item, "plan-step-missing");
      assert.match(error.message, /security-review/);
    }),
  },
  // ── task 00 · R1 ──────────────────────────────────────────────────────────────────────────────
  {
    name: "229/03 00 E1 · a missing security review refuses the story and names the way to run it",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      await loopBuild(items["05"], 1);
      const error = await assertRefused(ctx, items["05"], "plan-step-missing");
      for (const named of ["security-review", "SECURITY.md exists", "aof work drive review 22/05 --lens security"]) assert.ok(error.message.includes(named), `the message names ${named}: ${error.message}`);
      assert.equal(await statusOf(items["05"]), "in-review");
    }),
  },
  {
    name: "229/03 00 E2 · a clean verdict for the current change admits the story",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      const build = await loopBuild(items["05"], 1);
      const pass = await review(items["05"], 2, build, "clean");
      const moved = await moveDone(ctx, items["05"]);
      assert.equal(moved.status, "done");
      assert.equal(await statusOf(items["05"]), "done");
      assert.deepEqual(moved.planGate.steps, [{ step: "security-review", reason: "SECURITY.md exists", run: pass, label: "security-review" }]);
    }),
  },
  {
    name: "229/03 00 E5 · the gate holds for a story built by hand, with no loop run",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      await assertRefused(ctx, items["05"], "plan-step-missing");
    }),
  },
  ...[
    ["E3 · a clean verdict for an earlier change, built again since", async (item) => {
      const first = await loopBuild(item, 1);
      await review(item, 2, first, "clean");
      await loopBuild(item, 3);
    }, /was for an earlier change/u],
    ["a verdict holding one Blocker for the current change", async (item) => {
      await review(item, 2, await loopBuild(item, 1), "blockers");
    }, /holds a Blocker/u],
    ["a security-review run that never recorded a verdict", async (item) => {
      await review(item, 2, await loopBuild(item, 1), "clean", { record: false });
    }, /recorded no verdict/u],
    ["a clean code-review verdict and no security-review run", async (item) => {
      await review(item, 2, await loopBuild(item, 1), "clean", { phase: "review", lens: null });
    }, /no security-review run is recorded/u],
  ].map(([row, records, found]) => ({
    name: `229/03 00 outline · not a passing security-review record: ${row} — refused as plan-step-missing`,
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      await records(items["05"]);
      const error = await assertRefused(ctx, items["05"], "plan-step-missing");
      assert.match(error.message, found);
    }),
  })),
  {
    name: "229/03 00 E4 · a story with no plan, owing no code review, is accepted exactly as today",
    run: () => withStream({}, async ({ ctx, items }) => {
      await loopBuild(items["05"], 1);
      const moved = await moveDone(ctx, items["05"]);
      assert.equal(moved.status, "done");
      assert.equal(Object.hasOwn(moved, "planGate"), false, "the result carries no plan-gate entry");
    }),
  },

  // ── 2026-12-21 · every step has a verb, and a story inherits its milestone's story steps ─────────
  // software-factory 02 (F-3): a milestone built story by story required a security review that nothing
  // enforced, and its approval could be recorded only inside a loop.
  {
    name: "2026-12-21 · a story with no plan owes the security review its milestone's plan requires, and a hand review clears it",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["22"], [SECURITY]);
      const error = await assertRefused(ctx, items["05"], "plan-step-missing");
      assert.match(error.message, /`aof work drive review 22\/05 --lens security`/u, error.message);
      assert.doesNotMatch(error.message, /aof work start/u, "no step needs a loop");
      const pass = await review(items["05"], 2, null, "clean");
      const moved = await moveDone(ctx, items["05"]);
      assert.equal(moved.status, "done");
      assert.deepEqual(moved.planGate.steps.map((step) => [step.step, step.run]), [["security-review", pass]]);
    }),
  },
  {
    name: "2026-12-21 · a story with its own plan keeps it, and a milestone's item steps are not handed down",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["22"], [SECURITY, ["approve", "the operator approves the release"]]);
      await plan(items["05"], []);
      const moved = await moveDone(ctx, items["05"]);
      assert.equal(moved.status, "done", "its own plan requires no security review, and approve is the milestone's");
    }),
  },
  {
    name: "2026-12-21 · aof work approve records the approval the gate reads; a Reject keeps the milestone refused",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, mDir, items }) => {
      await greenGate(mDir);
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const rejected = await invoke("work:approve", { ref: "22", reject: true, now: instant(3) }, ctx);
      assert.equal(rejected.answer, "Reject");
      const error = await assertRefused(ctx, items["22"], "plan-step-missing");
      assert.match(error.message, /answered Reject/u);
      const approved = await invoke("work:approve", { ref: "22", as: "operator", now: instant(4) }, ctx);
      assert.equal(approved.answer, "Approve");
      const moved = await moveDone(ctx, items["22"]);
      assert.equal(moved.status, "done");
      assert.deepEqual(moved.planGate.steps.map((step) => [step.step, step.run]), [["approve", approved.runId]]);
      const record = (await runs.readRuns(items["22"])).find((run) => run.runId === approved.runId);
      assert.equal(record.brief.phase, "approve", "an operator verb's run names its own phase, with no loop declaration");
      assert.equal(record.brief.loop, undefined);
      assert.equal(record.asks.at(-1).by, "operator");
    }),
  },
  {
    name: "254 · aof work approve settles an approval a stopped loop left on a merged run record, and aof work questions lists it",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, mDir, items }) => {
      await greenGate(mDir);
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const left = await leftApproval(items["22"], 3, { parked: true });
      const [row, ...others] = await invoke("work:questions", { now: instant(5) }, ctx);
      assert.deepEqual(others, []);
      assert.deepEqual([row.ref, row.runId, row.phase, row.liveness, row.answer, row.resume], ["22", left, "approve", "stale", "aof work approve 22", null]);
      const approved = await invoke("work:approve", { ref: "22", as: "operator", now: instant(6) }, ctx);
      assert.deepEqual([approved.answer, approved.runId], ["Approve", left], "the loop's own run carries the answer, so a resume reads it too");
      const [record, ...more] = await runs.readRuns(items["22"]);
      assert.deepEqual([record.state, record.outcome, record.asks.at(-1).answer, record.asks.at(-1).by, more.length], ["done", "done", "Approve", "operator", 0]);
      assert.deepEqual(await invoke("work:questions", { now: instant(7) }, ctx), []);
      assert.equal((await moveDone(ctx, items["22"])).status, "done");
    }),
  },
  {
    name: "254 · a parked ask file left by a stopped loop is settled and cleared, not answered into",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, mDir, items }) => {
      await greenGate(mDir);
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const left = await leftApproval(items["22"], 3, { parked: true });
      const dir = await askFile(ctx, left, 3);
      await asks.parkAsk(dir, left, { now: () => new Date(instant(4)) });
      await invoke("work:approve", { ref: "22", now: instant(6) }, ctx);
      assert.equal(await asks.readAsk(dir, left), null);
      assert.equal((await moveDone(ctx, items["22"])).status, "done");
    }),
  },
  {
    name: "254 · an approval a live loop is still asking goes through its question, and one asked on another node is left to it",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, items }) => {
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const live = await leftApproval(items["22"], 3);
      const dir = await askFile(ctx, live, 3);
      const answered = await invoke("work:approve", { ref: "22", now: instant(3) }, ctx);
      assert.equal(answered.recorded, "answered the loop's question");
      assert.equal((await asks.readAsk(dir, live)).answer, "Approve");
      assert.equal((await runs.readRuns(items["22"]))[0].state, "running", "the loop settles its own run");

      await plan(items["05"], [["approve", "the operator approves the story"]]);
      const away = await leftApproval(items["05"], 4, { node: "node-away" });
      const error = await refusalOf(() => invoke("work:approve", { ref: "22/05", now: instant(4) }, ctx));
      assert.equal(error.code, "approve-asked-elsewhere", error.message);
      assert.match(error.message, /node-away/u);
      const late = await invoke("work:approve", { ref: "22/05", now: "2026-12-14T10:00:00.000Z" }, ctx);
      assert.equal(late.runId, away, "a loop silent past the threshold has gone");
    }),
  },
  {
    name: "254 · a session a loop started cannot approve, and nothing is written",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, items }) => {
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const { env } = ctx.globalWorkStoreOptions;
      const driven = [{ ...ctx, loopDrive: true }, ...["AOF_RUN_ID", "AOF_LOOP_RUN_ID", "AOF_LOOP_RESULT_FILE"]
        .map((key) => ({ ...ctx, globalWorkStoreOptions: { env: { ...env, [key]: "r-1" } } }))];
      for (const session of driven) {
        const error = await refusalOf(() => invoke("work:approve", { ref: "22" }, session));
        assert.equal(error.code, "approve-operator", error.message);
      }
      assert.deepEqual(await runs.readRuns(items["22"]), []);
    }),
  },
  {
    name: "2026-12-21 · aof work approve refuses an approval the plan does not ask for, and writes nothing",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, items }) => {
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      for (const input of [{ ref: "22/05" }, { ref: "22", before: "build" }]) {
        const error = await refusalOf(() => invoke("work:approve", input, ctx));
        assert.equal(error.code, "approve-not-required", error.message);
      }
      assert.deepEqual(await runs.readRuns(items["05"]), []);
    }),
  },
  {
    name: "2026-12-21 · aof work benchmark runs work.benchmark and records the result the gate reads",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, mDir, items }) => {
      await greenGate(mDir);
      await plan(items["22"], [["benchmark", "a task scenario is tagged @benchmark"]]);
      const unset = await refusalOf(() => invoke("work:benchmark", { ref: "22" }, ctx));
      assert.equal(unset.code, "benchmark-unconfigured");
      const workspace = { ...ctx.workspace, config: { ...ctx.workspace.config, work: { ...ctx.workspace.config.work, benchmark: { command: process.execPath, args: ["-e", "process.exit(3)"] } } } };
      const failed = await invoke("work:benchmark", { ref: "22" }, { ...ctx, workspace });
      assert.deepEqual([failed.result, failed.exitCode], ["fail", 3]);
      await assertRefused({ ...ctx, workspace }, items["22"], "plan-step-missing");
      workspace.config.work.benchmark.args = ["-e", "process.exit(0)"];
      const passed = await invoke("work:benchmark", { ref: "22" }, { ...ctx, workspace });
      assert.equal(passed.result, "pass");
      const moved = await moveDone({ ...ctx, workspace }, items["22"]);
      assert.equal(moved.status, "done");
      assert.deepEqual(moved.planGate.steps.map((step) => [step.step, step.run]), [["benchmark", passed.runId]]);
    }),
  },

  // ── task 00 · R2 — a milestone's item steps ──────────────────────────────────────────────────
  ...[
    ["E6 · no benchmark run and an approval answered Approve", null, "Approve", "benchmark"],
    ["E7 · a passing benchmark and an approval answered Reject", "pass", "Reject", "approve"],
    ["E8 · a passing benchmark and an approval answered Approve", "pass", "Approve", null],
    ["a failed benchmark and an approval answered Approve", "fail", "Approve", "benchmark"],
  ].map(([row, bench, answer, missing]) => ({
    name: `229/03 00 outline · a milestone's item steps: ${row} — ${missing == null ? "admitted" : `refused as plan-step-missing: ${missing}`}`,
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, mDir, items }) => {
      await greenGate(mDir);
      await plan(items["22"], [["benchmark", "a task scenario is tagged @benchmark"], ["approve", "the operator approves the release"]]);
      if (bench != null) await benchmark(items["22"], 1, bench);
      await approval(items["22"], 2, answer);
      if (missing == null) {
        const moved = await moveDone(ctx, items["22"]);
        assert.equal(moved.status, "done");
        assert.deepEqual(moved.planGate.steps.map((step) => step.step), ["benchmark", "approve"]);
        return;
      }
      const error = await assertRefused(ctx, items["22"], "plan-step-missing");
      assert.deepEqual(error.detail.missing.map((step) => step.step), [missing], error.message);
    }),
  })),

  // ── task 00 · R3 — a plan's code-review is owed through 222's gate ────────────────────────────
  {
    name: "229/03 00 E9 · the plan is a third source of an owed code review, and it is not checked twice",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [["code-review", "the change touches the accept door"]]);
      await loopBuild(items["05"], 1);
      const error = await assertRefused(ctx, items["05"], "code-review-missing");
      assert.match(error.message, /its plan requires code-review \(the change touches the accept door\)/u, "names the plan as the source");
      assert.equal(error.detail.source, "plan");
      assert.doesNotMatch(error.message, /plan-step-missing/u);
    }),
  },

  // ── task 01 · R4 ──────────────────────────────────────────────────────────────────────────────
  {
    name: "229/03 01 E10 · a reasoned skip accepts the story and records why",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      const reason = "pen-tested by the vendor on 2026-12-01";
      const moved = await moveDone(ctx, items["05"], { skipStep: "security-review", skipReason: reason });
      assert.equal(moved.status, "done");
      const record = await recordOf(items["05"]);
      assert.match(record, /\n## Plan steps skipped\n\n- 2026-12-12 · security-review · pen-tested by the vendor on 2026-12-01\n/u);
      assert.deepEqual(moved.planGate.skipped, { steps: ["security-review"], reason, day: "2026-12-12" });
    }),
  },
  ...[
    ["E11", "the story above", "05", { skipStep: "security-review" }, "step-skip-reason-required"],
    ["E13", "the story above", "05", { skipStep: "benchmark", skipReason: "slow" }, "step-skip-misplaced"],
    ["E12", "milestone whose plan requires approve, unanswered", "22", { skipStep: "approve", skipReason: "I approve" }, "step-not-skippable"],
    ["", "the story above", "05", { skipStep: "deploy", skipReason: "n/a" }, "plan-step-unknown"],
    ["", "the story above", "05", { skipReason: "why" }, "step-skip-reason-without-step"],
  ].map(([example, label, key, flags, code]) => ({
    name: `229/03 01 outline ${example} · ${label}, ${JSON.stringify(flags)} — refused ${code}, nothing accepted`.replace("outline  ·", "outline ·"),
    run: () => withStream({ stories: { "05": "in-review" } }, async ({ ctx, mDir, items }) => {
      await plan(items["05"], [SECURITY]);
      await greenGate(mDir);
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const before = await recordOf(items[key]);
      await assertRefused(ctx, items[key], code, flags);
      assert.equal(await recordOf(items[key]), before, "nothing is written into its record");
    }),
  })),
  {
    name: "229/03 01 · the approval refusal names the way to answer it",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, mDir, items }) => {
      await greenGate(mDir);
      await plan(items["22"], [["approve", "the operator approves the release"]]);
      const skipped = await assertRefused(ctx, items["22"], "step-not-skippable", { skipStep: "approve", skipReason: "I approve" });
      assert.match(skipped.message, /aof work approve/u);
      const missing = await assertRefused(ctx, items["22"], "plan-step-missing");
      assert.match(missing.message, /`aof work approve 22`/u, "the unanswered approval's own refusal names it too");
      assert.doesNotMatch(missing.message, /--skip-step approve/u, "and never offers to skip it");
    }),
  },
  {
    name: "229/03 01 · one reason may waive two steps",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY, ["code-review", "the change touches the accept door"]]);
      await loopBuild(items["05"], 1);
      const reason = "hotfix, reviewed in pairing";
      const moved = await moveDone(ctx, items["05"], { skipStep: ["security-review", "code-review"], skipReason: reason });
      assert.equal(moved.status, "done");
      assert.match(await recordOf(items["05"]), /\n## Plan steps skipped\n\n- 2026-12-12 · security-review, code-review · hotfix, reviewed in pairing\n/u);
      assert.equal(moved.codeReview.skipped.reason, reason, "the code review it owed is waived by the same skip");
    }),
  },
  {
    name: "229/03 01 · a skip on a move that cannot happen writes nothing, and --if-applicable answers it as data",
    run: () => withStream({ stories: { "05": "done" } }, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      const before = await recordOf(items["05"]);
      const flags = { skipStep: "security-review", skipReason: "x" };
      const error = await refusalOf(() => moveDone(ctx, items["05"], flags));
      assert.equal(error.code, "status-edge-not-applicable", error.message);
      const answered = await moveDone(ctx, items["05"], { ...flags, ifApplicable: true });
      assert.equal(answered.moved, false);
      assert.equal(await recordOf(items["05"]), before, "no waiver is recorded for a move that never happened");
    }),
  },
  {
    name: "229/03 01 · a skip of a step that passed waives nothing and records nothing",
    run: () => withStream({}, async ({ ctx, items }) => {
      await plan(items["05"], [SECURITY]);
      const pass = await review(items["05"], 2, await loopBuild(items["05"], 1), "clean");
      const moved = await moveDone(ctx, items["05"], { skipStep: "security-review", skipReason: "x" });
      assert.equal(moved.status, "done");
      assert.equal(moved.planGate.steps[0].run, pass);
      assert.equal(Object.hasOwn(moved.planGate, "skipped"), false);
      assert.doesNotMatch(await recordOf(items["05"]), /Plan steps skipped/u);
    }),
  },
  {
    name: "229/03 00 · a plan file that is not a plan refuses acceptance rather than reading as no plan",
    run: () => withStream({}, async ({ ctx, items }) => {
      await mkdir(path.join(items["05"].dir, "execution"), { recursive: true });
      for (const text of ["{ not json", JSON.stringify({ schema: 1, item: "22/05", type: "story", steps: ["security-review"] })]) {
        await writeFile(path.join(items["05"].dir, "execution", "plan.json"), text, "utf8");
        await assertRefused(ctx, items["05"], "plan-unreadable");
      }
    }),
  },
  {
    name: "229/03 01 · the CLI face passes --skip-step through as given, repeated, and has no bare switch spelling",
    async run() {
      const itemStatusCommand = _aofApplication.getCommand("work:status");
      const argv = itemStatusCommand.cli.argv(["22/05", "done"], { skipStep: ["security-review", "code-review"], skipReason: "  why  " });
      assert.deepEqual(argv, { ref: "22/05", status: "done", skipStep: ["security-review", "code-review"], skipReason: "  why  " });
      assert.equal(itemStatusCommand.cli.spec.flags.skipStep.type, "string");
      assert.equal(itemStatusCommand.cli.spec.flags.skipStep.repeatable, true);
      assert.equal(itemStatusCommand.cli.spec.flags.skipReason.type, "string");
    },
  },
];
