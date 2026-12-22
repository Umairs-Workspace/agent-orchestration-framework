// Acceptance reads the owner's records. Neither a summary nor a caller-supplied
// run, actor, revision or verdict for a different verifier is proof.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { writeText } from "@aof/foundation/fs";
import { checkDeliveryPlan, readItemPlan } from "../plan-gate.mjs";
import { specResults, evaluateSpec, renderSignOff, runPhase } from "./spec-evidence.mjs";
import { specPaths } from "../plan-store.mjs";
import { specTests } from "./spec-tests.mjs";
import { prepareSpecClose } from "./spec-close.mjs";

function refuse(message, missing = []) {
  const error = commandError(message, "spec-evidence-missing", 409);
  error.detail = { missing };
  throw error;
}

const nonempty = value => typeof value === "string" && value.trim() !== "";
const idPart = value => {
  if (!nonempty(value) || !/^[\w-]+$/u.test(value)) refuse("Invalid evidence record identifier.");
  return value;
};

async function appendObservation(file, run, basis, results, input) {
  if (run.state !== "running" || run.brief.deliveryRevision !== basis.revision) {
    refuse("Record observations during the current verify run for " + basis.owner + ".");
  }
  let checks;
  try {
    checks = JSON.parse(await readFile(input.observe, "utf8"));
  } catch {
    refuse("Provide --observe with a readable JSON array of observations.");
  }
  const ids = new Set(results.filter(r => r.verifier === "agent").map(r => r.id));
  if (!Array.isArray(checks) || !checks.length || checks.some(c =>
    !ids.delete(c?.id) || !["pass", "fail"].includes(c.verdict) ||
    !nonempty(c.procedure) || !nonempty(c.observed) ||
    Object.keys(c).some(key => !["id", "procedure", "observed", "verdict"].includes(key)))) {
    refuse("Each observation needs a distinct agent result id, procedure, observed value and pass or fail verdict.");
  }
  const entries = await history(file);
  entries.push({ ...basis, runId: run.runId, actor: "agent " + (run.sessionId || run.runId),
    instant: new Date().toISOString(), checks });
  await writeText(file, JSON.stringify(entries, null, 2) + "\n");
}

async function history(file) {
  const text = await readFile(file, "utf8").catch(error => {
    if (error.code !== "ENOENT") throw error;
    return "[]";
  });
  const entries = JSON.parse(text);
  if (!Array.isArray(entries)) refuse("Repair the observation history for " + file);
  return entries;
}

export function createSpecStatus({ readRuns, specContent, runRecordPath, runNodeRecordPath }) {
  async function inspect(item, ctx, input = {}) {
    const plan = (await readItemPlan(item))?.plan;
    if (plan?.assessed?.delivery !== "spec") refuse("Assess " + item.ref + " for spec delivery first.");
    await checkDeliveryPlan(item, plan, ctx.workspace, readRuns);
    const source = await readFile(path.join(item.dir, "SPEC.md"), "utf8");
    const results = specResults(source);
    const scope = { projectRoot: ctx.workspace.projectRoot, item };
    const content = await specContent(scope);
    const basis = { owner: item.ref, revision: plan.assessed.revision, content };
    const runs = (await readRuns(item)).filter(r => r.itemRef === item.ref).map(run => {
      const file = run.node ? runNodeRecordPath(item, run.node, run.runId) : runRecordPath(item, run.runId);
      return { ...run, href: path.relative(item.dir, file).split(path.sep).join("/") };
    }).sort((a, b) => a.runId.localeCompare(b.runId));
    const verifies = runs.filter(run => runPhase(run) === "verify");
    const observations = [];
    if (input.observe !== undefined && (!verifies.length || verifies.at(-1).runId !== input.run)) {
      refuse("Supply --run with the current verify run id for " + item.ref + ".");
    }
    for (const run of verifies) {
      const href = path.posix.join(specPaths.evidence, idPart(run.runId) + ".json");
      const file = path.join(item.dir, href);
      if (input.observe !== undefined && run.runId === input.run) {
        await appendObservation(file, run, basis, results, input);
      }
      for (const row of await history(file)) {
        if (row.runId !== run.runId || row.owner !== item.ref) refuse("Observation does not belong to " + href);
        observations.push({ ...row, href });
      }
    }
    const tests = results.some(r => r.verifier === "test")
      ? (await specTests(item)).map(t => ({ ...t, href: path.posix.join(specPaths.tests, idPart(t.id) + ".json") }))
      : [];
    const { checks, missing, verifyRun } = evaluateSpec({ ...basis, results, runs, tests, observations });
    const human = results.filter(r => r.verifier === "human");
    const approval = human.length ? { ...basis, ids: human.map(r => r.id) } : null;
    const failures = observations.flatMap(row => row.checks.filter(check => check.verdict === "fail")
      .map(check => ({ ...check, run: row.runId, href: row.href, instant: row.instant })));
    const report = { checks, missing, failures, approval, questions: human.map(r => "[" + r.id + "] " + r.description),
      verifyRun: verifyRun?.runId ?? null };
    // Heartbeats, token counts and runtime progress are independent of a verdict.
    const verdicts = runs.map(({ runId, state, brief, asks, outcome }) => ({ runId, state, brief, asks, outcome }));
    const snapshot = JSON.stringify({ source, plan, basis, report, verdicts });
    return { report, snapshot, basis, source, verifyRun, runs };
  }

  async function prepare(item, ctx, proof, checkGates) {
    const { report, basis, source, verifyRun } = proof;
    const at = new Date().toISOString();
    const signOff = renderSignOff({ ...basis, checks: report.checks, verifyRun, actor: "AOF", at });
    return prepareSpecClose({ item, source, ...basis, signOff, checks: report.checks, at, runId: verifyRun.runId, recheck: async () => {
      await checkGates();
      const current = await inspect(item, ctx);
      if (proof.snapshot !== current.snapshot) refuse("Evidence or tested content changed during acceptance. Verify " + item.ref + " again.");
    } });
  }

  async function requireProof(item, ctx) {
    const proof = await inspect(item, ctx);
    const { missing } = proof.report;
    if (missing.length) refuse("Acceptance refused for " + item.ref + ". " + missing.join(". "), missing);
    return proof;
  }

  return { inspect, requireProof, prepare };
}
