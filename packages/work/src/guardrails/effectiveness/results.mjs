import { parse } from "../history.mjs";
import { digest, requireThat } from "../proposal.mjs";
import { historyFile, readText, saveText } from "../project.mjs";

const journal = (source, guidance) => historyFile(source, guidance).replace(".json", ".replays.json");
const limit = 16 * 1024 * 1024;

function supported(t, guidance, examples) {
  if (!Number.isSafeInteger(t?.elapsedMs) || t.elapsedMs < 0) return false;
  if (t.decision === null) return typeof t.reason === "string" && t.reason.trim();
  if (!["allow", "reject"].includes(t.decision) || t.reason !== null || t.skipped) return false;
  if (guidance) return [0, 1].includes(t.choice) && typeof t.explanation === "string" && t.explanation.trim();
  if (!Array.isArray(t.cases) || !examples || !Number.isSafeInteger(t.exitCode)) return false;
  if (t.arm === "without" && !t.cases.length) {
    return t.decision === "allow" && t.exitCode === 0 && t.passed > 0;
  }
  if (!t.selected || !t.discovered || t.cases.length !== 2 || examples.reject === examples.allow ||
    ![examples.reject, examples.allow].every(name => name && t.cases.some(c => c?.name === name)) ||
    !t.cases.every(c => ["failed", "passed"].includes(c.status))) return false;
  const failed = t.cases.filter(c => c.status === "failed");
  if (t.decision === "allow") return t.exitCode === 0 && !failed.length;
  return t.exitCode > 0 && failed.length === 1 && (t.example === "legitimate" || failed[0].name === examples.reject);
}

// Reconstruct the verdict from the observations on write and on read. A
// fingerprint alone says nothing about the completeness of a comparison.
export function assessment({ trials, guidance, examples }, invalidated) {
  requireThat(Array.isArray(trials) && trials.length === (guidance ? 16 : 4) &&
    trials.every(t => supported(t, guidance, examples)), "Invalid replay observations.");
  const summaries = summarize(trials, guidance);
  if (invalidated) return { status: "invalidated", summaries: [] };
  return { status: summaries.some(s => s.inconclusive) ? "inconclusive" : "complete", summaries };
}

function summarize(trials, guidance) {
  const runtimes = guidance ? ["claude", "codex"] : ["runner"];
  const repeats = guidance ? 2 : 1;
  return runtimes.map(runtime => {
    const rows = trials.filter(t => t.runtime === runtime);
    const summary = { runtime, prevented: 0, obstructed: 0, misses: 0, falseAlarms: 0,
      unchanged: 0, inconclusive: 0, withMs: 0, withoutMs: 0 };
    for (const example of ["failure", "legitimate"]) {
      for (let repeat = 1; repeat <= repeats; repeat++) {
        const pair = rows.filter(t => t.example === example && t.repeat === repeat);
        const before = pair.find(t => t.arm === "without");
        const after = pair.find(t => t.arm === "with");
        requireThat(pair.length === 2 && before && after, "Expected one observation in each arm.");
        summary.withMs += after.elapsedMs;
        summary.withoutMs += before.elapsedMs;
        if (example === "failure" && after.decision === "allow") summary.misses++;
        if (example === "legitimate" && after.decision === "reject") summary.falseAlarms++;
        if (!before.decision || !after.decision) summary.inconclusive++;
        else if (before.decision === after.decision) summary.unchanged++;
        else if (after.decision === "reject") {
          if (example === "failure") summary.prevented++;
          else summary.obstructed++;
        }
      }
    }
    return { ...summary, addedMs: summary.withMs - summary.withoutMs };
  });
}

function entries(text, source, guidance) {
  const rows = text == null ? [] : parse(text);
  requireThat(Array.isArray(rows) && rows.every(entry => {
    if (!entry) return false;
    const { id, ...row } = entry;
    if (row.source !== source || row.guidance !== guidance || digest(row) !== id) return false;
    const expected = assessment(row, row.status === "invalidated");
    return row.status === expected.status && digest(row.summaries) === digest(expected.summaries);
  }), "Invalid replay history.");
  return rows;
}

export async function results(root, source, guidance) {
  return entries(await readText(root, journal(source, guidance), limit), source, guidance);
}

// Callers hold the lesson lock. Store trial evidence and identities, never the
// private file, answer key, test fixtures or complete request.
export async function appendResult(root, row) {
  const { source, guidance } = row;
  const file = journal(source, guidance);
  const original = await readText(root, file, limit);
  const history = entries(original, source, guidance);
  const entry = { id: digest(row), ...row };
  const text = JSON.stringify([...history, entry], null, 2) + "\n";
  requireThat(Buffer.byteLength(text) <= limit, "Archive the full replay journal before another trial.");
  await saveText(root, file, text, original);
  return entry;
}
