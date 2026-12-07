import assert from "node:assert/strict";
import { defaultApplication as app } from "aof/default-application";
import { defaultSessionDriver as services } from "aof/session-services";
import { buildLoopDeclaration, readLoopDeclaration, resolveLoopResume } from "@aof/work-loop/engine";
import { createChildDrive } from "@aof/work-loop/child-drive";

export async function childArgv(phase, flags = {}) {
  let argv;
  const child = createChildDrive({
    getRuntimeRoot: assert.fail, isPackaged: () => true, getCliEntry: assert.fail,
    async runBounded({ args }) {
      argv = args;
      return { stdout: "{}", stderr: "", exitCode: 0 };
    },
  });
  await child.spawnLaneDrive({ phase, ref: "213/00", lane: "fixture", runId: "r1", ...flags });
  return argv;
}

export const loopAutonomousFlagTests = [{
  name: "213/04 the loop serializes only an enabled flag and resume inherits or enables it",
  run() {
    const base = { scope: "213", id: "loop:autonomous-cascade", loopRunId: "test", phase: "continue", level: "L2", cap: 3, cycle: 1, startedAt: "2026-11-29T10:00:00Z" };
    const loop = app.getCommand("work:loop");
    assert.equal(loop.cli.spec.flags.autonomous.type, "boolean");
    assert.equal(loop.cli.argv(["213"], { autonomous: true }).autonomous, true);
    for (const initial of [false, true]) {
      const declaration = buildLoopDeclaration({ ...base, autonomous: initial });
      assert.equal(Object.hasOwn(declaration, "autonomous"), initial);
      const records = JSON.parse(JSON.stringify([{ brief: { loop: declaration } }]));
      assert.equal(readLoopDeclaration(records).autonomous === true, initial);
      for (const flags of [{}, { autonomous: true }]) {
        const resumed = resolveLoopResume({ scope: "213", runs: records, ...flags });
        assert.equal(resumed.autonomous === true, initial || flags.autonomous === true);
      }
    }
  },
}, {
  name: "213/04 an autonomous child receives the flag after the cascade; unsupported drive phases refuse before lookup",
  async run() {
    const phaseCommand = app.loop.commandTools.drive.phaseCommand;
    for (const [phase, mode, all, expected] of [
      ["continue", "solo", false, "/aof:continue 213/00 --solo --autonomous"],
      ["continue", "orchestrated", false, "/aof:continue 213/00 --orchestrated --autonomous"],
      ["refine", "solo", true, "/aof:refine 213/00 --solo --all --autonomous"],
      ["verify", null, false, "/aof:verify 213/00 --autonomous"],
    ]) {
      assert.equal(phaseCommand(phase, "213/00", mode, { all, autonomous: true }), expected);
      const args = await childArgv(phase, { all, autonomous: true });
      assert.deepEqual(args.slice(6), [...(all ? ["--all"] : []), "--autonomous", "--json"]);
    }
    // 222/01 — a review in an autonomous loop is accepted (it decides nothing and carries no flag
    // into its session); a repair still refuses the flag at the door.
    await assert.rejects(app.getCommand("work:drive-repair").run({ ref: "missing", autonomous: true }, {}), { code: "drive-autonomous-phase" });
  },
}, {
  name: "213/04 the autonomous launch retains both sentinels and names exactly when to ask",
  run() {
    const driver = services.agentSessionDriver;
    const options = { which: () => "/fixture/claude", env: {}, autonomous: true };
    const { args } = driver.resolveInteractiveDriverLaunch("claude", options);
    assert.equal(args.filter(a => a === "--append-system-prompt").length, 1);
    const text = args[args.indexOf("--append-system-prompt") + 1];
    for (const term of ["completely blocked", "credential", "contradiction", "cannot", "be undone", "@uat",
      "operator-owned", "DECISIONS.md", "Decision needed:", "Options:", "I would pick:", "What the answer changes:",
      driver.NEEDS_INPUT_SENTINEL, driver.DIRECTIVE_COMPLETE_INSTRUCTION]) assert.ok(text.includes(term), term);
    assert.match(text, /When sign-off alone remains, the verify directive is complete/u);
    assert.match(text, /Never call AskUserQuestion except at the end stop, for a question that completely blocks\./u);
    assert.match(text, /Open a session question only for a separate\s+blocker/u);
    assert.ok(!text.includes(driver.NEEDS_INPUT_INSTRUCTION));
  },
}];
