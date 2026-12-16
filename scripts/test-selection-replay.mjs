// node scripts/test-selection-replay.mjs                         # historical ranges
// node scripts/test-selection-replay.mjs --base SHA --snapshot plan.json
// node scripts/test-selection-replay.mjs --snapshot plan.json --reports reports --shards 8
// A shadow comparison. Never supplies --files, acceptance evidence or gate policy.
// The summary job has no installed packages. Keep its imports to built-ins and the CI judge.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { judgeShards } from "./test-ci-summary.mjs";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 << 20, stdio: ["ignore", "pipe", "pipe"] });
const fields = (...args) => git(...args).split("\0").filter(Boolean);
const sha = value => /^[0-9a-f]{40}$/u.test(value);
const distinct = values => [...new Set(values)].sort();

// Reconstruct the committed change and the candidate's own inventory. No checkout,
// fixture execution or scanning today's files as though they were yesterday's.
export async function rangeInputs({ base, candidate, policy }, checkout = false) {
  if (!sha(base) || !sha(candidate)) throw new RangeError("A resolved base and candidate are required");
  const diff = fields("diff", "--no-renames", "--name-status", "-z", base, candidate, "--");
  const changed = diff.filter((_, i) => i % 2);
  const deleted = changed.filter((_, i) => diff[i * 2] === "D");
  const test = JSON.parse(git("show", candidate + ":.aof/aof.config.json")).work.test;
  const { roots, suiteSuffixes: suffixes, exclude } = test;
  const { isSuiteFile } = await import("@aof/work/testing/suites");
  const inventory = fields("ls-tree", "-r", "--name-only", "-z", candidate)
    .filter(file => isSuiteFile(file, roots, suffixes, exclude));
  let scan;
  if (checkout) {
    const { scanImporters } = await import("@aof/work/testing/importers");
    const { createAuditCensus } = await import("@aof/work/audit/census");
    const projectRoot = process.cwd();
    const exportMap = await createAuditCensus({}).workspaceExportMap(projectRoot);
    scan = await scanImporters({ projectRoot, changed, roots, suffixes, exclude, exportMap });
  }
  return { base, candidate, changed, deleted, inventory, scan, policy: policy ?? test.selection,
    allowTargeted: (test.gate?.allowTargeted ?? true) === true };
}

// Only planning inputs cross this boundary. Fingerprint the policy and selection
// methods, independent of revision and labels. A missed rule stays broad even
// after green or unavailable comparisons. A corrected rule has a new identity.
export async function recommend({ base, candidate, changed, inventory, scan, policy, allowTargeted, deleted = [] }, blocked = []) {
  const { planSelection } = await import("@aof/work/testing/planner");
  const inputs = { base, candidate, changed, inventory, scan, policy, allowTargeted };
  const proposal = planSelection(inputs);
  const methods = distinct(proposal.suites.flatMap(suite => suite.reachedBy.map(via => via.how)));
  const rule = createHash("sha256").update(JSON.stringify([methods, policy?.rules, policy?.required])).digest("hex");
  const plan = blocked.includes(rule)
    ? planSelection({ ...inputs, issues: ["Prior independent miss for this rule"] }) : proposal;
  return { base, candidate, rule, methods, inventory, selected: plan.selected, strategy: plan.strategy,
    changedCount: changed.length, deletedCount: deleted.length, reasons: plan.reasons.slice(0, 3).map(s => s.slice(0, 160)) };
}

// A sampled red proves a miss even when the wider run never completed. Only a
// complete observation supports a count of additional passing checks. This is
// an upper bound on unnecessary work, never a reason to remove a passing test.
export function compare(plan, observation, blocked = []) {
  const { inventory, selected, rule, strategy } = plan;
  const proposed = new Set(selected);
  const failures = distinct(observation?.failures ?? []);
  const selectedFailures = failures.filter(file => proposed.has(file));
  const misses = failures.filter(file => !proposed.has(file));
  const complete = observation?.complete === true && Array.isArray(observation.failures);
  const extraSelections = complete ? selected.length - selectedFailures.length : null;
  const omitted = inventory.filter(file => !proposed.has(file));
  const times = omitted.map(file => observation?.seconds?.[file]);
  const savedWorkerSeconds = times.every(t => Number.isFinite(t) && t >= 0) ? times.reduce((a, b) => a + b, 0) : null;
  const { totalWorkerSeconds, wallSeconds } = observation ?? {};
  // A proportional wall estimate assumes unchanged parallelism and throughput.
  // Never label it measured savings. The independent run still executes in full.
  const estimatedElapsedSavedSeconds = !omitted.length ? 0 :
    !misses.length && complete && savedWorkerSeconds != null && Number.isFinite(totalWorkerSeconds) &&
      totalWorkerSeconds > 0 && Number.isFinite(wallSeconds)
      ? wallSeconds * savedWorkerSeconds / totalWorkerSeconds : null;
  return { advisory: true, strategy, rule, selectedCount: selected.length, inventoryCount: inventory.length,
    selectedFailures, misses, extraSelections, omittedCount: omitted.length,
    savedWorkerSeconds, estimatedElapsedSavedSeconds, fullElapsedSeconds: wallSeconds ?? null,
    status: misses.length ? "miss" : complete ? "compared" : "inconclusive",
    blocked: distinct(misses.length ? [...blocked, rule] : blocked) };
}

