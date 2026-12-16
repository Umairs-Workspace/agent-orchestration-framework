// Core assembly: construct once per application; collaborators are supplied explicitly.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createLaneItemRunner, createStartCommand } from "@aof/work-loop/commands/start";
import { createLifecycleCommands } from "@aof/work-loop/commands/lifecycle";
import { createRangeRunner } from "@aof/work-loop/range-plan";
import { planDirFor, readPlan, readPlanFile } from "@aof/work/plan-store";
import { loopBoundsFromConfig } from "@aof/contracts/loop-bounds";
import { resolveWorkspaceId } from "@aof/mesh/workspace-identity";
import { meshNodeIdOf } from "@aof/mesh/commands/gate";
import { argvFor } from "@aof/work-loop/argv";

export function assembleCommandsStart({ commandsDriveServices, loopStopServices, commandsLoopServices, commandsResolveServices, loopChildDriveServices, loopAskServices, loopAskRequestServices, workDispatchServices, workServices, provideCommandCore }) {
  // Core composition for work-loop's front door (229/ADR-005): the loop shell's body and launch, the range runner
  // over the plan store's range folder and the loop's ask, and the children through the family's one spawn seam.
  const { loopCommand, runLoopBody } = commandsLoopServices;
  const { resolveItemExact } = commandsResolveServices;
  const { spawnStartChild } = loopChildDriveServices;
  const { askEnvFor } = loopAskServices;
  const { ASK_STATES, loopAsksDir, openAsk, readAsk } = loopAskRequestServices;
  const { commitDispatchLane, mergeDispatchLaneHome } = workDispatchServices;
  const { loadWorkspace } = workServices;

  const invoke = async (id, input, ctx) => (await provideCommandCore()).invoke(id, input, ctx);
  const readDocument = (file) => readFile(file, "utf8").catch((error) => (error?.code === "ENOENT" ? null : Promise.reject(error)));
  const rangeDir = (workspace, range) => planDirFor({ workDir: workspace.workDir, range });

  const rangeRunner = createRangeRunner({
    rangeDir,
    resolveItemExact,
    readDocument,
    recordDoc: workServices.recordDoc,
    askFiles: { ASK_STATES, loopAsksDir, openAsk, readAsk, askEnvFor },
    workspaceIdOf: (workspace) => {
      try {
        return resolveWorkspaceId(workspace);
      } catch {
        return null;
      }
    },
  });

  // The foreground start: the judgement session and every range member's loop are children; a member runs in
  // its own lane (`work:dispatch`), which is committed and merged home before its status is read.
  async function launch(input, faceCtx) {
    const workspace = await loadWorkspace(process.cwd(), faceCtx?.options?.config);
    const ctx = { workspace };
    const env = typeof process.env.AOF_GLOBAL_HOME === "string" ? { AOF_GLOBAL_HOME: process.env.AOF_GLOBAL_HOME } : {};
    const loopLauncher = loopCommand.cli.launch({});
    // The judgement session is one drive, so it has a drive's bound, as each lane drive of the wave does (229 verify, F-01).
    const bounds = loopBoundsFromConfig(workspace);
    const driveAssess = async ({ ref, autonomous = false, decide = null }) => {
      const child = await spawnStartChild({ verb: ["work", "drive", "assess", ref, ...(autonomous ? ["--autonomous"] : []), ...(decide ? ["--decide", decide] : []), "--json"], cwd: workspace.projectRoot, env, deadlineMs: bounds.startToCloseMs + bounds.startupGraceMs });
      return child.document ?? { outcome: child.outcome === "exited" ? "failed" : child.outcome, failureReason: child.stderrTail.at(-1) ?? null };
    };
    const node = meshNodeIdOf(workspace.config);
    const range = /^\d+-\d+$/u.test(String(input.ref ?? "").trim()) ? String(input.ref).trim() : null;
    const runItem = createLaneItemRunner({
      invokeRegistered: invoke,
      ctx,
      flags: input,
      rangeFolder: range == null ? null : rangeDir(workspace, range),
      resolveItemExact,
      readPlan,
      // A member whose loop was declared is resumed in its lane through the lifecycle verb (229/05), never started twice.
      // The argv is the one leaf's composition over each verb's own route (FF-12605).
      // Its bound is the member's own fuse, sized from its plan by the runner; the seam's one-minute default is never a loop's.
      // Whether its loop was declared is read in the LANE: a member cut off mid-run left its runs there, unmerged.
      spawnLoop: async ({ ref, lane, args, resume = false, deadlineMs, env: memberEnv = {} }) => spawnStartChild({ verb: [...argvFor(resume && await loopStopServices.hasLoopOn(await loadWorkspace(lane), ref) ? lifecycle.resumeCommand.cli.route : loopCommand.cli.route, { scope: ref }), "--quiet", ...args], cwd: lane, env: { ...env, ...memberEnv }, deadlineMs }),
      commitLane: (lane, ref) => commitDispatchLane(lane, { message: `aof(start): ${ref} — lane commit`, node }),
      mergeHome: (ref, item) => mergeDispatchLaneHome(workspace.projectRoot, ref, { ...(item?.type === "milestone" ? { milestoneDir: item.dir } : {}), node }),
    });
    return {
      ctx,
      report: (line) => console.log(line),
      driveAssess,
      runItemLoop: (scope, flags) => loopLauncher({ scope, ...flags }, faceCtx),
      runItem,
      decide: async ({ spike, dependents }) => {
        for (const ref of dependents) await driveAssess({ ref, autonomous: true, decide: spike });
      },
    };
  }

  const { START_USAGE, startCommand } = createStartCommand({
    loop: { runLoopBody },
    rangePlans: { readPlanFile },
    rangeRunner,
    invoke,
    launch,
    stops: { hasLoopOn: loopStopServices.hasLoopOn, handOffStart: loopStopServices.handOffStart },
  });

  // 229/05 (ADR-006) — `work:stop` and `work:resume`: the loop's stop, hand-off and resume path behind the lifecycle
  // verbs, the range's through its runner and its start. In the foreground a resume runs the loop's (or the start's)
  // own launch, so every session is a child process as a loop's is.
  const lifecycle = createLifecycleCommands({
    async checkChallenges(ctx, ref) {
      const { checkChallenges } = await import("@aof/work/decision-review");
      await checkChallenges(ctx.workspace.workDir, ref);
    },
    resumeDecision: commandsDriveServices?.resumeDecision,
    guidance: async (workspace, ref) => {
      const { guidanceSummary, evidenceNotice } = await import("@aof/work/guardrails/brief");
      const summary = await guidanceSummary(workspace, ref);
      return summary.guidanceEvidence ? { ...summary, guidanceNotice: evidenceNotice(summary) } : {};
    },
    stops: { startsOnNode: loopStopServices.startsOnNode, stopLoop: loopStopServices.stopLoop, handOffLoop: loopStopServices.handOffLoop, hasLoopOn: loopStopServices.hasLoopOn },
    runLoopBody,
    rangeRunner,
    invoke,
    launch: {
      context: async (faceCtx) => ({ ctx: { workspace: await loadWorkspace(process.cwd(), faceCtx?.options?.config) }, report: (line) => console.log(line) }),
      loop: (input, faceCtx) => loopCommand.cli.launch({})(input, faceCtx),
      start: (input, faceCtx) => startCommand.cli.launch({})(input, faceCtx),
    },
  });

  const { stopCommand, resumeCommand } = lifecycle;

  return { START_USAGE, rangeRunner, resumeCommand, startCommand, stopCommand };
}
