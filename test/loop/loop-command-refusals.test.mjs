// 213/ADR-001 supersedes the cascade field in 143/01.
import { defaultApplication as _aofApplication } from "aof/default-application";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const loopCommand = _aofApplication.getCommand("work:loop");
const lifecycleVerb = (id) => _aofApplication.getCommand(id);const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
const resolveItemExact = _aofApplication.work.commandTools.resolve.resolveItemExact;
const readRuns = _aofApplication.execution.runs.readRuns;
import { buildLoopDeclaration, isWholeItemCascade, readLoopDeclaration, resolveLoopResume, sessionLendFor } from "../../packages/work-loop/src/engine.mjs";
import { decisionAdmission, decisionSubject } from "@aof/work/plan-store";
import { resolveSessionTable } from "@aof/execution/session-model";
import { DECLARATION_L1, cancellableDriver, completingDriver, loopFixture, treeFiles, writeDeclarationRun } from "./loop-command-probe.test.mjs";
import * as execution from "@aof/execution/runtime-selection";
import * as sessions from "@aof/execution/session-model";
import { phaseChoiceOf } from "@aof/contracts/loop-bounds";
import { createRuntimeInvocation } from "../../packages/work-loop/src/commands/runtime-invocation.mjs";

async function refusal(fn, code) {
  await assert.rejects(fn, (error) => error?.code === code);
}

