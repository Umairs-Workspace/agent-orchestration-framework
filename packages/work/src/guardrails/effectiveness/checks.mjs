import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { readText, saveText } from "../project.mjs";
import { checkoutText, digest, exampleName, matchesText, requireThat } from "../proposal.mjs";

const limit = 256 * 1024;
const bounded = text => typeof text === "string" && Buffer.byteLength(text) <= limit;
const exact = (value, fields) => value && !Array.isArray(value) && typeof value === "object"
  && fields.length === Object.keys(value).length && fields.every(key => Object.hasOwn(value, key));

function validatePaths(paths, input) {
  const seen = new Set([input.toLowerCase()]);
  for (const file of paths) {
    requireThat(typeof file === "string" && file.length <= 240 && file.split("/").every(part =>
      /^[a-zA-Z0-9_][-a-zA-Z0-9_.]*$/u.test(part) && !part.endsWith(".") &&
      !/^(?:node_modules|credentials?|secrets?|id_rsa|id_ed25519)(?:\.|$)/iu.test(part)) &&
      !/\.(?:pem|key|p12|pfx)$/iu.test(file), "Use regular project source and fixture paths for replay.");
    const key = file.toLowerCase();
    requireThat(!seen.has(key), "The replay pair, example, control and baseline files must be distinct.");
    seen.add(key);
  }
}

// Read once before launching anything. Reconstruct the control's prior bytes
// only when the proposal's pre-change snapshot independently confirms them.
export async function prepareChecks(workspace, draft, pair, inputPath) {
  requireThat(exact(pair, ["files", "path", "failure", "legitimate", "before"]) &&
    Array.isArray(pair.files) && pair.files.length <= 32 && exact(pair.before, ["check", "registration"]) &&
    bounded(pair.failure) && bounded(pair.legitimate) && checkoutText(pair.failure) !== checkoutText(pair.legitimate),
  "Supply baseline files, a target path, distinct failure and legitimate examples and both prior files.");
  const { projectRoot } = workspace;
  const { check, registration, examples } = draft.proposal;
  validatePaths([check.path, registration.path, pair.path, ...pair.files], inputPath);
  const prior = [];
  for (const key of ["check", "registration"]) {
    const file = draft.proposal[key];
    const content = pair.before[key];
    requireThat((content === null || bounded(content)) && matchesText(content, draft.before[key]),
      "Prior " + key + " must match the reviewed baseline.");
    requireThat(checkoutText(await readText(projectRoot, file.path, limit)) === checkoutText(file.content), "Approved " + key + " has changed.");
    if (content !== null) prior.push({ path: file.path, content });
  }
  const files = [];
  for (const file of [...pair.files].sort()) {
    const content = await readText(projectRoot, file, limit);
    requireThat(content !== null, "Missing replay baseline file " + file);
    files.push({ path: file, content });
  }
  const target = await readText(projectRoot, pair.path, limit);
  requireThat(target !== null, "Missing replay example target.");
  const configuration = await readText(projectRoot, ".aof/aof.config.json", 1024 * 1024);
  const baseline = digest({ files, target, prior, toolchain: draft.toolchain, configuration });
  const criteria = { examples, selection: "one completed result per case", rejection: "sole named failure with nonzero exit" };
  return { baseline, criteria, files, prior, check, registration, examples, path: pair.path,
    failure: pair.failure, legitimate: pair.legitimate };
}

function grade(out, plan, arm, example) {
  const { runner, report } = out;
  const { reject, allow } = plan.examples;
  const matched = (report?.cases ?? []).map(row => ({ row, name: exampleName(row, plan) }))
    .filter(match => match.name !== null);
  const cases = matched.map(({ name, row }) => ({ name, status: row.status }));
  const discovered = out.selected?.includes(plan.check.path) === true;
  const selected = discovered && [reject, allow].every(name => cases.filter(row => row.name === name).length === 1)
    && cases.every(row => ["passed", "failed"].includes(row.status));
  const proof = { cases, discovered, selected, passed: report?.cases?.filter(c => c.status === "passed").length ?? 0, exitCode: runner?.exitCode ?? null };
  const unknown = reason => ({ ...proof, decision: null, reason });
  if (!out.launched || runner?.outcome !== "exited" || !report?.ok || report.contradiction) {
    return unknown("No fresh, consistent runner report.");
  }
  const green = out.exit === 0 && runner.exitCode === 0 && !report.failures.length;
  // A pre-existing repair target may itself run these cases. In a new
  // control's absence require an independent passing case in the baseline.
  if (arm === "without" && !cases.length && green && report.cases.some(c => c.status === "passed") &&
    !report.cases.some(c => c.status === "failed")) {
    return { ...proof, decision: "allow", reason: null };
  }
  const failures = report.failures.map(failure => {
    if (failure.file && failure.file !== plan.check.path) return null;
    const hits = matched.filter(({ row }) => row.status === "failed" && row.name === failure.case);
    return hits.length === 1 ? hits[0].name : null;
  });
  if (failures.includes(null)) return unknown("Unrelated failure.");
  if (!selected) {
    return { ...unknown("Check skipped or named cases missing, skipped or ambiguous."), skipped: true };
  }
  if (green && cases.every(row => row.status === "passed")) return { ...proof, decision: "allow", reason: null };
  const failed = cases.filter(row => row.status === "failed");
  if (out.exit === 1 && runner.exitCode > 0 && report.failures.length === 1 && failed.length === 1 &&
    failures[0] === failed[0].name && (example === "legitimate" || failed[0].name === reject)) {
    return { ...proof, decision: "reject", reason: null };
  }
  return unknown("Failure does not isolate the expected rejection.");
}

async function runOne(plan, testCommand, ctx, example, arm) {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-replay-"));
  try {
    const controls = arm === "with" ? [plan.check, plan.registration] : plan.prior;
    for (const file of [...plan.files, ...controls, { path: plan.path, content: plan[example] }]) {
      await saveText(projectRoot, file.path, file.content, null);
    }
    const workspace = { projectRoot, workDir: path.join(projectRoot, "work"), config: ctx.workspace.config };
    const start = Date.now();
    const out = await testCommand.run({ all: true, fresh: true }, { ...ctx, workspace, guardrailProof: true });
    return { ...grade(out, plan, arm, example), elapsedMs: Date.now() - start };
  } finally {
    await rm(projectRoot, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function runChecks(plan, testCommand, ctx) {
  const trials = [];
  for (const example of ["failure", "legitimate"]) {
    for (const arm of example === "failure" ? ["without", "with"] : ["with", "without"]) {
      const trial = { runtime: "runner", example, arm, repeat: 1 };
      const start = Date.now();
      try {
        trials.push({ ...trial, ...await runOne(plan, testCommand, ctx, example, arm) });
      } catch {
        trials.push({ ...trial, decision: null, reason: "Replay setup or runner failed.", elapsedMs: Date.now() - start });
      }
    }
  }
  return trials;
}
