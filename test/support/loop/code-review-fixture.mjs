// test/support/loop/code-review-fixture.mjs — the loop's independent code review (222/02), driven
// through the real loop body and the real run store, with the three phase drivers as doubles.
//
// The doubles stand where a session would: `work:drive-build` builds (or fixes) and answers done,
// `work:drive-review` writes the report a reviewer would and records the verdict the real driver
// validates (`validateReviewResult` + `runs.recordReviewResult`, exactly the drive's own settle),
// and `work:drive-verify` accepts. Every other command is the application's own: work:next, the
// gate ladder, work:grade, work:status and the run transitions are real.
import { defaultApplication as aof } from "aof/default-application";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { validateReviewResult, withLens } from "../../../packages/work-loop/src/review-result.mjs";
import { loopFixture } from "../../loop/loop-command-probe.test.mjs";
import { CLEAN_RATCHET } from "../work/ratchet-fixture.mjs";

const readRuns = aof.execution.runs.readRuns;
const recordReviewResult = aof.execution.runs.recordReviewResult;
const resolveItemExact = aof.work.commandTools.resolve.resolveItemExact;

export const STORY = "03/01";

// A Blocker as the reviewer reports it: the gate's claim fields, with its evidence.
export const blocker = (summary = "the shipped path crashes on an empty list", lens = "structural") => ({
  severity: "blocker", class: "production-defect", summary, file: "src/list.mjs", line: 12, evidence: "node -e … → TypeError", lens,
});
export const important = (summary = "the error message names no file") => ({ severity: "important", summary, lens: "craft" });
export const nit = (summary = "a variable could be named better") => ({ severity: "nit", summary, lens: "craft" });

export async function codeReviewFixture({ codeReview = {}, reviewRounds, cap = 6, ...rest } = {}) {
  const fx = await loopFixture({ cap, reviewRounds, ...rest });
  execFileSync("git", ["init", "-q"], { cwd: fx.projectRoot });
  if (codeReview != null) fx.workspace.config.work.agents = { codeReview };
  return fx;
}

export async function storyStatus(fx) {
  const text = await readFile(path.join(fx.storyDir, "STORY.md"), "utf8");
  return /^status:\s*(\S+)/mu.exec(text)?.[1] ?? null;
}

export async function storyRuns(fx) {
  return await readRuns(await resolveItemExact({ workspace: fx.workspace }, STORY));
}

// The scripted registry. `reviews` is the reviewers' answers in order: an array of findings (the
// report it writes), `"no-report"` (a session that ends without writing one), `"incomplete"` (the
// incomplete verdict the real driver records for a session that wrote no valid report, 229/08), or a
// thrown error. A pass with a lens (the plan's security review) has its verdict stamped with it, as the
// real driver stamps it.
// `onInvoke(id, input, seam)` runs first on every call; a throw there is a process dying at that point.
// `continues` is the makers' answers in order (a run outcome; done when exhausted).
// `overrides[id](input, seam)` answers a command in place of the application's own.
// `realRatchet` runs the application's own ratchet on the move to in-review (228/00 task 02: the fixture is then a
// real git repository); every other case hands that move a clean ratchet, since its subject is not the contract.
export function codeReviewRegistry(fx, { reviews = [], continues = [], onContinue = null, onInvoke = null, overrides = {}, verifyMoves = true, realRatchet = false } = {}) {
  const calls = [];
  const statuses = [];
  const seam = async (id, input, ctx) => {
    await onInvoke?.(id, input, seam);
    if (typeof overrides[id] === "function") return await overrides[id](input, seam);
    if (id === "work:status" && typeof input.status === "string") statuses.push({ ref: input.ref, to: input.status, from: await storyStatus(fx) });
    if (id === "work:drive-build") {
      calls.push({ id, ref: input.ref, runId: ctx.loopDrive.runId, fix: ctx.loopDrive.fix ?? null, status: await storyStatus(fx) });
      await onContinue?.(ctx, calls);
      return { outcome: "done", sessionId: `maker-${ctx.loopDrive.runId}`, ...(continues.shift() ?? {}) };
    }
    if (id === "work:drive-review") {
      const review = ctx.loopDrive.review;
      calls.push({ id, ref: input.ref, runId: ctx.loopDrive.runId, review, status: await storyStatus(fx), model: ctx.loopDrive.model ?? null, execution: ctx.loopDrive.execution ?? null });
      const answer = reviews.shift() ?? [];
      if (answer instanceof Error) throw answer;
      if (answer === "no-report") return { outcome: "done", sessionId: `reviewer-${ctx.loopDrive.runId}` };
      if (answer === "incomplete") {
        const item = await resolveItemExact({ workspace: ctx.workspace }, input.ref);
        await recordReviewResult(item, { runId: ctx.loopDrive.runId, review: withLens({ status: "incomplete", reason: "result-missing", detail: "the review session finished without writing its report" }, review?.lens) });
        return { outcome: "done", sessionId: `reviewer-${ctx.loopDrive.runId}` };
      }
      await recordReview(ctx.workspace, { ref: input.ref, runId: ctx.loopDrive.runId, buildRunId: review?.buildRun?.runId ?? null, findings: answer, lens: review?.lens });
      return { outcome: "done", sessionId: `reviewer-${ctx.loopDrive.runId}` };
    }
    if (id === "work:drive-verify") {
      calls.push({ id, ref: input.ref, runId: ctx.loopDrive.runId, status: await storyStatus(fx) });
      // A story that owes a code review is refused at the door (222/03), and so is one whose `@uat` task carries no
      // human sign-off (228/ADR-002); a verify session sets either aside, in-review.
      if (verifyMoves && input.ref === STORY) {
        await aof.invoke("work:status", { ref: input.ref, status: "done" }, { ...ctx, invokeRegistered: undefined })
          .catch((error) => { if (error?.code !== "code-review-missing" && error?.code !== "uat-unsigned") throw error; });
      }
      return { outcome: "done", sessionId: `verifier-${ctx.loopDrive.runId}` };
    }
    // No other phase may reach a real driver: a fixture never launches a session.
    if (id.startsWith("work:drive-")) {
      calls.push({ id, runId: ctx.loopDrive?.runId ?? null, ref: input.ref, status: await storyStatus(fx) });
      return { outcome: "done", sessionId: `other-${ctx.loopDrive?.runId ?? "none"}` };
    }
    return await aof.invoke(id, input, id === "work:status" && !realRatchet ? { ...ctx, ...CLEAN_RATCHET } : ctx);
  };
  seam.calls = calls;
  seam.statuses = statuses;
  seam.of = (id) => calls.filter((call) => call.id === id);
  return seam;
}