export const loopCommandRefusalTests = [{
  name: "loop command refusals — unsupported scope, inverted range, computed-gated/unknown levels, and invalid cap are inert and coded",
  async run() {
    const fx = await loopFixture();
    try {
      const before = await treeFiles(fx.projectRoot);
      await refusal(() => loopCommand.run({ scope: "03/01" }, fx.ctx), "loop-scope-unsupported");
      await refusal(() => loopCommand.run({ scope: "03-02" }, fx.ctx), "loop-scope-unsupported");
      await refusal(() => loopCommand.run({ scope: "03", level: "L3" }, fx.ctx), "loop-level-gate");
      await refusal(() => loopCommand.run({ scope: "03", level: "L9" }, fx.ctx), "loop-level-unknown");
      await refusal(() => loopCommand.run({ scope: "03", cap: 0 }, fx.ctx), "loop-bound-unresolved");
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "loop command inert L1 — reports hypothetical acts without recording a drive or changing fixture bytes",
  async run() {
    const fx = await loopFixture();
    try {
      const driver = completingDriver(fx);
      const reports = [];
      const beforeFiles = await treeFiles(fx.projectRoot);
      const before = new Map(await Promise.all(beforeFiles.map(async (file) => [file, await readFile(`${fx.projectRoot}/${file}`)])));
      const state = await runLoopBody(
        { scope: "03", level: "L1" },
        { ...fx.ctx, agentSessionDriverOptions: driver.options, report: (line) => reports.push(line) },
      );
      assert.equal(driver.spawnCalls.length, 0);
      assert.deepEqual(Object.keys(state), ["scope", "level", "cap", "loopRunId", "state", "next", "act", "stops", "resumable", "driven", "refine", "sessions"]);
      assert.deepEqual(state.driven, []);
      assert.equal("reports" in state, false);
      assert.ok(reports.length >= 1);
      assert.ok(reports.includes("03/01 — drive build"));
      assert.deepEqual(await treeFiles(fx.projectRoot), beforeFiles);
      for (const [file, bytes] of before) assert.deepEqual(await readFile(`${fx.projectRoot}/${file}`), bytes);
    } finally {
      await fx.cleanup();
    }
  },
}];

// ══════════════ 143/00 — the loop promotes a backlog ref (ADR-001) ══════════════
//
// Folded into this suite rather than a new file: `test/loop` sits at its directory-budget ceiling,
// and a backlog slug is the scope door's subject — the same door the refusals above pin.

const backlogSpec = (slug, depends = null) => `---
type: milestone
number:
slug: ${slug}
title: ${slug}
status: not-started
${depends == null ? "" : `depends: [${depends}]\n`}created: 2026-10-02
updated: 2026-10-02
schema: 1
aofVersion: 0.1.0
---
# ${slug}
`;

// The probe fixture's stream (milestone 03, story 03/01) plus a backlog milestone `widget-sync`
// with no stories, so its first drive is the milestone's break-down refine.
async function backlogFixture({ depends = null } = {}) {
  const fx = await loopFixture();
  const backlogDir = path.join(fx.workDir, "backlog", "milestone_widget-sync");
  await mkdir(backlogDir, { recursive: true });
  await writeFile(path.join(backlogDir, "SPEC.md"), backlogSpec("widget-sync", depends));
  if (depends != null) {
    const otherDir = path.join(fx.workDir, "backlog", `milestone_${depends}`);
    await mkdir(otherDir, { recursive: true });
    await writeFile(path.join(otherDir, "SPEC.md"), backlogSpec(depends));
  }
  return { ...fx, backlogDir, promotedDir: path.join(fx.workDir, "04_milestone_widget-sync") };
}

// Launch the loop body on `input.scope` with a driver that completes every session at once,
// collecting the narration and every directive typed.
async function launch(fx, input) {
  const commands = [];
  const reports = [];
  const driver = completingDriver(fx, { onCommand: (command) => commands.push(command) });
  const state = await runLoopBody(input, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: (line) => reports.push(line) });
  return { state, commands, reports };
}

async function declarationsOn(fx, ref) {
  const item = await resolveItemExact(fx.ctx, ref);
  return (await readRuns(item)).map((run) => run.brief?.loop).filter(Boolean);
}

export const loopCommandBacklogScopeTests = [{
  name: "143/00 task00 — a backlog milestone is promoted and the loop runs at the number it was given",
  async run() {
    const fx = await backlogFixture();
    try {
      const { commands, reports } = await launch(fx, { scope: "widget-sync" });
      assert.equal(existsSync(fx.promotedDir), true, "promoted to 04, appended");
      assert.equal(existsSync(fx.backlogDir), false, "the backlog folder moved");
      assert.match(commands[0], /^\/aof:refine 04(\s|$)/u, "the first drive is the minted number's refine");
      const declarations = await declarationsOn(fx, "04");
      assert.ok(declarations.length >= 1, "the drive's run carries the declaration");
      for (const declaration of declarations) {
        assert.equal(declaration.scope, "04");
        assert.equal(declaration.promotedFrom, "widget-sync");
      }
      const promoted = reports.indexOf("Promoted widget-sync → 04.");
      assert.ok(promoted >= 0, reports.join("\n"));
      const thinking = reports.findIndex((line) => line.startsWith("Sessions:"));
      assert.ok(thinking >= 0 && promoted < thinking, "the promotion line comes before the first drive's narration");
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "143/00 task00 — the scope is resolved before the scope grammar runs: a number or a range promotes nothing",
  async run() {
    for (const scope of ["03", "03-03"]) {
      const fx = await backlogFixture();
      try {
        await launch(fx, { scope });
        assert.equal(existsSync(fx.backlogDir), true, `${scope}: nothing promoted`);
        const declarations = await declarationsOn(fx, "03/01");
        assert.ok(declarations.length >= 1, scope);
        for (const declaration of declarations) assert.equal(declaration.promotedFrom, null, scope);
      } finally {
        await fx.cleanup();
      }
    }
  },
}, {
  name: "143/00 task00 — an unresolved scope and a case-folded slug refuse loop-scope-unsupported, and nothing is written",
  async run() {
    const fx = await backlogFixture();
    try {
      const before = await treeFiles(fx.projectRoot);
      for (const scope of ["nonesuch", "WIDGET-SYNC"]) {
        await refusal(() => launch(fx, { scope }), "loop-scope-unsupported");
        await refusal(() => loopCommand.run({ scope, dryRun: true }, fx.ctx), "loop-scope-unsupported");
      }
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "143/00 task00 — a promote refusal is the loop's refusal, and nothing is minted",
  async run() {
    const fx = await backlogFixture({ depends: "other-idea" });
    try {
      const before = await treeFiles(fx.projectRoot);
      let refused = null;
      await assert.rejects(() => launch(fx, { scope: "widget-sync" }), (error) => {
        refused = error;
        return error?.code === "promote-depends-backlog";
      });
      assert.match(refused.message, /other-idea/u, "the promotion's own message");
      assert.equal(existsSync(fx.backlogDir), true);
      assert.deepEqual(await treeFiles(fx.projectRoot), before, "no run record, no move");
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "143/00 task00 — a declaration built without promotedFrom, or written before 143, reads back usable with null",
  run() {
    // The mesh assignment directive and the trigger declaration hand the loop a numeric scope and
    // no slug, so the declaration their launch builds passes no `promotedFrom`.
    const fresh = buildLoopDeclaration({ loopRunId: "lr", scope: "53", level: "L2", cap: 3, phase: "build", cycle: 1, startedAt: "2026-10-02T00:00:00.000Z", id: "loop:plan-cascade" });
    assert.equal(fresh.promotedFrom, null);
    const { promotedFrom: _absent, ...pre143 } = fresh;
    for (const loop of [fresh, pre143]) {
      const read = readLoopDeclaration([{ runId: "r", createdAt: "2026-10-02T00:00:01.000Z", brief: { loop } }]);
      assert.notEqual(read, null, "usable");
      assert.equal(read.promotedFrom, null);
    }
  },
}, {
  name: "143/00 task00 — the usage and the operator guide name the backlog-slug scope form",
  async run() {
    assert.match(loopCommand.cli.spec.usage, /^aof work loop <driver\|NN-MM\|backlog-slug\|backlog-path> /u);
    const guide = await readFile(new URL("../../docs/acd.md", import.meta.url), "utf8");
    assert.match(guide, /aof work loop <backlog-slug>` promotes/u);
    assert.match(guide, /a later `aof work resume` names that number/u);
  },
}, {
  name: "143/00 task01 — a dry run (and an L1 report) says it would promote, and writes nothing",
  async run() {
    const fx = await backlogFixture();
    try {
      const before = await treeFiles(fx.projectRoot);
      const probe = await loopCommand.run({ scope: "widget-sync", dryRun: true }, fx.ctx);
      assert.equal(probe.wouldPromote, "widget-sync");
      assert.match(loopCommand.cli.render(probe), /Nothing was written/u);
      const l1 = await launch(fx, { scope: "widget-sync", level: "L1" });
      assert.equal(l1.state.wouldPromote, "widget-sync");
      assert.equal(l1.reports.length, 1, "the L1 launch prints its answer: the launch face never renders a return");
      assert.match(l1.reports[0], /^widget-sync — a backlog item: .*Nothing was written.$/u);
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "143/00 task01 — stop, hand-off and resume refuse a backlog slug and name the way to start it (229/05: through aof work stop and aof work resume)",
  async run() {
    const fx = await backlogFixture();
    try {
      const before = await treeFiles(fx.projectRoot);
      // 229/05: the switches left the loop, and with them `refuseBacklogScope` on the stop and the hand-off. The
      // lifecycle verbs refuse a slug in their own words, before reading a record or writing a file: a stop and a
      // hand-off answer the scope refusal, a resume names `aof work start <slug>`; the one door that still reaches the
      // loop body (a resumed launch) keeps the backlog refusal and names `aof work loop <slug>`.
      const doors = [
        ["loop-stop-scope", () => lifecycleVerb("work:stop").run({ ref: "widget-sync" }, fx.ctx)],
        ["loop-hand-off-scope", () => lifecycleVerb("work:resume").run({ ref: "widget-sync", handOff: true }, fx.ctx)],
        ["resume-not-started", () => lifecycleVerb("work:resume").run({ ref: "widget-sync" }, fx.ctx)],
        ["loop-backlog-ref-not-running", () => launch(fx, { scope: "widget-sync", resume: true })],
      ];
      for (const [code, door] of doors) {
        await assert.rejects(door, (error) => {
          if (error?.code !== code) return false;
          if (code === "resume-not-started") return error.message.includes("aof work start widget-sync");
          if (code === "loop-backlog-ref-not-running") return error.message.includes("aof work loop widget-sync");
          return true;
        }, code);
      }
      assert.equal(existsSync(fx.backlogDir), true);
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "143/00 task01 — after the promotion, the resume names the number and promotes nothing again",
  async run() {
    const fx = await backlogFixture();
    try {
      // A cap of 1 halts the first launch after one refine drive, so the resume (at a raised cap) drives again.
      await launch(fx, { scope: "widget-sync", cap: 1 });
      const probe = await loopCommand.run({ scope: "04", resume: true }, fx.ctx);
      assert.equal(probe.resumable.lastDeclaration.promotedFrom, "widget-sync");
      const before = await declarationsOn(fx, "04");
      await launch(fx, { scope: "04", resume: true, cap: 3 });
      const after = await declarationsOn(fx, "04");
      assert.ok(after.length > before.length, `the resume drove (${before.length} → ${after.length} declared runs)`);
      for (const declaration of after.slice(before.length)) assert.equal(declaration.promotedFrom, "widget-sync");
      const promoted = (await readdir(fx.workDir)).filter((name) => name.endsWith("_milestone_widget-sync"));
      assert.deepEqual(promoted, ["04_milestone_widget-sync"]);
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "loop-scope/backlog-path — a path to a backlog item's folder (or its record doc) is the item, so the loop promotes it",
  async run() {
    const fx = await backlogFixture();
    try {
      // Windows-typed and relative to the shell, as an operator types it; plus the absolute record doc.
      const typed = path.relative(process.cwd(), fx.backlogDir).replaceAll("/", "\\");
      const probe = await loopCommand.run({ scope: path.join(fx.backlogDir, "SPEC.md"), dryRun: true }, fx.ctx);
      assert.equal(probe.wouldPromote, "widget-sync");
      const { commands } = await launch(fx, { scope: typed });
      assert.equal(existsSync(fx.promotedDir), true, "promoted to 04");
      assert.match(commands[0], /^\/aof:refine 04(\s|$)/u);
      for (const declaration of await declarationsOn(fx, "04")) assert.equal(declaration.promotedFrom, "widget-sync");
    } finally {
      await fx.cleanup();
    }
  },
}, {
  name: "loop-scope/backlog-path — a path naming no item's folder (the backlog root, a missing folder) refuses, and nothing is written",
  async run() {
    const fx = await backlogFixture();
    try {
      const before = await treeFiles(fx.projectRoot);
      for (const scope of [path.dirname(fx.backlogDir), path.join(path.dirname(fx.backlogDir), "milestone_nonesuch")]) {
        await refusal(() => launch(fx, { scope }), "loop-scope-unsupported");
        await refusal(() => loopCommand.run({ scope, dryRun: true }, fx.ctx), "loop-scope-unsupported");
      }
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally {
      await fx.cleanup();
    }
  },
}];

// ══════════════ 143/01 — the refine scope's one flag (ADR-002 §2, §3) ══════════════
//
// Folded here for the reason the backlog cases are: `test/loop` is at its budget ceiling, and the
// flag is the scope door's own vocabulary guard, beside the refusals above.

export const loopCommandRefineScopeTests = [
  ...[
    [undefined, undefined, "per-story"],
    ["whole-item", undefined, "whole-item"],
    ["whole-item", "per-story", "per-story"],
    [undefined, "whole-item", "whole-item"],
    // 2026-11-29 — the alias, from config and from the flag, answers the one member.
    ["whole_item", undefined, "whole-item"],
    [undefined, "whole_item", "whole-item"],
  ].map(([configured, flag, resolved]) => ({
    name: `143/01 task00 work.loop.refine ${configured ?? "unset"}, --refine ${flag ?? "absent"} → the probe's refine is ${resolved}`,
    async run() {
      const fx = await loopFixture();
      try {
        if (configured !== undefined) fx.workspace.config.work.loop = { refine: configured };
        const probe = await loopCommand.run({ scope: "03", dryRun: true, ...(flag === undefined ? {} : { refine: flag }) }, fx.ctx);
        assert.equal(probe.refine, resolved);
        assert.equal(Object.keys(probe)[10], "refine", "the eleventh key, after driven");
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/01 task00 --refine all refuses loop-refine-unknown, naming both members, before any read",
    async run() {
      const fx = await loopFixture();
      try {
        const before = await treeFiles(fx.projectRoot);
        let reads = 0;
        const ctx = { ...fx.ctx, invokeRegistered: async () => { reads += 1; throw new Error("no read may happen"); } };
        for (const door of [() => loopCommand.run({ scope: "03", dryRun: true, refine: "all" }, ctx), () => runLoopBody({ scope: "03", refine: "all" }, ctx)]) {
          await assert.rejects(door, (error) => error?.code === "loop-refine-unknown" && error.message.includes("per-story") && error.message.includes("whole-item"));
        }
        assert.equal(reads, 0, "refused before any registered read");
        assert.deepEqual(await treeFiles(fx.projectRoot), before);
      } finally {
        await fx.cleanup();
      }
    },
  },
  ...[
    ["whole-item", undefined, "whole-item"],
    ["whole-item", "per-story", "per-story"],
    [undefined, undefined, "per-story"],
    [undefined, "whole-item", "whole-item"],
  ].map(([recorded, flag, resolved]) => ({
    name: `143/01 task00 a declaration with refine ${recorded ?? "absent (pre-143)"}, resumed ${flag === undefined ? "with --resume alone" : `with --refine ${flag}`} → ${resolved}`,
    async run() {
      const fx = await loopFixture();
      try {
        const declaration = { loopRunId: "L1", scope: "03", level: "L2", cap: 3, phase: "build", cycle: 1, startedAt: "2026-10-02T11:00:00.000Z", id: "loop:plan-cascade", supervised: false, ...(recorded === undefined ? {} : { refine: recorded }) };
        const { item } = await writeDeclarationRun(fx, { declaration, state: "done", at: "2026-10-02T11:00:00.000Z" });
        // The probe answers the mode the resumed walk would declare.
        const probe = await loopCommand.run({ scope: "03", resume: true, ...(flag === undefined ? {} : { refine: flag }) }, fx.ctx);
        assert.equal(probe.refine, resolved);
        // …and the resumed walk declares it on the runs it mints.
        const before = (await readRuns(item)).length;
        await launch(fx, { scope: "03", resume: true, ...(flag === undefined ? {} : { refine: flag }) });
        const minted = (await readRuns(item)).slice(before).map((run) => run.brief?.loop).filter(Boolean);
        assert.ok(minted.length >= 1, "the resume drove");
        for (const loop of minted) assert.equal(loop.refine, resolved);
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/01 task00 a declaration built without refine reads back usable with null",
    run() {
      const fresh = buildLoopDeclaration({ loopRunId: "lr", scope: "53", level: "L2", cap: 3, phase: "build", cycle: 1, startedAt: "2026-10-02T00:00:00.000Z", id: "loop:plan-cascade" });
      assert.equal(fresh.refine, null);
      const read = readLoopDeclaration([{ runId: "r", createdAt: "2026-10-02T00:00:01.000Z", brief: { loop: fresh } }]);
      assert.notEqual(read, null);
      assert.equal(read.refine, null);
    },
  },
  {
    name: "143/01 task00 the usage and the operator guide name the flag",
    async run() {
      // 2026-11-29 — the usage and the guide name `whole_item`, the spelling that matches `refine_first`.
      assert.match(loopCommand.cli.spec.usage, /\[--refine per-story\|whole_item\]/u);
      assert.deepEqual(loopCommand.cli.argv(["03"], { refine: "whole-item" }), { scope: "03", refine: "whole-item" });
      const guide = await readFile(new URL("../../docs/acd.md", import.meta.url), "utf8");
      assert.match(guide, /`work\.loop\.refine`/u);
      assert.match(guide, /`--refine per-story\|whole_item`/u);
    },
  },
];

// ══════════════ 143/01 review — the wire from a whole-item decision to the drive ══════════════
//
// The engine decision and the drive's composition are pinned apart elsewhere; these walk the loop
// so deleting the lend at either seam turns a case red.
loopCommandRefineScopeTests.push(
  ...[
    ["whole-item", "/aof:refine 04 --solo --all"],
    ["per-story", "/aof:refine 04 --solo"],
  ].map(([refine, command]) => ({
    name: `143/01 review — an in-process walk under ${refine} composes the break-down drive as ${command}`,
    async run() {
      const fx = await backlogFixture();
      try {
        const { commands } = await launch(fx, { scope: "widget-sync", refine, cap: 1 });
        assert.equal(commands[0], command);
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "213/00 a retry of the milestone break-down retains --all",
    async run() {
      const fx = await backlogFixture();
      try {
        const driver = cancellableDriver(fx, { script: [
          { outcome: "failed", failureReason: "timeout" },
          { outcome: "failed", failureReason: "agent_error" },
        ] });
        await runLoopBody({ scope: "widget-sync", refine: "whole-item", cap: 2 },
          { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        assert.deepEqual(driver.typed, ["/aof:refine 04 --solo --all", "/aof:refine 04 --solo --all"]);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "143/01 review — a walk that drives as a child lends all to the break-down drive only",
    async run() {
      for (const [refine, lent] of [["whole-item", true], ["per-story", false]]) {
        const fx = await backlogFixture();
        try {
          const calls = [];
          const spawnPhaseDrive = async (args) => {
            calls.push(args);
            return { outcome: "document", document: { outcome: "done", sessionId: `s-${calls.length}`, settlementContext: {} } };
          };
          await runLoopBody({ scope: "widget-sync", refine, cap: 1 }, { ...fx.ctx, spawnPhaseDrive, report: () => {} });
          assert.ok(calls.length >= 1, `${refine}: the walk drove as a child`);
          assert.equal(calls[0].phase, "refine");
          assert.equal(calls[0].ref, "04");
          assert.equal(calls[0].all === true, lent, `${refine}: all lent ${lent}`);
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
  {
    name: "143/01 review — the decision and a re-entered drive ask one predicate, and the re-entry passes it",
    async run() {
      assert.equal(isWholeItemCascade({ refine: "whole-item", phase: "refine", type: "milestone" }), true);
      for (const facts of [
        { refine: "per-story", phase: "refine", type: "milestone" },
        { refine: "whole-item", phase: "refine", type: "story" },
        { refine: "whole-item", phase: "verify", type: "milestone" },
        { refine: null, phase: "refine", type: "milestone" },
        {},
      ]) assert.equal(isWholeItemCascade(facts), false, JSON.stringify(facts));
      const cycle = await readFile(new URL("../../packages/work-loop/src/cycle.mjs", import.meta.url), "utf8");
      const reentry = cycle.slice(cycle.indexOf("async function reenterPrimaryAsks"));
      assert.match(reentry, /isWholeItemCascade\(\{ refine: declaration\?\.refine, phase, type: item\.type \}\)/u, "the re-entry asks the predicate of the run's own declaration");
      assert.match(reentry, /drivePhase\(\{[^}]*\ball\b[^}]*\}, ctx\)/u, "…and hands it to every re-drive");
    },
  },
);

// ══════════════ 143/03 — the loop runs each phase on the chosen model (ADR-004) ══════════════
//
// Folded here with 143/00's and 143/01's cases: `test/loop` is at its budget ceiling, and the session
// flags are the scope door's vocabulary guards too.

const row = (model, modelSource, effort, effortSource) => ({ model, modelSource, effort, effortSource });
const withSession = (fx, session) => { fx.workspace.config.work.agents = { session }; return fx; };
const firstDeclaration = async (fx, ref = "03/01") => (await declarationsOn(fx, ref))[0];

export const loopCommandSessionTests = [
  // ── task 00 — the loop resolves and records every phase ──
  {
    name: "143/03 task00 the operator's example resolves per phase and is recorded",
    async run() {
      const fx = withSession(await loopFixture(), { effort: { refine: "high", build: "high", verify: "high" } });
      try {
        await launch(fx, { scope: "03", model: ["sonnet:high", "refine=opus:xhigh", "verify=fable:high"], cap: 1 });
        const declaration = await firstDeclaration(fx);
        assert.deepEqual(declaration.sessions, {
          refine: row("opus", "--model", "xhigh", "--model"),
          build: row("sonnet", "--model", "high", "--model"),
          verify: row("fable", "--model", "high", "--model"),
        });
        assert.equal(declaration.thinking, null);
      } finally {
        await fx.cleanup();
      }
    },
  },
  ...[
    [undefined, undefined, {}, row(null, null, "high", "default")],
    ["opus", "medium", {}, row("opus", "config", "medium", "config")],
    ["opus", "medium", { model: ["build=sonnet"] }, row("sonnet", "--model", "medium", "config")],
    ["opus", "medium", { thinking: ["build=max"] }, row("opus", "config", "max", "--thinking")],
    ["opus", undefined, { thinking: ["xhigh"] }, row("opus", "config", "xhigh", "--thinking")],
    [undefined, undefined, { model: ["refine=opus"] }, row(null, null, "high", "default")],
  ].map(([cfgModel, cfgEffort, flags, expected]) => ({
    name: `143/03 task00 continue — config ${cfgModel ?? "unset"}/${cfgEffort ?? "unset"}, ${JSON.stringify(flags)} → ${JSON.stringify(expected)}`,
    async run() {
      const fx = withSession(await loopFixture(), {
        ...(cfgModel === undefined ? {} : { models: { build: cfgModel } }),
        ...(cfgEffort === undefined ? {} : { effort: { build: cfgEffort } }),
      });
      try {
        const probe = await loopCommand.run({ scope: "03", dryRun: true, ...flags }, fx.ctx);
        assert.deepEqual(probe.sessions.build, expected);
        assert.equal(Object.keys(probe).at(-1), "sessions", "the probe carries the table, last");
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/03 task00 an unphased --thinking is still recorded as 141's thinking",
    async run() {
      const fx = await loopFixture();
      try {
        await launch(fx, { scope: "03", thinking: ["extra-high"], cap: 1 });
        const declaration = await firstDeclaration(fx);
        assert.equal(declaration.thinking, "xhigh");
        for (const phase of ["refine", "build", "verify"]) assert.deepEqual(declaration.sessions[phase], row(null, null, "xhigh", "--thinking"), phase);
        // An older caller's single string is still one value.
        const probe = await loopCommand.run({ scope: "03", dryRun: true, thinking: "extra-high" }, fx.ctx);
        assert.equal(probe.sessions.verify.effort, "xhigh");
      } finally {
        await fx.cleanup();
      }
    },
  },
  ...[
    [{ model: ["continue=opus"] }, "session-choice-unknown-phase"],
    [{ model: ["refine=:turbo"] }, "thinking-unknown-level"],
    [{ thinking: ["turbo"] }, "thinking-unknown-level"],
    [{ model: ["verify="] }, "session-choice-empty"],
    [{ model: ["verify=fable:high"], thinking: ["verify=max"] }, "session-choice-conflict"],
  ].map(([flags, code]) => ({
    name: `143/03 task00 ${JSON.stringify(flags)} refuses ${code} at the door — nothing written, nothing spawned`,
    async run() {
      const fx = await loopFixture();
      try {
        const before = await treeFiles(fx.projectRoot);
        const driver = completingDriver(fx);
        let reads = 0;
        const ctx = { ...fx.ctx, agentSessionDriverOptions: driver.options, invokeRegistered: async () => { reads += 1; throw new Error("no read"); } };
        await refusal(() => runLoopBody({ scope: "03", ...flags }, ctx), code);
        await refusal(() => loopCommand.run({ scope: "03", dryRun: true, ...flags }, ctx), code);
        assert.equal(reads, 0, "refused before any registered read");
        assert.equal(driver.spawnCalls.length, 0);
        assert.deepEqual(await treeFiles(fx.projectRoot), before);
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/03 task00 the loop says what each phase runs on before its first drive",
    async run() {
      const fx = withSession(await loopFixture(), { effort: { build: "high" } });
      try {
        const { reports } = await launch(fx, { scope: "03", model: ["refine=opus:xhigh", "verify=fable"], thinking: ["verify=high"], cap: 1 });
        const line = "Sessions: refine opus (--model) at xhigh (--model); build default model at high (config); verify fable (--model) at high (--thinking).";
        assert.ok(reports.includes(line), reports.join("\n"));
        assert.equal(reports.some((each) => each.startsWith("Thinking:")), false, "the Sessions line replaces 141's Thinking line");
        const driving = reports.findIndex((each) => each.startsWith("Driving "));
        assert.ok(driving === -1 || reports.indexOf(line) < driving, "before the first drive");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "143/03 task00 a declaration built without sessions reads back usable with null",
    run() {
      const fresh = buildLoopDeclaration({ loopRunId: "lr", scope: "53", level: "L2", cap: 3, phase: "build", cycle: 1, startedAt: "2026-10-02T00:00:00.000Z", id: "loop:plan-cascade" });
      assert.equal(fresh.sessions, null);
      const read = readLoopDeclaration([{ runId: "r", createdAt: "2026-10-02T00:00:01.000Z", brief: { loop: fresh } }]);
      assert.notEqual(read, null);
      assert.equal(read.sessions, null);
    },
  },
  {
    name: "143/03 task00 the usage, the schema text and the operator guide name the flag",
    async run() {
      assert.ok(loopCommand.cli.spec.usage.includes("[--model [PHASE=][MODEL][:EFFORT]]..."));
      assert.ok(loopCommand.cli.spec.usage.includes("[--thinking [PHASE=]LEVEL]..."));
      assert.equal(loopCommand.cli.spec.flags.model.repeatable, true);
      assert.equal(loopCommand.cli.spec.flags.thinking.repeatable, true);
      // The session effort map's description, found by its own opening words rather than a schema path.
      const descriptions = [];
      JSON.parse(await readFile(new URL("../../schemas/aof.schema.json", import.meta.url), "utf8"), (key, value) => { if (key === "description" && typeof value === "string") descriptions.push(value); return value; });
      const effortText = descriptions.find((text) => text.startsWith("Phase -> effort level"));
      assert.ok(effortText, "the session effort description is found");
      assert.match(effortText, /--model/u);
      assert.match(effortText, /--thinking/u);
      const guide = await readFile(new URL("../../docs/acd.md", import.meta.url), "utf8");
      assert.match(guide.replace(/\s+/gu, " "), /aof work loop <ref> --model sonnet:high --model refine=opus:xhigh --model verify=fable:high/u);
    },
  },

  // ── task 01 — each drive runs on its own phase's choice (the walk's seams) ──
  ...[
    ["in-process", false],
    ["as the primary's child drive", true],
  ].map(([seam, child]) => ({
    name: `143/03 task01 --model build=sonnet:low reaches a continue drive ${seam}`,
    async run() {
      const fx = await loopFixture();
      try {
        const calls = [];
        const driver = completingDriver(fx);
        const ctx = { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} };
        if (child) ctx.spawnPhaseDrive = async (args) => { calls.push(args); return { outcome: "document", document: { outcome: "done", sessionId: `s-${calls.length}`, settlementContext: {} } }; };
        await runLoopBody({ scope: "03", model: ["build=sonnet:low"], cap: 1 }, ctx);
        if (child) {
          assert.ok(calls.length >= 1);
          assert.equal(calls[0].phase, "build");
          assert.equal(calls[0].model, "sonnet");
          assert.equal(calls[0].thinking, "low");
        } else {
          const args = driver.spawnCalls[0]?.args ?? [];
          assert.deepEqual(args.slice(args.indexOf("--model"), args.indexOf("--model") + 2), ["--model", "sonnet"], args.join(" "));
          assert.deepEqual(args.slice(args.indexOf("--effort"), args.indexOf("--effort") + 2), ["--effort", "low"], args.join(" "));
        }
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/03 task01 with no session flag the loop lends nothing, as in 141",
    async run() {
      const fx = withSession(await loopFixture(), { models: { refine: "opus" } });
      try {
        const calls = [];
        const ctx = { ...fx.ctx, report: () => {}, spawnPhaseDrive: async (args) => { calls.push(args); return { outcome: "document", document: { outcome: "done", sessionId: "s", settlementContext: {} } }; } };
        await runLoopBody({ scope: "03", cap: 1 }, ctx);
        assert.ok(calls.length >= 1);
        for (const call of calls) {
          assert.equal("model" in call, false, `${call.phase}: no model lent`);
          assert.equal("thinking" in call, false, `${call.phase}: no thinking lent`);
        }
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "143/03 task01 a wave lane's child is lent the continue phase's flag parts from its own declaration",
    async run() {
      const wave = await readFile(new URL("../../packages/work-loop/src/wave.mjs", import.meta.url), "utf8");
      assert.match(wave, /\.\.\.sessionLendFor\(declaration, "build"\)/u, "the lane spawn spreads the continue lend");
      const declaration = buildLoopDeclaration({ loopRunId: "lr", scope: "03", level: "L2", cap: 3, phase: "build", cycle: 1, startedAt: "2026-10-02T00:00:00.000Z", id: "loop:plan-cascade", sessions: { build: row("sonnet", "--model", "low", "--model") } });
      assert.deepEqual(sessionLendFor(declaration, "build"), { model: "sonnet", thinking: "low" });
    },
  },

  // ── task 02 — a resume reruns on the recorded choices ──
  ...[
    ["high", {}, row("opus", "--model", "xhigh", "--model"), row(null, null, "high", "config")],
    ["low", {}, row("opus", "--model", "xhigh", "--model"), row(null, null, "low", "config")],
    ["high", { model: ["refine=sonnet"] }, row("sonnet", "--model", "high", "default"), row(null, null, "high", "config")],
    ["high", { thinking: ["max"] }, row(null, null, "max", "--thinking"), row(null, null, "max", "--thinking")],
  ].map(([cfgEffort, flags, refine, cont]) => ({
    name: `143/03 task02 recorded refine opus:xhigh (--model), continue effort now ${cfgEffort}, resumed with ${JSON.stringify(flags)}`,
    async run() {
      const fx = withSession(await loopFixture(), { effort: { build: cfgEffort } });
      try {
        const declaration = { ...DECLARATION_L1, sessions: { refine: row("opus", "--model", "xhigh", "--model"), build: row(null, null, "high", "config"), verify: row(null, null, "high", "default") } };
        const { item } = await writeDeclarationRun(fx, { declaration, state: "done", at: "2026-10-02T11:00:00.000Z" });
        const before = (await readRuns(item)).length;
        await launch(fx, { scope: "03", resume: true, ...flags });
        const minted = (await readRuns(item)).slice(before).map((run) => run.brief?.loop).filter(Boolean);
        assert.ok(minted.length >= 1, "the resume minted a run");
        assert.deepEqual(minted[0].sessions.refine, refine);
        assert.deepEqual(minted[0].sessions.build, cont);
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/03 task02 a resumed refine drive is lent the recorded model and effort",
    run() {
      const recorded = { ...DECLARATION_L1, sessions: { refine: row("opus", "--model", "xhigh", "--model"), build: row(null, null, "high", "config"), verify: row(null, null, "high", "default") } };
      const resumed = resolveLoopResume({ scope: "03", declaration: recorded });
      assert.deepEqual(resumed.sessionChoices, { refine: { model: "opus", modelFlag: "--model", effort: "xhigh", effortFlag: "--model" } });
      const table = resolveSessionTable({}, resumed.sessionChoices);
      const declaration = buildLoopDeclaration({ ...DECLARATION_L1, sessions: table });
      assert.deepEqual(sessionLendFor(declaration, "refine"), { model: "opus", thinking: "xhigh" });
      assert.deepEqual(sessionLendFor(declaration, "build"), {}, "a config part is never lent");
    },
  },
  ...[
    ["xhigh", {}, row(null, null, "xhigh", "--thinking")],
    [null, {}, row(null, null, "high", "default")],
    ["xhigh", { thinking: ["low"] }, row(null, null, "low", "--thinking")],
  ].map(([thinking, flags, expected]) => ({
    name: `143/03 task02 a pre-143 declaration with thinking ${thinking ?? "null"}, resumed with ${JSON.stringify(flags)} → every phase at ${expected.effort} (${expected.effortSource})`,
    async run() {
      const fx = await loopFixture();
      try {
        const { item } = await writeDeclarationRun(fx, { declaration: { ...DECLARATION_L1, thinking }, state: "done", at: "2026-10-02T11:00:00.000Z" });
        const before = (await readRuns(item)).length;
        await launch(fx, { scope: "03", resume: true, ...flags });
        const minted = (await readRuns(item)).slice(before).map((run) => run.brief?.loop).filter(Boolean);
        assert.ok(minted.length >= 1);
        for (const phase of ["refine", "build", "verify"]) assert.deepEqual(minted[0].sessions[phase], expected, phase);
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "143/03 task02 a supervisor relaunch (--resume, no session flag) keeps the operator's verify model",
    run() {
      const launched = resolveSessionTable({}, { verify: { model: "fable", modelFlag: "--model", effort: "high", effortFlag: "--model" } });
      const halted = buildLoopDeclaration({ ...DECLARATION_L1, supervised: true, sessions: launched });
      const resumed = resolveLoopResume({ scope: "03", declaration: readLoopDeclaration([{ runId: "r", createdAt: "2026-10-02T00:00:01.000Z", brief: { loop: halted } }]) });
      const relaunched = buildLoopDeclaration({ ...DECLARATION_L1, supervised: true, sessions: resolveSessionTable({}, resumed.sessionChoices) });
      assert.deepEqual(sessionLendFor(relaunched, "verify"), { model: "fable", thinking: "high" }, "the verify drive launches with --model fable --effort high");
    },
  },
];

loopCommandRefusalTests.push({
  name: "181/02 An unusable rubric is reported before any session starts",
  async run() {
    assert.equal(_aofApplication.work.doctor.CHECK_GROUPS.filter(group => group.name === "rubricConfigurationGroup").length, 1, "rubric configuration is checked once per snapshot");
    const fx = await loopFixture();
    try {
      for (const command of [undefined, null, [], "node test.mjs", [""], ["node", 1]]) {
        fx.workspace.config.work.rubric = { ...(command === undefined ? {} : { command }), report: { path: ".turbo/bdd-results.tap", format: "tap" } };
        assert.equal(_aofApplication.work.commandTools.grade.usableCommand(command), false);
        const findings = await _aofApplication.work.doctor.doctorWork(fx.workDir, fx.workspace.config, "03/01");
        assert.ok(findings.some(f => f.code === "rubric-command-unusable" && f.severity === "error" && f.message.includes("work.rubric.command")), JSON.stringify(findings));
        for (const input of [{ scope: "03", dryRun: true }, { scope: "03", resume: true }, { scope: "03" }, { scope: "03", level: "L3" }]) {
          const driver = completingDriver(fx);
          await assert.rejects(() => loopCommand.run(input, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} }), e => e.code === "rubric-command-unusable" && /work.rubric.command/.test(e.message));
          assert.equal(driver.spawnCalls.length, 0);
        }
        const grade = await _aofApplication.invoke("work:grade", { ref: "03/01", run: true }, fx.ctx);
        assert.equal(grade.grade.verdict, "indeterminate");
        assert.ok(grade.grade.codes.includes("runner-spawn-failed"));
      }
      for (const rubric of [undefined, null, { command: ["node", "test.mjs"] }, { command: ["node", ""] }, { command: [" "] }]) {
        fx.workspace.config.work.rubric = rubric;
        const findings = await _aofApplication.work.doctor.doctorWork(fx.workDir, fx.workspace.config, "03/01");
        assert.ok(findings.every(f => f.code !== "rubric-command-unusable"));
        await loopCommand.run({ scope: "03", dryRun: true }, fx.ctx);
      }
    } finally { await fx.cleanup(); }
  },
});

// ══════════════ 222/00 — code review's own model, effort and runtime (ADR-001) ══════════════
// The per-phase session subject again (143/03 above): the plan, the flags, the record and the resume,
// for the fourth phase. Two doors: the `work:loop` command itself for every Claude-only case, and — for
// the cases that need a Codex catalogue — the loop's own plan resolver (`createRuntimeInvocation`) one
// seam in, with the catalogue supplied: the same resolver the command calls, never a copy of it.
const renderLoopState = _aofApplication.loop.commandTools.loop.renderLoopState;

const SETTINGS = "work.agents.codeReview";
const OFF_LINE = `Code review: off — turn it on in settings with ${SETTINGS}, or for one run with --model code-review=<model>[:<effort>].`;
const withCodeReviewAgents = (fx, value) => { fx.workspace.config.work.agents = value; return fx; };
const probeCodeReview = (fx, input) => loopCommand.run({ scope: "03", dryRun: true, ...input }, fx.ctx);
const parseLoopArgv = (argv) => {
  const parsed = _aofApplication.cli.parseSpecArgv(["03", ...argv], loopCommand.cli.spec, loopCommand.id);
  return loopCommand.cli.argv(parsed._, parsed);
};
async function launchCodeReview(fx, input) {
  // The real loop now hands off two pinned Git trees, even with a scripted reviewer.
  if (!existsSync(path.join(fx.projectRoot, ".git"))) execFileSync("git", ["init", "-q"], { cwd: fx.projectRoot });
  const reports = [];
  const driver = completingDriver(fx);
  const state = await runLoopBody({ scope: "03", cap: 1, ...input }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: (line) => reports.push(line) });
  return { state, reports };
}
async function codeReviewDeclarations(fx) {
  const item = await resolveItemExact(fx.ctx, "03/01");
  return (await readRuns(item)).map((run) => run.brief?.loop).filter(Boolean);
}
const reviewRow = (state) => [state.sessions.review?.model ?? null, state.sessions.review?.effort ?? null];

// The Codex catalogue the plan resolver checks a native choice against, and a resolver that reads it.
const nativeModel = (id, isDefault = false) => ({ id, model: id, isDefault, supportedReasoningEfforts: ["low", "medium", "high", "xhigh"].map((reasoningEffort) => ({ reasoningEffort })) });
const CATALOG = { profile: "codex-app-server-v1", profileVersion: 1, models: [nativeModel("gpt-6.2-sol", true), nativeModel("gpt-6.2-astra")] };
const planResolver = () => createRuntimeInvocation({ ...sessions, ...execution, runtimeSession: { inspectCapabilities: async () => CATALOG }, validateAssets: async () => {} });
const solProject = (codeReview) => ({ work: { agents: { session: { models: { build: "gpt-6.2-sol" }, effort: { build: "medium" } }, ...(codeReview === undefined ? {} : { codeReview }) } } });
async function planCodeReview(config, input = {}, { resume } = {}) {
  const resolver = planResolver();
  const ctx = { workspace: { config, projectRoot: process.cwd() } };
  const resolved = {};
  await resolver.resolveRuntimeInvocation({ input: { ...input, ...(resume ? { resume: true } : {}) }, ctx, resolved, resume: resume ? { lastDeclaration: resume } : {}, sessionRequest: resolver.requestedRuntimeSessions(input, ctx) });
  return resolved;
}
const planChoice = (resolved, phase) => { const entry = phaseChoiceOf(resolved.execution, phase); return [entry.runtime, entry.model, entry.effort]; };

export const loopCommandCodeReviewTests = [
  { name: "230/03 F-41 · a range flag protects later owners without transferring evidence", async run() {
    const fx = await loopFixture();
    try {
      const one = { type: "milestone", ref: "03", dir: fx.milestoneDir };
      const two = { ...one, ref: "04", dir: path.join(fx.workspace.workDir, "04_milestone_next") };
      await mkdir(two.dir, { recursive: true });
      for (const item of [one, two]) await writeFile(path.join(item.dir, "ARCHITECTURE.md"), "## ADR-001 · Scope\n" + item.ref);
      const choice = (await probeCodeReview(fx, { model: ["decision-review=opus"] })).decisionReview;
      const readRuns = async () => [];
      for (const item of [one, two]) {
        await assert.rejects(decisionAdmission(item, { choice, readRuns }), e =>
          e.code === "decision-review-missing" && e.detail.owner === item.ref);
      }
      const gate = await decisionAdmission(two, { readRuns, choice, inspect: true });
      assert.equal(gate.choice.owner, two.ref);
      assert.equal(gate.choice.model, "opus");
      assert.equal(gate.choice.revision, gate.subject.revision);
      assert.notEqual(gate.choice.revision, choice.revision);
      assert.equal(await decisionAdmission(two, { readRuns }), null);
    } finally { await fx.cleanup(); }
  } },
  { name: "230/03 F-42 · restoring an old digest does not restore a skip or clean verdict", async run() {
    const fx = await loopFixture();
    try {
      const item = { type: "milestone", ref: "03", dir: fx.milestoneDir };
      const file = path.join(item.dir, "ARCHITECTURE.md");
      const first = "## ADR-001 · Times\nStart at nine.\n";
      const review = (subject, runId, verdict) => ({ itemRef: item.ref, state: "done", runId,
        brief: { phase: "decision-review", coordinated: true, decisionReview: { ...subject, source: "flag" },
          decisionReviewResult: { ...subject, kind: "decision-review", status: "complete", reviewRunId: runId, verdict } } });
      await writeFile(file, first);
      const a = await decisionSubject(item);
      await writeFile(file, first + "\n## ADR-002 · Days\nWeekdays only.\n");
      const b = await decisionSubject(item);
      await writeFile(file, first);
      const skip = { itemRef: item.ref, runId: "r1", state: "done", brief: { phase: "decision-resolution",
        decisionReview: { ...a, source: "flag" }, decisionProgress: { owner: item.ref, revision: a.revision,
          state: "skipped", reason: "Approved timetable" } } };
      for (const prior of [skip, review(a, "r1", "clean")]) {
        const history = [prior];
        const options = { readRuns: async () => history };
        assert.equal((await decisionAdmission(item, options)).subject.owed, false);
        history.push(review(b, "r2", "findings"));
        await assert.rejects(decisionAdmission(item, options), { code: "decision-review-missing" });
        history.push(review(a, "r3", "clean"));
        assert.equal((await decisionAdmission(item, options)).subject.state, "covered");
      }
    } finally { await fx.cleanup(); }
  } },
  { name: "230/03 task01 E4 E5 · dry starts preview deferred review without writing or discovering a live model", async run() {
    const fx = await loopFixture();
    try {
      const start = lifecycleVerb("work:start");
      const preview = model => start.run({ ref: "03", dryRun: true, model: [model] }, fx.ctx);
      const before = await treeFiles(fx.projectRoot);
      assert.equal((await preview("sonnet")).probe.decisionReview, undefined);
      const once = await preview("decision-review=opus");
      assert.match(start.cli.render(once), /deferred.*--model decision-review.*claude opus.*3 of 3/);
      assert.equal(once.probe.decisionReview.owed, false);
      assert.equal(fx.workspace.config.work.agents, undefined);
      withCodeReviewAgents(fx, { decisionReview: { runtime: "codex" } });
      assert.match(start.cli.render(await preview("sonnet")), /codex default.*pending validation/);
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally { await fx.cleanup(); }
  } },
  { name: "230/03 task01 E6 + task03 E11 · required and configured reviews retain suppression and owner evidence", async run() {
    const fx = await loopFixture();
    try {
      await writeFile(path.join(fx.milestoneDir, "ARCHITECTURE.md"), "## ADR-001 · Shared service\\n\\nA client registers.\\n");
      const model = ["decision-review=opus"];
      const preview = await lifecycleVerb("work:start").run({ ref: "03", model, dryRun: true }, fx.ctx);
      assert.equal(preview.plan.steps[1].step, "decision-review");
      assert.equal(existsSync(path.join(fx.milestoneDir, "execution", "plan.json")), false);
      const flagged = await probeCodeReview(fx, { model });
      assert.equal(flagged.decisionReview.source, "flag");
      assert.equal(flagged.decisionReview.owed, true);
      withCodeReviewAgents(fx, { decisionReview: {}, codeReview: {} });
      assert.equal((await probeCodeReview(fx, { noCodeReview: true })).decisionReview.owed, true);
      const input = parseLoopArgv(["--no-decision-review"]);
      const suppressed = await probeCodeReview(fx, input);
      assert.equal(suppressed.codeReview.on, true);
      assert.equal(suppressed.decisionReview.suppressed, true);
      assert.match(loopCommand.cli.render(suppressed), /outstanding.*suppressed.*without --no-decision-review/);
      const declaration = { ...DECLARATION_L1, decisionReview: suppressed.decisionReview };
      await writeDeclarationRun(fx, { declaration, state: "done" });
      withCodeReviewAgents(fx, {});
      assert.deepEqual((await probeCodeReview(fx, { resume: true })).decisionReview, suppressed.decisionReview);
      const fresh = await probeCodeReview(fx, {});
      assert.equal(fresh.decisionReview.owed, true);
      assert.equal(fresh.decisionReview.suppressed, false);
      withCodeReviewAgents(fx, { decisionReview: {}, codeReview: {} });
      const plan = await lifecycleVerb("work:assess").run({ ref: "03" }, fx.ctx);
      assert.equal(plan.plan.steps[1].step, "decision-review");
      withCodeReviewAgents(fx, {});
      const required = await probeCodeReview(fx, input);
      assert.equal(required.decisionReview.source, "plan");
      assert.equal(required.decisionReview.suppressed, true);
      assert.equal(required.codeReview.on, true);
      const review = required.decisionReview;
      const runs = path.join(fx.milestoneDir, "runs");
      await mkdir(runs, { recursive: true });
      const record = { itemRef: "03", runId: "r7", state: "done",
        brief: { phase: "decision-review", coordinated: true, decisionReviewResult: { ...review, kind: "decision-review",
          status: "complete", reviewRunId: "r7", verdict: "clean" } } };
      for (const invalid of [{ ...record, brief: { ...record.brief, coordinated: undefined } }, { ...record, retryOf: "r6" }]) {
        await writeFile(path.join(runs, "r7.json"), JSON.stringify(invalid));
        const outstanding = await probeCodeReview(fx, {});
        assert.equal(outstanding.decisionReview.owed, true);
        assert.equal(outstanding.decisionReview.used, review.used);
      }
      await writeFile(path.join(runs, "r7.json"), JSON.stringify(record));
      const covered = await probeCodeReview(fx, {});
      assert.equal(covered.decisionReview.owed, false);
      assert.equal(covered.decisionReview.state, "covered");
      await writeFile(path.join(fx.milestoneDir, "ARCHITECTURE.md"), "## ADR-002 · A new choice\\n\\nRegister differently.\\n");
      assert.equal((await probeCodeReview(fx, {})).decisionReview.owed, true);
    } finally { await fx.cleanup(); }
  } },
  { name: "230/03 task01 · conflicting and orphan choices never mint a run", async run() {
    const fx = await loopFixture();
    try {
      const before = await treeFiles(fx.projectRoot);
      for (const option of [{ thinking: "decision-review=high" }, { runtime: "decision-review=codex" }]) {
        await refusal(probeCodeReview(fx, option), "decision-review-off");
        await refusal(probeCodeReview(fx, { ...option, noDecisionReview: true }), "decision-review-conflict");
      }
      await refusal(lifecycleVerb("work:start").run({ ref: "03", model: ["decision-review=opus"], noDecisionReview: true }, fx.ctx), "decision-review-conflict");
      assert.deepEqual(await treeFiles(fx.projectRoot), before);
    } finally { await fx.cleanup(); }
  } },
  // ── task 00 — review has its own effective runtime, model and effort ──
  {
    name: "222/00 task00 E1 · the loop plan shows continue on Sol at medium and code review on Astra at high",
    async run() {
      const resolved = await planCodeReview(solProject({ model: "gpt-6.2-astra", effort: "high" }));
      assert.deepEqual(planChoice(resolved, "build"), ["codex", "gpt-6.2-sol", "medium"]);
      assert.deepEqual(planChoice(resolved, "review"), ["codex", "gpt-6.2-astra", "high"]);
      assert.deepEqual(resolved.codeReview, { on: true, source: "settings" });
      assert.equal(sessions.codeReviewLine(resolved.codeReview, resolved.sessions), `Code review: on (${SETTINGS}) — codex gpt-6.2-astra at high.`);
      assert.match(sessions.sessionTableLine(resolved.sessions), /build gpt-6\.2-sol \(config\) at medium \(config\); verify default model at high \(default\); code-review gpt-6\.2-astra \(config\) at high \(config\)\.$/u);
    },
  },
  {
    name: "222/00 task00 E2 · with only a code-review effort, review shows the same Codex model at high and continue still shows medium",
    async run() {
      const resolved = await planCodeReview(solProject({ effort: "high" }));
      assert.deepEqual(planChoice(resolved, "review"), ["codex", "gpt-6.2-sol", "high"]);
      assert.deepEqual(planChoice(resolved, "build"), ["codex", "gpt-6.2-sol", "medium"]);
      assert.equal(resolved.sessions.review.modelSource, "inherit-build");
    },
  },
  {
    name: "222/00 task00 E3 · a supported Claude review model with no review runtime routes the review to Claude with that model",
    async run() {
      const resolved = await planCodeReview(solProject(undefined), { model: ["code-review=claude-opus-5-5"] });
      assert.deepEqual(planChoice(resolved, "review"), ["claude", "claude-opus-5-5", "medium"]);
      assert.deepEqual(planChoice(resolved, "build"), ["codex", "gpt-6.2-sol", "medium"]);
      assert.equal(resolved.sessions.review.runtime, "claude");
      assert.equal(sessions.codeReviewLine(resolved.codeReview, resolved.sessions), "Code review: on for this run (--model code-review=…) — claude claude-opus-5-5 at medium.");
    },
  },
  {
    name: "222/00 task00 outline · the loop's door refuses an unsupported review effort before a session starts",
    async run() {
      const fx = withCodeReviewAgents(await loopFixture(), { codeReview: { effort: "turbo" } });
      try {
        await assert.rejects(probeCodeReview(fx, {}), (error) => error.code === "unsupported-effort" && error.path === `${SETTINGS}.effort`);
        await assert.rejects(launchCodeReview(fx, {}), (error) => error.code === "unsupported-effort");
        assert.deepEqual(await codeReviewDeclarations(fx), [], "no run was minted");
      } finally { await fx.cleanup(); }
    },
  },

  // ── task 01 — resume the review selection that belongs to the loop ──
  {
    name: "222/00 task01 E4 · a loop that builds on Codex and reviews on Claude resumes with its original Claude review after the project changes its review model",
    async run() {
      const config = solProject({ model: "claude-opus-5-5", effort: "high" });
      const first = await planCodeReview(config);
      assert.deepEqual(planChoice(first, "review"), ["claude", "claude-opus-5-5", "high"]);
      const declaration = { execution: first.execution, codeReview: first.codeReview, sessions: first.sessions };
      config.work.agents.codeReview = { model: "gpt-6.2-astra", effort: "low" };
      const resumed = await planCodeReview(config, {}, { resume: declaration });
      assert.deepEqual(planChoice(resumed, "review"), ["claude", "claude-opus-5-5", "high"]);
      assert.deepEqual(resumed.execution, first.execution);
      assert.deepEqual(resumed.codeReview, { on: true, source: "settings" });
    },
  },
  {
    name: "222/00 task01 E5 · a historical three-phase declaration resumes with review on the recorded Sol at medium, and the record stays as written",
    async run() {
      const historical = execution.resolveExecution(solProject(undefined), { capabilities: { codex: CATALOG } });
      const declaration = { execution: historical, sessions: null };
      const bytes = JSON.stringify(declaration);
      const resumed = await planCodeReview(solProject({ model: "claude-opus-5-5", effort: "xhigh" }), {}, { resume: declaration });
      assert.deepEqual(resumed.codeReview, { on: true, source: "settings" }, "settings turn code review on for a lineage that recorded nothing");
      assert.deepEqual(planChoice(resumed, "review"), ["codex", "gpt-6.2-sol", "medium"], "the recorded continue choice — never the configured review model");
      assert.deepEqual([resumed.sessions.review.model, resumed.sessions.review.effort, resumed.sessions.review.effortSource], ["gpt-6.2-sol", "medium", "inherit-build"]);
      assert.equal(resumed.execution.phases.review, undefined, "the pinned plan is not rewritten");
      assert.equal(JSON.stringify(declaration), bytes);
    },
  },
  ...[
    ["review model", ["--model", "code-review=claude-sonnet-5-5"]],
    ["review effort", ["--thinking", "code-review=low"]],
  ].map(([part, argv]) => ({
    name: `222/00 task01 outline · the loop's resume refuses an override that conflicts with the recorded ${part}`,
    async run() {
      const fx = withCodeReviewAgents(await loopFixture(), { codeReview: { model: "opus", effort: "high" } });
      try {
        await launchCodeReview(fx, {});
        const before = (await codeReviewDeclarations(fx)).length;
        await assert.rejects(loopCommand.run({ ...parseLoopArgv(argv), resume: true, dryRun: true }, fx.ctx), (error) => error.code === "execution-resume-conflict");
        await assert.rejects(launchCodeReview(fx, { ...parseLoopArgv(argv), resume: true }), (error) => error.code === "execution-resume-conflict");
        assert.equal((await codeReviewDeclarations(fx)).length, before, "nothing was launched");
      } finally { await fx.cleanup(); }
    },
  })),
  {
    name: "222/00 task01 outline · the loop's resume refuses an override that conflicts with the recorded review runtime",
    async run() {
      const config = solProject({ model: "claude-opus-5-5", effort: "high" });
      const first = await planCodeReview(config);
      const declaration = { execution: first.execution, codeReview: first.codeReview, sessions: first.sessions };
      await assert.rejects(planCodeReview(config, { runtime: "code-review=codex" }, { resume: declaration }), (error) => error.code === "execution-resume-conflict" && error.path === "--runtime");
      await assert.rejects(planCodeReview(config, { noCodeReview: true }, { resume: declaration }), (error) => error.code === "execution-resume-conflict", "a resume keeps a recorded code review on");
    },
  },

  // ── task 02 — code review runs only when it is turned on ──
  {
    name: "222/00 task02 E6 · settings carrying work.agents.codeReview: {} turn code review on with continue's Sol at medium",
    async run() {
      const resolved = await planCodeReview(solProject({}));
      assert.deepEqual(resolved.codeReview, { on: true, source: "settings" });
      assert.deepEqual(planChoice(resolved, "review"), ["codex", "gpt-6.2-sol", "medium"]);
      const fx = withCodeReviewAgents(await loopFixture(), { session: { models: { build: "opus" }, effort: { build: "medium" } }, codeReview: {} });
      try {
        const state = await probeCodeReview(fx, {});
        assert.deepEqual(state.codeReview, { on: true, source: "settings" });
        assert.deepEqual(reviewRow(state), ["opus", "medium"]);
        assert.equal(Object.keys(state).at(-1), "codeReview", "appended after the sessions table");
      } finally { await fx.cleanup(); }
    },
  },
  {
    name: "222/00 task02 E7 · --model code-review=opus:high turns code review on for that run only",
    async run() {
      const fx = await loopFixture();
      try {
        const input = parseLoopArgv(["--model", "code-review=opus:high"]);
        const state = await probeCodeReview(fx, input);
        assert.deepEqual(state.codeReview, { on: true, source: "flag" });
        assert.deepEqual(reviewRow(state), ["opus", "high"]);
        await launchCodeReview(fx, input);
        const [declaration] = await codeReviewDeclarations(fx);
        assert.deepEqual(declaration.codeReview, { on: true, source: "flag" });
        assert.deepEqual([declaration.execution.phases.review.model, declaration.execution.phases.review.effort], ["opus", "high"]);
        // 228/03 (ADR-004 §2) appends `parent` after the conditional keys.
        assert.deepEqual(Object.keys(declaration).slice(-3), ["codeReview", "execution", "parent"]);
        const next = await probeCodeReview(fx, {});
        assert.equal(next.codeReview, undefined, "the next run, without the flag, has code review off");
        assert.equal(next.sessions.review, undefined);
      } finally { await fx.cleanup(); }
    },
  },
  {
    name: "222/00 task02 E8 · an unqualified --model opus:high sets refine, continue and verify, and code review stays off",
    async run() {
      const fx = await loopFixture();
      try {
        const state = await probeCodeReview(fx, parseLoopArgv(["--model", "opus:high"]));
        for (const phase of ["refine", "build", "verify"]) assert.deepEqual([state.sessions[phase].model, state.sessions[phase].effort], ["opus", "high"], phase);
        assert.equal(state.codeReview, undefined);
        assert.equal(state.sessions.review, undefined);
        assert.ok(renderLoopState(state).endsWith(OFF_LINE), renderLoopState(state));
        await launchCodeReview(fx, parseLoopArgv(["--model", "opus:high"]));
        const [declaration] = await codeReviewDeclarations(fx);
        assert.equal(declaration.codeReview, undefined, "code review off by default records nothing");
        assert.equal(declaration.execution?.phases?.review, undefined);
      } finally { await fx.cleanup(); }
    },
  },
  {
    name: "222/00 task02 E9 · --thinking code-review=high alone is refused before a run is minted, naming --model code-review=…",
    async run() {
      const fx = await loopFixture();
      try {
        const input = parseLoopArgv(["--thinking", "code-review=high"]);
        const refused = (error) => error.code === "code-review-off" && error.message.includes("--model code-review=") && !error.message.includes("(flag)");
        await assert.rejects(probeCodeReview(fx, input), refused);
        await assert.rejects(launchCodeReview(fx, input), refused);
        assert.deepEqual(await codeReviewDeclarations(fx), [], "no run was minted");
        withCodeReviewAgents(fx, { codeReview: {} });
        assert.deepEqual(reviewRow(await probeCodeReview(fx, input)), [null, "high"], "with code review on, the same flag only sets its effort");
      } finally { await fx.cleanup(); }
    },
  },
  {
    name: "222/00 task02 E10 · --no-code-review turns a configured code review off for that run, and a resume keeps it off",
    async run() {
      const fx = withCodeReviewAgents(await loopFixture(), { codeReview: { model: "opus" } });
      try {
        const input = parseLoopArgv(["--no-code-review"]);
        assert.equal(input.noCodeReview, true);
        const state = await probeCodeReview(fx, input);
        assert.deepEqual(state.codeReview, { on: false, source: "flag" });
        assert.equal(state.sessions.review, undefined);
        assert.match(renderLoopState(state), /Code review: off for this run \(--no-code-review\)/u);
        await launchCodeReview(fx, input);
        const [declaration] = await codeReviewDeclarations(fx);
        assert.deepEqual(declaration.codeReview, { on: false, source: "flag" });
        const resumed = await loopCommand.run({ scope: "03", resume: true, dryRun: true }, fx.ctx);
        assert.deepEqual(resumed.codeReview, { on: false, source: "flag" }, "the resume keeps it off while settings still carry the block");
        await assert.rejects(loopCommand.run({ ...parseLoopArgv(["--model", "code-review=opus"]), resume: true, dryRun: true }, fx.ctx), (error) => error.code === "execution-resume-conflict");
        await assert.rejects(probeCodeReview(fx, parseLoopArgv(["--no-code-review", "--model", "code-review=opus"])), (error) => error.code === "code-review-conflict");
      } finally { await fx.cleanup(); }
    },
  },
  ...[
    ["on from settings", { codeReview: { model: "opus", effort: "high" } }, [], `Code review: on (${SETTINGS}) — claude opus at high.`],
    ["on from the flag", {}, ["--model", "code-review=opus:high"], "Code review: on for this run (--model code-review=…) — claude opus at high."],
    ["off", {}, [], OFF_LINE],
  ].map(([state, settings, argv, line]) => ({
    name: `222/00 task02 outline · code review ${state}: the start line and --dry-run say so`,
    async run() {
      const fx = withCodeReviewAgents(await loopFixture(), settings);
      try {
        const dry = renderLoopState(await probeCodeReview(fx, parseLoopArgv(argv)));
        assert.ok(dry.endsWith(` ${line}`), dry);
        const { reports } = await launchCodeReview(fx, parseLoopArgv(argv));
        const sessionsAt = reports.findIndex((entry) => entry.startsWith("Sessions: "));
        assert.ok(sessionsAt >= 0, reports.join("\n"));
        assert.equal(reports[sessionsAt + 1], line, "said once at the start, beside the sessions line");
      } finally { await fx.cleanup(); }
    },
  })),
];
