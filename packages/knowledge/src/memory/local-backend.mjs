import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { recall as retrievalRecall } from "./local-retrieval.mjs";
import { RECORD_CORPORA } from "../engine.mjs";

// 233/ADR-003: both backends read the effective block before ranking. Rebuilding
// the derived store still reads the original ARCHITECTURE.md, so its age cannot
// tell us whether a clause has changed. Preserve the indexed source and origin.
export async function projectDecisionRecords(records, workDir, currentDecisions) {
  if (!Array.isArray(records)) return [];
  if (!workDir || !currentDecisions || !records.some(record => record.recordType === "adr")) return records;
  const decisions = await currentDecisions(workDir);
  if (!decisions.length) return records;
  const byRef = new Map(decisions.map(entry => [entry.decision, entry]));
  return records.map(record => {
    if (record.recordType !== "adr") return record;
    const effective = byRef.get(record.item + "/" + record.id);
    if (!effective) return record;
    const warning = effective.warning ? effective.warning + "\n" : "";
    return { ...record, text: warning + effective.text, summary: warning + effective.summary };
  });
}

// Configured application services are supplied by core; construction performs no I/O.
export function createLocalBackend({ reindex, status, memoryIndexPath, currentDecisions }) {
// The `local` memory backend — the integration GLUE composing the two halves of
// milestone 05's local backend behind the frozen interface (ADR-003):
//   - story 01 (`local-indexing.mjs`) owns reindex/status + the derived index.
//   - story 02 (`local-retrieval.mjs`) owns recall/ranking over that index.
//
// The default export is EXACTLY { name, corpora, recall, reindex, status } (ADR-003 as amended
// by 179/ADR-003, enforced by acd-memory-backend-interface). `corpora` is the shared record
// declaration the knowledge-engine port routes by. The backend loads the
// derived records and projects current clauses before calling pure retrieval.
// The seam (story 00) reaches this module only through the four interface
// methods and never reads the index file directly.

// Load the frozen index document the indexer wrote (ADR-005). An absent or
// corrupt store reads as an empty corpus — recall never throws on no index
// (mirrors `status`, which also tolerates an absent store).
async function loadIndex(projectRoot) {
  const storePath = memoryIndexPath(projectRoot);
  if (!existsSync(storePath)) return { records: [] };
  try {
    return JSON.parse(await readFile(storePath, "utf8"));
  } catch {
    return { records: [] };
  }
}

// Injected records take the same projection path as the on-disk index.
async function recall(query, scope, opts, ctx = {}) {
  const records = Array.isArray(ctx.records) ? ctx.records : (await loadIndex(ctx.projectRoot))?.records;
  return retrievalRecall(query, scope, opts, {
    records: await projectDecisionRecords(records, ctx.workDir, currentDecisions)
  });
}

const defaultBackend = {
  name: "local",
  corpora: RECORD_CORPORA,
  recall,
  reindex,
  status
};

return { default: defaultBackend };
}
