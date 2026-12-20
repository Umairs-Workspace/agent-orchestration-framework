import { reconcile } from "./evidence.mjs";
export { evidenceBinding, reconcile } from "./evidence.mjs";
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
// A skipped case is not evidence and not a failure (grade.mjs, F-54-00-2): it
// is left out of the count, and a run of nothing but skips counts nothing.
export function verifiedCount({ selected, report, observed, projectRoot }) {
  const passed = report.cases.filter(c => c.status === "passed").length;
  if (!passed || report.cases.some(c => c.status !== "passed" && c.status !== "skipped")) return 0;
  if (selected.length === 1) return passed;
  const counts = new Map();
  for (const [, name, count] of (observed.stdout ?? "").matchAll(/^# file (.+) [\d.]+ (\d+)\r?$/gmu)) {
    const key = path.relative(projectRoot, path.resolve(projectRoot, name)).split(path.sep).join("/");
    if (counts.has(key)) return 0;
    counts.set(key, Number(count));
  }
  if (counts.size !== selected.length || selected.some(file => !counts.get(file))) return 0;
  // The per-file counts attribute every case, skipped ones included.
  const count = selected.reduce((sum, file) => sum + counts.get(file), 0);
  return count === report.cases.length ? passed : 0;
}

// Named beside the count so evidence with skips never reads as a full pass.
export function skippedCount({ report }) {
  return report.cases.filter(c => c.status === "skipped").length;
}

export async function targetedEvidence({ item, projectRoot, plan, record, config }) {
  const ledger = await record?.openLedger({ projectRoot, item });
  if (!ledger?.content) refuse("Cannot identify the tested milestone content.");
  const proof = await reconcile({ item, projectRoot, plan, record, config, ledger });
  if (proof.invalid.length) {
    refuse("Missing, stale, failed or incomplete test evidence. Run aof test with --item " +
      item.ref + " and --reason for these suites (separately if the runner lacks file counts): " +
      proof.invalid.map(r => r.suite + " (" + r.reason + ")").join(", "));
  }
  const runs = new Map(proof.retained.map(row => [row.id, row]));
  return "content " + ledger.content + " · " + plan.suites.length + " required suites · " +
    [...runs.values()].map(r => r.id + " (" + r.count + " passes" +
      (r.skipped ? ", " + r.skipped + " skipped" : "") + " in run, " + r.source +
      (r.base !== ledger.content ? " from " + r.base : "") + ")").join(", ");
}
