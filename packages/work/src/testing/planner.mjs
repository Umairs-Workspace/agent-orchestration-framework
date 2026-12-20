import picomatch from "picomatch";
import { isHarnessRecord } from "../guardrails/project.mjs";
import { fitnessDeclarations } from "../audit/controls.mjs";
import { readOptionalRecord, readSpecRecord } from "../records.mjs";
import { testingPlan } from "./targeted.mjs";
import { parseRegressionRows, satisfiesDoor } from "../regression-record.mjs";

// The gate chooses its own base. A preview against a different revision cannot
// narrow the launch requirement. Unknown history broadens to the full inventory.
export async function preflightBase(projectRoot, item, baseline) {
  const history = await readOptionalRecord(item, "REGRESSION.md");
  const previous = history && parseRegressionRows(history).findLast(row => satisfiesDoor(row));
  if (previous) return previous.commit;
  return (await baseline?.resolveBase({ projectRoot, working: item, preflight: true }))?.sha ?? null;
}

const strings = value => Array.isArray(value) && value.every(x => typeof x === "string" && x.trim());
const sorted = values => [...new Set(values)].sort();
const globalInput = picomatch(["**/package.json", "**/{yarn.lock,pnpm-lock.yaml,package-lock.json}",
  "**/tsconfig*.json", ".aof/aof.config.json", "**/.github/workflows/**"], { dot: true });
const sharedInput = picomatch(["**/{shared,fixtures,public}/**", "**/index.{js,ts,mjs,cjs}", "**/exports.*"]);
const matchesAny = patterns => picomatch(patterns, { dot: true, nonegate: true, strictBrackets: true });

// Both previews and diagnostics use the project mappings. Only a coverage
// proposal expands unknown impact into the entire inventory.
export function mappedSuites(inputs, rules, reasons = new Set()) {
  const matchesFound = [];
  if (!Array.isArray(rules)) return matchesFound;
  for (const rule of rules) {
    if (!strings(rule?.paths) || !rule.paths.length || !strings(rule.suites) || !rule.suites.length || (rule.why != null && typeof rule.why !== "string")) {
      reasons.add("Invalid selection rule.");
      continue;
    }
    try {
      const matches = matchesAny(rule.paths);
      for (const file of inputs.filter(file => matches(file))) {
        for (const suite of rule.suites) {
          matchesFound.push({ suite, how: rule.why || "project mapping", file });
        }
      }
    } catch {
      reasons.add("Invalid selection pattern.");
    }
  }
  return matchesFound;
}