// The runner can pack multiple files into one unit. A red packed unit with
// any omitted member cannot safely be attributed to its first file.
export function compareShards(plan, reports, shards, blocked = []) {
  const verdict = judgeShards({ reports, shards });
  const held = new Set(reports.flatMap(report => Object.keys(report.planned ?? {})));
  const failures = [];
  const uncertain = [];
  const seconds = Object.create(null);
  for (const report of reports) {
    for (const { unit } of report.failures) {
      const files = report.units?.[unit] ?? [];
      if (files.length === 1) failures.push(files[0]);
      else uncertain.push(unit);
    }
    for (const [file, entry] of Object.entries(report.perFile ?? {})) {
      seconds[file] = (seconds[file] ?? 0) + entry.seconds;
    }
  }
  const complete = reports.length === shards && reports.every(report =>
    report.shards === shards && !report.stopped && report.registeredTotal === verdict.registeredTotal) &&
    verdict.executed === verdict.registeredTotal && !uncertain.length && !verdict.flakes.length &&
    verdict.problems.every(problem => problem.startsWith("not ok - ")) &&
    held.size === plan.inventory.length && plan.inventory.every(file => held.has(file));
  const result = compare(plan, { failures, complete, seconds: complete ? seconds : {},
    totalWorkerSeconds: verdict.summedSeconds, wallSeconds: reports.length ? verdict.wallSeconds : null }, blocked);
  if (uncertain.length && plan.strategy === "targeted") result.blocked = distinct([...result.blocked, plan.rule]);
  return { ...result, uncertain };
}

export async function replay({ changes, observations, note }) {
  const rows = [];
  let blocked = [];
  for (const { id, base, candidate, policy } of changes) {
    let input;
    try { input = await rangeInputs({ base, candidate, policy }); }
    catch (error) {
      // Only missing revisions are optional. A broken selector or fixture must fail loudly.
      if (!(error instanceof RangeError) && error.status !== 128 && error.code !== "ENOENT") throw error;
      rows.push({ id, status: "inconclusive", unavailable: error.message.split("\n")[0] });
      continue;
    }
    const plan = await recommend(input, blocked);
    const result = compare(plan, observations[id], blocked);
    blocked = result.blocked;
    rows.push({ id, source: observations[id]?.source ?? null, changed: plan.changedCount, deleted: plan.deletedCount,
      reasons: plan.reasons, ...result });
  }
  const proposed = rows.filter(row => row.strategy);
  const fallbacks = proposed.filter(row => row.strategy === "full").length;
  return { advisory: true, note, historicalScan: "Changed suites and explicit policy only. Unmapped consumers require full coverage.",
    proposed: proposed.length, fallbacks, fallbackRate: proposed.length ? fallbacks / proposed.length : null,
    unavailable: rows.length - proposed.length, rows };
}

async function main(args) {
  const value = name => args.includes(name) ? args[args.indexOf(name) + 1] : null;
  const snapshot = value("--snapshot");
  const directory = value("--reports");
  const history = value("--history");
  const blocked = history && existsSync(history) ? read(history) : [];
  if (!snapshot) {
    const fixture = read(new URL("../test/fixtures/selection/incidents.json", import.meta.url));
    console.log(JSON.stringify(await replay(fixture), null, 2));
    return;
  }
  const candidate = git("rev-parse", "HEAD").trim();
  if (!directory) {
    const inputs = await rangeInputs({ base: value("--base"), candidate }, true);
    writeFileSync(snapshot, JSON.stringify({ plan: await recommend(inputs, blocked), blocked }));
    return;
  }
  const saved = existsSync(snapshot) ? read(snapshot) : null;
  let summary = "Selection comparison inconclusive. No proposal for this revision.";
  if (saved?.plan?.candidate === candidate) {
    const reports = existsSync(directory) ? readdirSync(directory).filter(file => /^shard-\d+\.json$/u.test(file))
      .map(file => read(directory + "/" + file)) : [];
    const result = compareShards(saved.plan, reports, Number(value("--shards")), saved.blocked);
    if (history && result.blocked.length) writeFileSync(history, JSON.stringify(result.blocked));
    console.log(JSON.stringify(result));
    summary = [
      "### Advisory test selection (" + result.status + ")",
      "Proposed " + result.selectedCount + "/" + result.inventoryCount + " suites (" + result.strategy + ").",
      "Selected failing suites " + result.selectedFailures.length + ", missed " + result.misses.length +
        ", unattributed red units " + result.uncertain.length + ", additional passing suites " + (result.extraSelections ?? "unknown") + ".",
      "Estimated wall seconds saved at unchanged throughput " + (result.estimatedElapsedSavedSeconds?.toFixed(1) ?? "unknown") + ".",
      "Rules requiring broader coverage " + result.blocked.length + ". Independent checks unchanged.",
    ].join("\n\n");
  }
  console.log(summary);
  if (value("--summary-md")) appendFileSync(value("--summary-md"), "\n" + summary + "\n");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main(process.argv.slice(2));
