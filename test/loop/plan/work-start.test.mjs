import { defaultApplication as aof } from "aof/default-application";
import { defaultWorkspace } from "aof/workspace-services";
// Traceability wiring for milestone 229 / story 04 — wiki/work/229_milestone_work-execute-front-door/
// stories/04_story_aof-work-start-runs-the-plan/tasks/:
//   00_start-runs-an-item.feature           (R1, E1-E5, the run flags, the refusals, the help)
//   01_a-range-plan-follows-the-coupling.feature (the dispatch bound — the executor's row)
//   02_a-spike-decides-what-follows.feature (R3, E11, E12, E14, decision-without-finding)
//   03_a-joint-gate-holds-the-set.feature   (R4, E13, E16, E17, approval, --autonomous)
//
// `aof work start` assesses an item only when it has no plan, drives `/aof:assess` only when the assessment
// asks for judgement, then runs the plan on the loop; a range runs its range plan (229/ADR-005). Driven
// through the real command, the real loop body and the real run store, with every session a stand-in: the
// phase drivers are 222/02's scripted registry, and a range member's loop is a seam that moves its status.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { writeRangePlan } from "@aof/work/plan-store";
import { appendRegressionRow, regressionRecordPath } from "@aof/work/regression-record";
import { plantAuditorRecord } from "../../support/work/auditor-record-fixture.mjs";
import { addStory, codeReviewFixture, codeReviewRegistry, runLoop, storyStatus } from "../../support/loop/code-review-fixture.mjs";
import { MAX_FUSE_MS, createLaneItemRunner, memberLoopFuseMs } from "../../../packages/work-loop/src/commands/start.mjs";
import { MEMBER_RESULT_ENV, writeMemberResult } from "../../../packages/work-loop/src/child-drive.mjs";
import { DEFAULT_DEADLINE_MS } from "@aof/execution/bounded-process";
import { readPlan } from "@aof/work/plan-store";

const start = aof.getCommand("work:start");
const T00 = "229/04 task00";
const T01 = "229/04 task01";
const T02 = "229/04 task02";
const T03 = "229/04 task03";

async function withFixture(options, body) {
  const fx = await codeReviewFixture({ codeReview: null, ...options });
  try {
    return await body(fx);
  } finally {
    await fx.cleanup();
  }
}

// A top-level item beside the fixture's milestone `03`.
async function addDriver(fx, { number, type, status = "not-started", body = "", depends = [] }) {
  const dir = path.join(fx.workDir, `${number}_${type}_d${number}`);
  await mkdir(dir, { recursive: true });
  const doc = type === "spike" ? "SPIKE.md" : type === "chore" ? "CHORE.md" : "SPEC.md";
  await writeFile(path.join(dir, doc), `---\ntype: ${type}\nnumber: ${number}\nslug: d${number}\ntitle: "${type} ${number}"\nstatus: ${status}\nschema: 1\ndepends: [${depends.join(", ")}]\n---\n# ${number}\n${body}`, "utf8");
  return dir;
}

const FINDING = "\n## Finding\n\nThe vendor API holds at 200 req/s; build on it.\n";
const docOf = { spike: "SPIKE.md", chore: "CHORE.md", milestone: "SPEC.md" };
const statusAt = async (dir, type) => /^status:\s*(\S+)/mu.exec(await readFile(path.join(dir, docOf[type]), "utf8"))[1];
async function setStatus(dir, type, status) {
  const file = path.join(dir, docOf[type]);
  await writeFile(file, (await readFile(file, "utf8")).replace(/^status:\s*\S+/mu, `status: ${status}`), "utf8");
}

// A range member's loop, stood in for: it moves the member to in-review when the run holds verify, else to
// done, and remembers each call and how many ran at once.
function memberRunner(dirs) {
  const calls = [];
  let live = 0;
  const runner = async (ref, { holdVerify }) => {
    live += 1;
    runner.peak = Math.max(runner.peak, live);
    calls.push({ ref, holdVerify });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await setStatus(dirs[ref].dir, dirs[ref].type, holdVerify ? "in-review" : "done");
    live -= 1;
    return { status: holdVerify ? "in-review" : "done" };
  };
  runner.peak = 0;
  runner.calls = calls;
  return runner;
}

const answer = (fx, ref, text) => aof.invoke("work:answer", { ref, text }, fx.ctx);
const startRange = (fx, registry, runner, input, extra = {}) => start.run(input, { ...fx.ctx, invokeRegistered: registry, report: () => {}, rangeItemRunner: runner, ...extra });

const planOf = (dir) => path.join(dir, "execution", "plan.json");
const run = (fx, registry, input) => start.run(input, { ...fx.ctx, invokeRegistered: registry, report: () => {} });

