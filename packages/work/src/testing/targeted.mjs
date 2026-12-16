import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { readSpecRecord } from "../records.mjs";

function refuse(message) {
  throw commandError(message, "targeted-evidence-required", 409);
}

// A project may opt out. Only an explicit plan in the item's own
// Testing section selects it. Examples in fenced code are never instructions.
export function testingPlan(source, { includeFull = false } = {}) {
  const lines = [];
  let fence = null, testing = false, sections = 0;
  for (const line of source.split(/\r?\n/u)) {
    if (fence) {
      if (/^ {0,3}(`{3,}|~{3,})\s*$/u.exec(line)?.[1].startsWith(fence)) fence = null;
      continue;
    }
    const marker = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (marker) {
      fence = marker;
      continue;
    }
    if (/^#{1,2}\s/u.test(line)) {
      testing = line.trimEnd() === "## Testing";
      if (testing) sections++;
    } else if (testing) lines.push(line.trim());
  }
  const modes = lines.filter(line => /^Regression:/iu.test(line));
  if (!modes.length) return null;
  if (sections !== 1 || modes.length !== 1 || !/^Regression: (full|targeted)$/u.test(modes[0])) {
    refuse("Declare one Regression: full or Regression: targeted under ## Testing in SPEC.md.");
  }
  if (modes[0] === "Regression: full") return includeFull ? { full: true } : null;
  const reason = lines.find(line => line.startsWith("Rationale: "))?.slice("Rationale: ".length).trim();
  const suites = lines.filter(line => /^-\s+Suite\b/iu.test(line))
    .map(line => /^- Suite: (\S+)$/u.exec(line)?.[1]);
  if (!reason || !suites.length || suites.some(file => !file || file.includes("\\") ||
      file.startsWith("-") || path.isAbsolute(file) || path.win32.isAbsolute(file) ||
      file.split("/").some(part => !part || part === "." || part === "..")) ||
      new Set(suites).size !== suites.length) {
    refuse("Targeted regression requires a Rationale and distinct '- Suite: relative/path' entries in SPEC.md.");
  }
  return { reason, suites };
}

export async function readTestingPlan(item) {
  return testingPlan(await readSpecRecord(item));
}

// One green TAP line cannot establish coverage of several suites. A runner
// without per-file counts can provide one named run per file.
export function verifiedCount({ selected, report, observed, projectRoot }) {
  if (!report.cases.length || report.cases.some(c => c.status !== "passed")) return 0;
  if (selected.length === 1) return report.cases.length;
  const counts = new Map();
  for (const [, name, count] of (observed.stdout ?? "").matchAll(/^# file (.+) [\d.]+ (\d+)\r?$/gmu)) {
    const key = path.relative(projectRoot, path.resolve(projectRoot, name)).split(path.sep).join("/");
    if (counts.has(key)) return 0;
    counts.set(key, Number(count));
  }
  if (selected.some(file => !counts.get(file))) return 0;
  const count = selected.reduce((sum, file) => sum + counts.get(file), 0);
  return count === report.cases.length ? count : 0;
}

export async function targetedEvidence({ item, projectRoot, plan, record }) {
  const ledger = await record?.openLedger({ projectRoot, item });
  if (!ledger?.content) refuse("Cannot identify the tested milestone content.");
  const rows = await record.itemTests(ledger, item.ref);
  const runs = new Map();
  const missing = [];
  for (const suite of plan.suites) {
    const row = rows.find(r => r.selected.includes(suite));
    if (row?.result !== "green" || row.exit !== 0 || row.runner?.outcome !== "exited" ||
        row.runner.exitCode !== 0 || row.report?.ok !== true || row.report.contradiction ||
        row.failures.length || !(row.verifiedCount > 0)) {
      missing.push(suite);
    } else runs.set(row.id, row.verifiedCount);
  }
  if (missing.length) {
    refuse("Missing, stale, failed or incomplete test evidence. Run aof test with --item " +
      item.ref + " and --reason for these suites (separately if the runner lacks file counts): " + missing.join(", "));
  }
  return "content " + ledger.content + " · " + plan.suites.length + " required suites · " +
    [...runs].map(([id, count]) => id + " (" + count + " passes)").join(", ");
}