// Pure so the same decision can be replayed with outcomes withheld. This is
// a recommendation only. It never edits a reviewed plan or records a result.
export function planSelection({
  base, candidate, changed = [], intended = [], inventory, scan = {},
  declared = [], controls = [], previous = [], policy = {}, allowTargeted = true, issues = [],
}) {
  const available = new Set(inventory);
  const reached = new Map();
  const reasons = new Set(issues);
  const covered = new Set();
  const inputs = sorted([...changed, ...intended]);
  function include(suite, how, file) {
    if (!available.has(suite)) {
      reasons.add(how + " requires a suite outside the inventory: " + suite);
      return;
    }
    if (!reached.has(suite)) reached.set(suite, []);
    reached.get(suite).push({ file, how });
    return true;
  }

  if (!base) reasons.add("The base revision is unknown.");
  if (!candidate) reasons.add("The candidate content is unknown.");
  if (!available.size) reasons.add("The suite inventory is empty.");
  if (!allowTargeted) reasons.add("The recorded policy requires full regression.");
  for (const file of inputs) if (available.has(file) && include(file, "changed suite", file)) covered.add(file);
  for (const entry of scan.suites ?? []) {
    for (const via of entry.reachedBy) if (include(entry.file, via.how, via.file)) covered.add(via.file);
  }

  // A direct consumer does not prove a shared boundary is closed. A project
  // mapping may bound shared consumers, but global inputs always broaden.
  const mapped = new Set();
  if (!policy || typeof policy !== "object" || Array.isArray(policy) ||
      !strings(policy.required ?? []) || !strings(policy.full ?? []) || !Array.isArray(policy.rules ?? [])) {
    reasons.add("Invalid work.test.selection.");
  } else {
    try {
      const matches = matchesAny(policy.full ?? []);
      for (const file of inputs) if (matches(file)) reasons.add("Project requires full coverage for " + file);
    } catch {
      reasons.add("Invalid full-coverage pattern.");
    }
    for (const suite of policy.required ?? []) include(suite, "required by", "work.test.selection");
    for (const { file, suite, how } of mappedSuites(inputs, policy.rules ?? [], reasons)) {
      mapped.add(file);
      if (include(suite, how, file)) covered.add(file);
    }
  }
  for (const file of inputs) {
    if (globalInput(file)) reasons.add("Shared project policy or dependencies changed in " + file);
    else if (sharedInput(file) && !mapped.has(file)) reasons.add("Unbounded shared consumers for " + file);
  }
  for (const suite of declared) include(suite, "declared by", "SPEC.md");
  for (const suite of controls) include(suite, "control in", "ARCHITECTURE.md");
  for (const suite of previous) include(suite, "previous failure in", suite);
  // Only unconsumed AOF records are bookkeeping. Keep imports, explicit
  // mappings, policy, controls and prior failures even on a records-only diff.
  const metadata = inputs.filter(file => !covered.has(file) && isHarnessRecord(file));
  const unreached = inputs.filter(file => !covered.has(file) && !isHarnessRecord(file));
  if (unreached.length) reasons.add("Unknown consumers for " + unreached.join(", "));
  if (!reached.size && !metadata.length) reasons.add("No bounded check set could be identified.");
  const strategy = reasons.size ? "full" : "targeted";
  if (strategy === "full") {
    for (const suite of available) if (!reached.has(suite)) include(suite, "full coverage", "required");
  }
  const selected = sorted(reached.keys());
  const cost = { knownMs: 0, unknown: 0 };
  const suites = selected.map(suite => {
    const ms = policy?.costMs?.[suite];
    const estimatedMs = Number.isFinite(ms) && ms >= 0 ? ms : null;
    if (estimatedMs == null) cost.unknown++;
    else cost.knownMs += estimatedMs;
    return { suite, reachedBy: reached.get(suite), estimatedMs };
  });
  return {
    advisory: true, base: base ?? null, candidate: candidate ?? null, changed: sorted(changed),
    intended: sorted(intended), strategy, reasons: [...reasons], selected, suites,
    metadata, unreached, unresolved: scan.unresolved ?? [], cost,
    additions: selected.filter(suite => !declared.includes(suite)),
  };
}

export async function proposeTests({ projectRoot, record, item, base, intended, inventory, readChanged, scanChanges, config, ledger }) {
  const candidate = ledger?.ok ? ledger.key : null;
  const set = await readChanged({ projectRoot, base: base || null, candidate });
  const changed = set.ok ? set.changed : [];
  const issues = set.ok ? [] : [set.message];
  const scan = await scanChanges(sorted([...changed, ...intended]));
  const declared = testingPlan(await readSpecRecord(item), { includeFull: true });
  const controls = fitnessDeclarations(await readOptionalRecord(item, "ARCHITECTURE.md"));
  for (const row of controls) if (!row.controls.length) issues.push("Unresolved control " + row.id);

  const previous = new Set();
  if (ledger?.ok) {
    const history = await (record.itemHistory ?? record.itemTests)(ledger, item.ref);
    const red = await record.findNewestRed(ledger);
    if (red && (!red.item || red.item === item.ref) && !history.some(row => row.id === red.id)) history.push(red);
    for (const row of history) {
      if (row.result !== "red") continue;
      const failures = row.failures.map(f => f.file);
      if (failures.length && failures.every(Boolean)) {
        for (const file of failures) previous.add(file);
      } else if (row.source !== "gate" && Array.isArray(row.selected) && row.selected.length) {
        for (const file of row.selected) previous.add(file);
      } else issues.push("A previous failure has no suite attribution.");
    }
  }
  const proposal = planSelection({
    base: set.base, candidate, changed, intended, inventory, scan, issues,
    declared: declared?.suites, controls: sorted(controls.flatMap(row => row.controls)), previous,
    policy: config?.work?.test?.selection,
    allowTargeted: !declared?.full && (config?.work?.test?.gate?.allowTargeted ?? true) === true,
  });
  return { item: item.ref, requestedBase: base ?? null, ...proposal };
}