export const workStartTests = [
  {
    name: "236/03 E3 · direct range owners wait for joint approval, then resume without another build",
    run: () => withFixture({}, async fx => {
      const dirs = {};
      for (const number of ["12", "13"]) {
        const dir = await addDriver(fx, { number, type: "milestone", status: "in-progress", body: "## Acceptance\n- [page] agent | Export the current page." });
        const spec = path.join(dir, "SPEC.md");
        await writeFile(spec, (await readFile(spec, "utf8")).replace("schema: 1", "schema: 1\ncreated: 2026-12-12\nupdated: 2026-12-12\ndelivery: spec"));
        dirs[number] = dir;
      }
      const verified = [];
      const registry = codeReviewRegistry(fx, { overrides: {
        "work:drive-verify": async ({ ref }) => {
          verified.push(ref);
          await setStatus(dirs[ref], "milestone", "done");
          return { outcome: "done", sessionId: "verifier" };
        },
      } });
      const first = await run(fx, registry, { ref: "12-13", jointGate: true, autonomous: true });
      assert.equal(first.range.state, "waiting", JSON.stringify(first.act));
      assert.deepEqual(verified, []);
      assert.equal(await statusAt(dirs["12"], "milestone"), "in-progress");
      await answer(fx, "12", "Approve");
      const second = await run(fx, registry, { ref: "12-13" });
      assert.equal(second.range.state, "done", JSON.stringify(second.act));
      assert.deepEqual(verified, ["12", "13"]);
      assert.deepEqual(registry.of("work:drive-build").map(call => call.ref).sort(), ["12", "13"]);
    }),
  },
  ...[false, true].map(autonomous => ({
    name: "236/03 E1-E2 · start builds a direct owner in a mixed stream, autonomous=" + autonomous,
    run: () => withFixture({}, async fx => {
      const dir = await addDriver(fx, { number: "12", type: "milestone", body: "## Acceptance\n- [page] agent | Export the page." });
      await addDriver(fx, { number: "13", type: "milestone" });
      const file = path.join(dir, "SPEC.md");
      await writeFile(file, (await readFile(file, "utf8")).replace("schema: 1", "schema: 1\ndelivery: spec"));
      const registry = codeReviewRegistry(fx);
      const preview = await run(fx, registry, { ref: "12", dryRun: true, autonomous });
      assert.deepEqual(preview.plan.steps.map(step => step.step), ["build", "verify"]);
      const range = await run(fx, registry, { ref: "12-13", dryRun: true });
      assert.equal(range.members[0].steps[0], "build");
      assert.equal(range.members[1].delivery, "acceptance-criteria");
      assert.equal(range.members[1].steps[0], "refine");
      assert.deepEqual(range.judgementPending, ["13"]);
      assert.equal(existsSync(planOf(dir)), false);
      assert.deepEqual(registry.calls, []);
      await run(fx, registry, { ref: "12", autonomous });
      assert.equal(registry.calls[0]?.id, "work:drive-build");
      assert.equal(registry.calls[0].ref, "12");
      assert.equal(existsSync(path.join(dir, "stories")), false);
    }),
  })),
  {
    name: `${T00} E1 · a chore's dry run answers the default plan without a model`,
    run: () => withFixture({}, async (fx) => {
      const dir = await addDriver(fx, { number: "04", type: "chore" });
      const registry = codeReviewRegistry(fx);
      const answer = await run(fx, registry, { ref: "04", dryRun: true });
      assert.match(start.cli.render(answer), /^04 — the default plan: build, verify\./mu);
      assert.equal(registry.calls.length, 0, "no model session was started");
      assert.equal(existsSync(planOf(dir)), false, "no execution/plan.json was written");
    }),
  },
  {
    name: `${T00} E2 · a milestone with no plan is assessed, judged, then run`,
    run: () => withFixture({}, async (fx) => {
      const registry = codeReviewRegistry(fx);
      const state = await run(fx, registry, { ref: "03" });
      assert.equal(existsSync(planOf(fx.milestoneDir)), true, "execution/plan.json is written by the mechanical assessment");
      const ids = registry.calls.map((call) => call.id);
      assert.equal(ids[0], "work:drive-assess", `an assess session runs first: ${ids.join(", ")}`);
      assert.equal(registry.calls[0].ref, "03");
      assert.ok(ids.slice(1).some((id) => ["work:drive-refine", "work:drive-build", "work:drive-verify"].includes(id)), "the loop then runs the milestone's plan");
      assert.deepEqual(state.start.judged, ["03"]);
    }),
  },
  {
    name: `${T00} E3 · an item that has a plan runs it with no assessment`,
    run: () => withFixture({}, async (fx) => {
      // A plan the item holds, its judgement made (`--add` with nothing to add records that it was).
      await aof.invoke("work:assess", { ref: "03" }, fx.ctx);
      const additions = path.join(fx.projectRoot, "additions.json");
      await writeFile(additions, JSON.stringify({ add: [] }), "utf8");
      await aof.invoke("work:assess", { ref: "03", add: additions }, fx.ctx);
      const before = await readFile(planOf(fx.milestoneDir), "utf8");
      const registry = codeReviewRegistry(fx);
      const state = await run(fx, registry, { ref: "03" });
      assert.equal(registry.of("work:drive-assess").length, 0, "no assess session starts");
      assert.ok(registry.calls.length > 0, "the loop runs the steps the plan holds");
      assert.equal(state.start.assessed, false);
      assert.equal(await readFile(planOf(fx.milestoneDir), "utf8"), before, "the plan is not written again");
    }),
  },
  {
    name: `${T00} E4 · a dry run on an item needing judgement reports it pending`,
    run: () => withFixture({}, async (fx) => {
      const registry = codeReviewRegistry(fx);
      const text = start.cli.render(await run(fx, registry, { ref: "03", dryRun: true }));
      assert.match(text, /03 — the mechanical plan: refine, build, verify\./u);
      assert.match(text, /judgement pending: \/aof:assess would run/u);
      assert.equal(registry.calls.length, 0, "no session was started");
      assert.equal(existsSync(planOf(fx.milestoneDir)), false, "nothing was written");
    }),
  },
  {
    name: `${T00} E5 · --hand-off asks the supervisor to start it, and no session starts here`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const registry = codeReviewRegistry(fx);
      const answer = await run(fx, registry, { ref: "03", handOff: true });
      assert.equal(answer.handOff, true);
      assert.equal(answer.ok, true, JSON.stringify(answer));
      assert.ok(answer.path && existsSync(answer.path), `a start request for 03 is written: ${answer.path}`);
      assert.equal(registry.calls.length, 0, "no session starts in this process");
    }),
  },
  ...[
    [["--model opus"], { model: ["opus"] }, /every phase on "opus"/u],
    [["--autonomous"], { autonomous: true }, /decisions settled from evidence/u],
    [["--no-code-review"], { noCodeReview: true }, /code review off for this run/u],
    [["--level L2"], { level: "L2" }, /level L2/u],
  ].map(([[flag], input, shown]) => ({
    name: `${T00} outline · start passes ${flag} through unchanged — the probe shows ${shown.source.replaceAll("\\", "")}`,
    run: () => withFixture({}, async (fx) => {
      const text = start.cli.render(await run(fx, codeReviewRegistry(fx), { ref: "03", dryRun: true, ...input }));
      assert.match(text, shown);
    }),
  })),
  ...[
    ["999", "item-not-found"],
    ["backlog/chore_tidy-up", "phase-backlog-ref"],
  ].map(([ref, code]) => ({
    name: `${T00} outline · start refuses what it cannot plan: ${ref} — ${code}`,
    run: () => withFixture({}, async (fx) => {
      const dir = path.join(fx.workDir, "backlog", "chore_tidy-up");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, "CHORE.md"), "---\ntype: chore\nslug: tidy-up\ntitle: \"Tidy up\"\nstatus: not-started\nschema: 1\n---\n# Tidy up\n", "utf8");
      await assert.rejects(run(fx, codeReviewRegistry(fx), { ref }), (error) => error.code === code || assert.fail(`${error.code}: ${error.message}`));
    }),
  })),
  {
    name: `${T00} · start is listed in aof work's help`,
    async run() {
      const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "packages", "core", "bin", "aof.mjs");
      const result = spawnCliSync(process.execPath, [cli, "work", "no-such-verb"], { encoding: "utf8" });
      assert.match(`${result.stdout}${result.stderr}`, /aof work start <ref\|range> \[--dry-run\] \[--hand-off\]/u);
    },
  },

  // ---- task 01 · the executor's row ---------------------------------------------------------------
  {
    name: `${T01} · parallel members never exceed the dispatch bound, each run by its own item loop`,
    run: () => withFixture({}, async (fx) => {
      const dirs = {};
      for (const number of ["04", "05", "06", "07"]) dirs[number] = { dir: await addDriver(fx, { number, type: "milestone" }), type: "milestone" };
      const item = (ref) => ({ id: ref, kind: "item", ref, after: [], source: "assessment", reason: null });
      await writeRangePlan({ workDir: fx.workDir, range: "04-07" }, { schema: 1, item: "04-07", type: "range", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, members: ["04", "05", "06", "07"],
        nodes: [item("04"), item("05"), item("06"), item("07"), { id: "join", kind: "join", after: ["04", "05", "06", "07"], source: "assessment", reason: "the range ends when every branch has" }] });
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx, { overrides: { "work:dispatch": async () => ({ action: "list", bound: 2, lanes: [] }) } });
      const state = await startRange(fx, registry, runner, { ref: "04-07" });
      assert.equal(state.range.state, "done");
      assert.deepEqual(runner.calls.map((call) => call.ref).sort(), ["04", "05", "06", "07"], "every member's loop ran once");
      assert.equal(runner.peak, 2, "no more than 2 item loops ran at once");
    }),
  },

  // ---- task 02 · a spike decides what follows -----------------------------------------------------
  {
    name: `${T02} E11 · the operator is asked after the spike, and Go builds the dependent item`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" }, "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" } };
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx);
      const first = await startRange(fx, registry, runner, { ref: "04-05" });
      assert.equal(first.range.state, "waiting");
      assert.match(first.range.waitingOn[0].question, /^Build 05 after spike 04\?/u);
      assert.match(first.range.waitingOn[0].question, /The vendor API holds at 200 req\/s/u, "the ask carries the spike's Finding");
      const asked = JSON.parse(await readFile(path.join(fx.workDir, "execution", "04-05", "record.json"), "utf8")).posted["decision-04"];
      assert.deepEqual(asked.choices, ["Go", "No-go"], "with the options Go and No-go");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04"], "05 does not start until it is answered");
      await answer(fx, "05", "Go");
      const second = await startRange(fx, registry, runner, { ref: "04-05" });
      assert.equal(second.range.state, "done");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04", "05"], "05's loop runs on Go");
    }),
  },
  {
    name: `${T02} E12 · No-go leaves the dependent unstarted, with the decision recorded`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" }, "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" } };
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx);
      await startRange(fx, registry, runner, { ref: "04-05" });
      await answer(fx, "05", "No-go");
      const state = await startRange(fx, registry, runner, { ref: "04-05" });
      assert.equal(await statusAt(dirs["05"].dir, "milestone"), "not-started", "05's status is still not-started");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04"], "no session runs on 05");
      const record = JSON.parse(await readFile(path.join(fx.workDir, "execution", "04-05", "record.json"), "utf8"));
      const decision = record.decisions["decision-04"];
      assert.equal(decision.answer, "no-go");
      assert.ok(decision.by != null && decision.at != null, `the record names who decided and when: ${JSON.stringify(decision)}`);
      assert.deepEqual(state.range.notBuilt, [{ id: "05", ref: "05", because: "the decision on 04 was No-go" }], "the account names 05 as not built, because of the decision on 04");
      assert.match(start.cli.render(state), /05 not built: the decision on 04 was No-go/u);
    }),
  },
  {
    name: `${T02} E14 · under --autonomous a fresh session decides from the Finding, and the range follows it`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" }, "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" } };
      const runner = memberRunner(dirs);
      const sessions = [];
      const decider = async ({ spike, dependents, finding }) => {
        sessions.push({ spike, dependents, finding });
        await writeFile(path.join(dirs["05"].dir, "DECISIONS.md"), `# Decisions\n\n## D1 · Build 05 after spike ${spike}?\n\n- **Settles:** spike ${spike}\n- **Decision:** Go — the Finding clears the risk.\n- **Evidence:** ${spike} SPIKE.md#finding\n- **Why:** the vendor API holds.\n- **Taken:** run fixture\n`, "utf8");
      };
      const state = await startRange(fx, codeReviewRegistry(fx), runner, { ref: "04-05", autonomous: true }, { rangeDecider: decider });
      assert.equal(state.range.state, "done");
      assert.equal(state.range.waitingOn, undefined, "no ask is posted");
      assert.equal(sessions.length, 1, "one fresh session decided");
      assert.match(sessions[0].finding, /200 req\/s/u, "it read 04's Finding");
      assert.match(await readFile(path.join(dirs["05"].dir, "DECISIONS.md"), "utf8"), /04 SPIKE\.md#finding/u, "05's DECISIONS.md holds the decision with the Finding as its evidence");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04", "05"], "the range follows that decision");
    }),
  },
  {
    name: `${T02} · a spike that ends without a Finding halts rather than deciding blind`,
    run: () => withFixture({}, async (fx) => {
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "spike" }), type: "spike" }, "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" } };
      const state = await startRange(fx, codeReviewRegistry(fx), memberRunner(dirs), { ref: "04-05" });
      assert.equal(state.act.stop, "decision-without-finding");
      assert.equal(state.act.ref, "04");
    }),
  },

  // ---- task 03 · a joint gate holds the set ---------------------------------------------------------
  ...[
    ["E13 · one ask covers the set, and no member is verified before it", async (fx, dirs, runner, registry, first) => {
      assert.equal(first.range.state, "waiting");
      assert.deepEqual(first.range.waitingOn.map((ask) => ask.question), ["Approve 05 and 06 together?"], "one ask, and the range parks");
      assert.deepEqual(runner.calls, [{ ref: "05", holdVerify: true }, { ref: "06", holdVerify: true }], "both built and reviewed; no verify runs");
      assert.equal(await statusAt(dirs["05"].dir, "milestone"), "in-review");
    }],
    ["approval releases every member to verify, with the approval on disk before any member is verified", async (fx, dirs, runner, registry) => {
      await answer(fx, "05", "Approve");
      const onDisk = [];
      const verifying = async (ref, options) => {
        if (options.holdVerify === false) onDisk.push(JSON.parse(await readFile(path.join(fx.workDir, "execution", "05-06", "record.json"), "utf8")).gates?.gate?.answer ?? null);
        return await runner(ref, options);
      };
      const state = await startRange(fx, registry, verifying, { ref: "05-06" });
      assert.deepEqual(onDisk, ["approve", "approve"], "the accept gate reads the approval from the range's record, so it is written before either verify");
      assert.equal(state.range.state, "done");
      const record = JSON.parse(await readFile(path.join(fx.workDir, "execution", "05-06", "record.json"), "utf8"));
      assert.equal(record.gates.gate.answer, "approve", "the approval is recorded on the range");
      assert.deepEqual(runner.calls.slice(2), [{ ref: "05", holdVerify: false }, { ref: "06", holdVerify: false }], "05 and 06 each go on to verify");
    }],
    ["E16 · Reject accepts neither member", async (fx, dirs, runner, registry) => {
      await answer(fx, "05", "Reject");
      const state = await startRange(fx, registry, runner, { ref: "05-06" });
      assert.equal(state.act.stop, "approval-refused");
      assert.deepEqual(state.act.members, ["05", "06"]);
      assert.equal(runner.calls.length, 2, "neither is verified");
    }],
    ["E17 · acceptance refuses a member while its joint gate is unanswered", async (fx, dirs) => {
      await plantAuditorRecord(fx.projectRoot);
      await writeFile(regressionRecordPath(dirs["06"].dir), appendRegressionRow(null, { commit: "a".repeat(40), instant: "2026-12-12T10:00:00Z", scope: "all", result: "green", detail: null }), "utf8");
      await writeFile(path.join(fx.projectRoot, ".aof", "aof.config.json"), `${JSON.stringify({ name: "fixture", work: { dir: "wiki/work" } }, null, 2)}\n`, "utf8");
      const workspace = await defaultWorkspace.work.loadWorkspace(fx.projectRoot);
      const error = await aof.invoke("work:status", { ref: "06", status: "done" }, { workspace }).then(() => assert.fail("expected a refusal"), (refused) => refused);
      assert.equal(error.code, "plan-step-missing", error.message);
      assert.match(error.message, /joint gate/u);
      assert.match(error.message, /range 05-06/u);
    }],
    ["--autonomous does not settle a joint gate", async (fx, dirs, runner, registry, first, decided) => {
      assert.equal(first.range.state, "waiting", "the ask is posted to the operator");
      assert.equal(decided.length, 0, "no session decides it");
    }, { autonomous: true }],
  ].map(([label, check, flags = {}]) => ({
    name: `${T03} ${label}`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = { "05": { dir: await addDriver(fx, { number: "05", type: "milestone" }), type: "milestone" }, "06": { dir: await addDriver(fx, { number: "06", type: "milestone" }), type: "milestone" } };
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx);
      const decided = [];
      const first = await startRange(fx, registry, runner, { ref: "05-06", jointGate: true, ...flags }, { rangeDecider: async (call) => decided.push(call) });
      await check(fx, dirs, runner, registry, first, decided);
    }),
  })),

  // ---- review close (229/04): the paths the first round's stand-ins did not reach ---------------------
  {
    name: `${T02} · an answer that is not Go or No-go is asked again, and the next answer decides`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" }, "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" } };
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx);
      await startRange(fx, registry, runner, { ref: "04-05" });
      await answer(fx, "05", "yes");
      const again = await startRange(fx, registry, runner, { ref: "04-05" });
      assert.equal(again.range.state, "waiting");
      assert.match(again.range.waitingOn[0].question, /^"yes" is not Go or No-go\. Build 05 after spike 04\?/u);
      await answer(fx, "05", "Go");
      assert.equal((await startRange(fx, registry, runner, { ref: "04-05" })).range.state, "done");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04", "05"]);
    }),
  },
  {
    name: `${T02} · No-go leaves unstarted only what depends on the spike, not a member ordered after it for coupling`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = {
        "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" },
        "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" },
        "06": { dir: await addDriver(fx, { number: "06", type: "milestone" }), type: "milestone" },
      };
      const node = (id, kind, after, reason, extra = {}) => ({ id, kind, ...extra, after, source: "assessment", reason });
      await writeRangePlan({ workDir: fx.workDir, range: "04-06" }, { schema: 1, item: "04-06", type: "range", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, members: ["04", "05", "06"],
        nodes: [node("04", "item", [], null, { ref: "04" }), node("decision-04", "decision", ["04"], "05 depends on spike 04", { ref: "04" }), node("05", "item", ["decision-04"], "05 depends on 04", { ref: "05" }), node("06", "item", ["05"], "coupling unknown: 06 has no declared files", { ref: "06" })] });
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx);
      await startRange(fx, registry, runner, { ref: "04-06" });
      await answer(fx, "05", "No-go");
      const state = await startRange(fx, registry, runner, { ref: "04-06" });
      assert.equal(state.range.state, "done");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04", "06"], "06 runs: it was ordered after 05 for coupling, and does not depend on the spike");
      assert.deepEqual(state.range.notBuilt.map((entry) => entry.ref), ["05"]);
    }),
  },
  {
    name: `${T03} · --joint-gate on a range that already holds a plan adds the gate before anything runs`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = { "05": { dir: await addDriver(fx, { number: "05", type: "milestone" }), type: "milestone" }, "06": { dir: await addDriver(fx, { number: "06", type: "milestone" }), type: "milestone" } };
      await aof.invoke("work:assess", { ref: "05-06" }, fx.ctx);
      const runner = memberRunner(dirs);
      const state = await startRange(fx, codeReviewRegistry(fx), runner, { ref: "05-06", jointGate: true });
      assert.equal(state.range.state, "waiting");
      assert.deepEqual(state.range.waitingOn.map((ask) => ask.question), ["Approve 05 and 06 together?"]);
      assert.ok(runner.calls.every((call) => call.holdVerify === true), "no member is verified before the gate");
    }),
  },
  {
    name: `${T01} · each member runs in its own worktree lane, with its plan and the range's folder carried in and put back`,
    run: () => withFixture({}, async (fx) => {
      const dirs = {};
      for (const number of ["04", "05", "06"]) dirs[number] = { dir: await addDriver(fx, { number, type: "milestone" }), type: "milestone" };
      for (const number of ["04", "05", "06"]) await aof.invoke("work:assess", { ref: number }, fx.ctx);
      const item = (ref) => ({ id: ref, kind: "item", ref, after: [], source: "assessment", reason: null });
      await writeRangePlan({ workDir: fx.workDir, range: "04-06" }, { schema: 1, item: "04-06", type: "range", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, members: ["04", "05", "06"],
        nodes: [item("04"), item("05"), item("06"), { id: "join", kind: "join", after: ["04", "05", "06"], source: "assessment", reason: "the range ends when every branch has" }] });
      const lanes = [];
      let live = 0;
      let peak = 0;
      const registry = codeReviewRegistry(fx, { overrides: {
        "work:dispatch": async (input) => {
          if (input.list === true) return { action: "list", bound: 2, lanes: [] };
          if (input.cleanup === true) return { outcome: "removed" };
          const worktree = path.join(fx.projectRoot, ".lanes", input.ref);
          await mkdir(worktree, { recursive: true });
          return { action: "open", ref: input.ref, worktree };
        },
      } });
      const runner = createLaneItemRunner({
        invokeRegistered: registry,
        ctx: fx.ctx,
        rangeFolder: path.join(fx.workDir, "execution", "04-06"),
        resolveItemExact: async (_ctx, ref) => ({ ref, type: "milestone", dir: dirs[ref].dir, status: await statusAt(dirs[ref].dir, "milestone") }),
        spawnLoop: async ({ ref, lane, args }) => {
          live += 1;
          peak = Math.max(peak, live);
          const carried = path.join(lane, path.relative(fx.projectRoot, dirs[ref].dir), "execution", "plan.json");
          lanes.push({ ref, lane, args, planCarried: existsSync(carried), rangeCarried: existsSync(path.join(lane, "wiki", "work", "execution", "04-06", "plan.json")) });
          await new Promise((resolve) => setTimeout(resolve, 20));
          await setStatus(dirs[ref].dir, "milestone", "done");
          live -= 1;
          return { outcome: "exited", exitCode: 0 };
        },
        commitLane: async () => ({ committed: true }),
        mergeHome: async () => ({ outcome: "merged" }),
      });
      const state = await startRange(fx, registry, runner, { ref: "04-06" });
      assert.equal(state.range.state, "done");
      assert.equal(new Set(lanes.map((entry) => entry.lane)).size, 3, "each member in a worktree of its own");
      assert.equal(peak, 2, "no more than the bound at once");
      assert.ok(lanes.every((entry) => entry.planCarried && entry.rangeCarried), "the member's plan and the range's folder are in the lane while its loop runs");
      for (const entry of lanes) assert.equal(existsSync(path.join(entry.lane, "wiki")), true) || assert.equal(existsSync(path.join(entry.lane, path.relative(fx.projectRoot, dirs[entry.ref].dir), "execution", "plan.json")), false, "and put back before the lane is committed");
    }),
  },
  {
    name: `${T03} E13 · --hold-verify stops a member's own loop at built-and-reviewed: no verify session starts`,
    run: () => withFixture({}, async (fx) => {
      const other = await addStory(fx);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry, { holdVerify: true });
      assert.equal(registry.of("work:drive-verify").length, 0, "no verify session starts");
      assert.deepEqual(registry.of("work:drive-build").map((call) => call.ref), ["03/01", other.ref], "every story is built, not only the first");
      assert.equal(state.act.act, "done");
      assert.equal(await storyStatus(fx), "in-review", "held at built-and-reviewed");
      const next = await aof.invoke("work:next", { scope: "03", throughReview: true }, fx.ctx);
      assert.equal(next.state, "done", "the range reads the member as built and reviewed");
    }),
  },
  {
    name: `${T02} E14 · the deciding session is the assess session, typed with --autonomous and --decide <spike>`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dry = await aof.invoke("work:drive-assess", { ref: "03", autonomous: true, decide: "04", dryRun: true }, fx.ctx);
      assert.match(dry.command, /^\/aof:assess 03 --autonomous --decide 04$/u);
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" }, "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" } };
      const asked = [];
      const registry = codeReviewRegistry(fx, { overrides: {
        "work:drive-assess": async (input) => {
          asked.push(input);
          await writeFile(path.join(dirs["05"].dir, "DECISIONS.md"), `# Decisions\n\n## D1 · Build 05 after spike 04?\n\n- **Decision:** No-go — the Finding says otherwise.\n- **Evidence:** 04 SPIKE.md#finding\n`, "utf8");
          return { outcome: "done" };
        },
      } });
      const state = await startRange(fx, registry, memberRunner(dirs), { ref: "04-05", autonomous: true });
      assert.deepEqual(asked.filter((input) => input.decide != null).map((input) => [input.ref, input.autonomous, input.decide]), [["05", true, "04"]], "one assess session decides 05 after spike 04");
      assert.deepEqual(state.range.notBuilt.map((entry) => entry.ref), ["05"], "and the range follows its No-go");
    }),
  },

  {
    name: `${T02} E12 · No-go leaves unstarted every member that depends on the spike's dependent, down the chain`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      const dirs = {
        "04": { dir: await addDriver(fx, { number: "04", type: "spike", body: FINDING }), type: "spike" },
        "05": { dir: await addDriver(fx, { number: "05", type: "milestone", depends: ["04"] }), type: "milestone" },
        "06": { dir: await addDriver(fx, { number: "06", type: "milestone", depends: ["05"] }), type: "milestone" },
      };
      const runner = memberRunner(dirs);
      const registry = codeReviewRegistry(fx);
      await startRange(fx, registry, runner, { ref: "04-06" });
      await answer(fx, "05", "No-go");
      const state = await startRange(fx, registry, runner, { ref: "04-06" });
      assert.equal(state.range.state, "done");
      assert.deepEqual(runner.calls.map((call) => call.ref), ["04"]);
      assert.deepEqual(state.range.notBuilt.map((entry) => entry.ref).sort(), ["05", "06"]);
    }),
  },
  {
    name: `${T00} E5 · --hand-off refuses a range and a run flag the supervisor's start would drop`,
    run: () => withFixture({}, async (fx) => {
      fx.workspace.config.name = "fixture";
      await addDriver(fx, { number: "04", type: "milestone" });
      for (const input of [{ ref: "03-04", handOff: true }, { ref: "03", handOff: true, autonomous: true }]) {
        await assert.rejects(run(fx, codeReviewRegistry(fx), input), { code: "start-hand-off-unsupported" });
      }
    }),
  },
  {
    name: `${T00} outline · a model for one phase is not reported as every phase's`,
    run: () => withFixture({}, async (fx) => {
      const text = start.cli.render(await run(fx, codeReviewRegistry(fx), { ref: "03", dryRun: true, model: ["verify=opus"] }));
      assert.doesNotMatch(text, /every phase on/u);
    }),
  },
  // ---- 229 verify, F-01 and F-02: a member's loop in its lane, against the spawn seam's own bound ----------------
  {
    name: `${T01} @bug F-01 · a member's fuse is sized from its plan, never the spawn seam's one-minute default`,
    run: () => {
      const bounds = { startToCloseMs: 30 * 60_000, startupGraceMs: 5 * 60_000, scheduleToCloseMs: 2 * 3_600_000 };
      const drive = 35 * 60_000;
      const quiet = { bounds, repair: false, waitsOnAsks: false };
      const chore = memberLoopFuseMs({ steps: ["build", "verify"], caps: { build: 3, verify: 3 }, ...quiet });
      assert.equal(chore, 3 * drive + 3 * 2 * drive, "build once, verify for the story and the item, three attempts each");
      assert.ok(chore > DEFAULT_DEADLINE_MS, "far past the seam's default");
      assert.equal(memberLoopFuseMs({ steps: ["build", "verify"], caps: { build: 3, verify: 3 }, bounds, repair: true, waitsOnAsks: false }), 2 * chore, "a repair session per drive doubles it");
      assert.equal(memberLoopFuseMs({ steps: ["build"], caps: { build: 1 }, bounds, repair: false, waitsOnAsks: true }), drive + bounds.scheduleToCloseMs, "a drive that may ask waits its ask's bound too");
      assert.equal(memberLoopFuseMs({ steps: ["build"], caps: { build: 2 }, stories: 4, ...quiet }), 4 * 2 * drive, "a story step runs once per story");
      assert.equal(memberLoopFuseMs({ steps: ["refine"], caps: { refine: 1 }, stories: 4, ...quiet }), 4 * drive, "refine is driven per story");
      assert.equal(memberLoopFuseMs({ steps: ["code-review"], caps: { review: 2 }, ...quiet }), 2 * 2 * drive, "a review round may send a fix back to build");
      assert.equal(memberLoopFuseMs({ steps: ["build"], caps: {}, cap: 3, ...quiet }), 3 * drive, "a step with no budget counts at the loop's ceiling");
      assert.equal(memberLoopFuseMs({ steps: ["approve", "build"], caps: { build: 1 }, ...quiet }), bounds.scheduleToCloseMs + drive, "an approval waits its ask's bound");
      assert.equal(memberLoopFuseMs({ steps: ["build"], caps: { build: 10_000 }, stories: 50, bounds }), MAX_FUSE_MS, "never armed past the timer's ceiling");
    },
  },
  {
    name: `${T01} @bug F-01 · the lane runner bounds a member's loop by its fuse, and a lane cut off or ended in an error is not committed or merged home`,
    run: () => withFixture({}, async (fx) => {
      const dir = await addDriver(fx, { number: "04", type: "chore" });
      await aof.invoke("work:assess", { ref: "04" }, fx.ctx);
      const registry = codeReviewRegistry(fx, { overrides: {
        "work:dispatch": async (input) => {
          if (input.cleanup === true) return { outcome: "removed" };
          const worktree = path.join(fx.projectRoot, ".lanes", input.ref);
          await mkdir(worktree, { recursive: true });
          return { action: "open", ref: input.ref, worktree };
        },
      } });
      const spawned = [];
      const homeward = [];
      const runnerFor = (child) => createLaneItemRunner({
        invokeRegistered: registry,
        ctx: fx.ctx,
        readPlan,
        resolveItemExact: async (_ctx, ref) => ({ ref, type: "chore", dir, status: await statusAt(dir, "chore") }),
        spawnLoop: async (call) => {
          spawned.push(call);
          return child;
        },
        commitLane: async (_lane, ref) => homeward.push(`commit ${ref}`),
        mergeHome: async (ref) => (homeward.push(`merge ${ref}`), { outcome: "merged" }),
      });
      const cut = await runnerFor({ outcome: "timeout", exitCode: null, stderrTail: [] })("04");
      assert.ok(spawned[0].deadlineMs > DEFAULT_DEADLINE_MS, `the member's loop is given its fuse (${spawned[0].deadlineMs} ms), not the seam's default`);
      assert.equal(cut.halt.stop, "lane-loop-timeout");
      assert.equal(cut.halt.lane, cut.lane, "the halt names the lane it kept");
      const failed = await runnerFor({ outcome: "exited", exitCode: 1, stderrTail: ["aof: --reclaim only means something on a resume."] })("04");
      assert.equal(failed.halt.stop, "lane-loop-failed");
      assert.match(failed.halt.remedy, /--reclaim only means something on a resume\. The lane is kept at /u, "the child's own words are the cause");
      assert.deepEqual(homeward, [], "nothing in a lane cut off or ended in an error comes home");
      await runnerFor({ outcome: "exited", exitCode: 0, stderrTail: [] })("04");
      assert.deepEqual(homeward, ["commit 04", "merge 04"], "a loop that ended on its own comes home");
    }),
  },
  {
    name: `${T01} @bug F-02 · a member loop's own halt in its lane reaches the range's answer and its line, remedy included`,
    run: () => withFixture({}, async (fx) => {
      const dirs = { "04": { dir: await addDriver(fx, { number: "04", type: "chore" }), type: "chore" } };
      await aof.invoke("work:assess", { ref: "04" }, fx.ctx);
      const registry = codeReviewRegistry(fx, { overrides: {
        "work:dispatch": async (input) => {
          if (input.list === true) return { action: "list", bound: 1, lanes: [] };
          if (input.cleanup === true) return { outcome: "removed" };
          const worktree = path.join(fx.projectRoot, ".lanes", input.ref);
          await mkdir(worktree, { recursive: true });
          return { action: "open", ref: input.ref, worktree };
        },
      } });
      // The loop document's act is shaped without its remedy; the raw act the loop ended on carries it.
      const shaped = { act: "halt", ref: "04", stop: "run-not-retryable", producer: "run-store:not-retryable" };
      const raw = { ...shaped, remedy: "Run `aof work auto-approve --trust` here." };
      const runner = createLaneItemRunner({
        invokeRegistered: registry,
        ctx: fx.ctx,
        readPlan,
        resolveItemExact: async (_ctx, ref) => ({ ref, type: "chore", dir: dirs[ref].dir, status: await statusAt(dirs[ref].dir, "chore") }),
        // The child's side of the channel, as the loop's launch does it: the file its env names, the raw act's remedy.
        spawnLoop: async ({ env }) => {
          await writeMemberResult(env[MEMBER_RESULT_ENV], { act: shaped }, raw);
          return { outcome: "exited", exitCode: 0, stderrTail: [] };
        },
        commitLane: async () => ({ committed: true }),
        mergeHome: async () => ({ outcome: "merged" }),
      });
      const state = await startRange(fx, registry, runner, { ref: "04-04" });
      assert.equal(state.act.stop, "item-not-finished");
      assert.deepEqual(state.act.loop, raw, "the JSON answer carries the member's own halt under loop");
      assert.match(start.cli.render(state), /range halted on item-not-finished at 04\. 04 halted on run-not-retryable\. Run `aof work auto-approve --trust` here\./u);
    }),
  },
  {
    name: `${T00} @bug F-01 · the judgement child and every member loop are spawned with a bound of their own`,
    run: async () => {
      const binding = await readFile(new URL("../../../packages/core/src/application/bindings/commands/start.mjs", import.meta.url), "utf8");
      const calls = [...binding.matchAll(/spawnStartChild\(\{[^\n]*\}\)/gu)].map((match) => match[0]);
      assert.equal(calls.length, 2, "the judgement child and the member loop");
      for (const call of calls) assert.match(call, /deadlineMs/u, `${call.slice(0, 60)}… names its bound`);
      assert.match(binding, /deadlineMs: bounds\.startToCloseMs \+ bounds\.startupGraceMs/u, "the judgement session has a drive's bound");
      assert.match(binding, /hasLoopOn\(await loadWorkspace\(lane\), ref\)/u, "a resume reads the lane's runs");
      const loop = await readFile(new URL("../../../packages/work-loop/src/commands/loop.mjs", import.meta.url), "utf8");
      assert.match(loop, /delete process\.env\[MEMBER_RESULT_ENV\];/u, "the launch takes the file's name out of what it passes on");
      assert.match(loop, /\.then\(\(state\) => writeMemberResult\(resultFile, state, rawAct\)\);/u, "and hands its final act back, remedy included");
    },
  },
];