// What the review driver does once its session ends: validate the report the reviewer wrote and
// record the verdict on the review run (`validateReviewResult` + `runs.recordReviewResult`).
export async function recordReview(workspace, { ref, runId, buildRunId, findings, lens = null }) {
  const item = await resolveItemExact({ workspace }, ref);
  const capture = (await readRuns(item)).find(r => r.runId === buildRunId)?.brief.capture;
  const identity = { ref, buildRunId, changeId: capture?.after ? capture.baseline + ".." + capture.after : null, reviewRunId: runId };
  const verdict = validateReviewResult({ schema: 1, status: "complete", ...identity, findings }, identity);
  await recordReviewResult(item, { runId, review: withLens(verdict, lens) });
}

// A second story beside the fixture's own (`03/02`), for two stories reviewed side by side.
export async function addStory(fx, { number = 2, slug = "other" } = {}) {
  const dir = path.join(fx.milestoneDir, "stories", `0${number}_story_${slug}`);
  await mkdir(path.join(dir, "tasks"), { recursive: true });
  const story = await readFile(path.join(fx.storyDir, "STORY.md"), "utf8");
  await writeFile(path.join(dir, "STORY.md"), story.replace(/^number: .*$/mu, `number: ${number}`).replace(/^slug: .*$/mu, `slug: ${slug}`));
  await writeFile(path.join(dir, "tasks", "00_ready.feature"), await readFile(path.join(fx.storyDir, "tasks", "00_ready.feature"), "utf8"));
  return { ref: `03/0${number}`, dir };
}

export async function statusAt(dir) {
  return /^status:\s*(\S+)/mu.exec(await readFile(path.join(dir, "STORY.md"), "utf8"))?.[1] ?? null;
}

export const runLoopBody = aof.loop.commandTools.loop.runLoopBody;

export async function runLoop(fx, registry, input = {}) {
  const lines = [];
  try {
    const state = await runLoopBody({ scope: "03", ...input }, { ...fx.ctx, invokeRegistered: registry, report: (line) => { lines.push(String(line)); } });
    return { state, lines };
  } catch (error) {
    // A death the case planted: what was narrated before it rides the error.
    throw Object.assign(error, { lines });
  }
}

export async function setStoryStatus(fx, status) {
  const file = path.join(fx.storyDir, "STORY.md");
  await writeFile(file, (await readFile(file, "utf8")).replace(/^status:\s*\S+/mu, `status: ${status}`));
}
