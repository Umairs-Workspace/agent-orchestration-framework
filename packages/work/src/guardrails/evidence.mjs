import { parse } from "./history.mjs";
import { readText, saveText, withLock } from "./project.mjs";
import { digest, requireThat } from "./proposal.mjs";

function reference(row) {
  const line = value => typeof value === "string" && value.trim() && value.length <= 500 &&
    !/[\x00-\x1f\x7f\u2028\u2029]/u.test(value);
  return row && typeof row === "object" &&
    ["lesson", "revision", "source", "claim"].every(key => line(row[key])) &&
    ["peer-implementation", "observed-interaction"].includes(row.kind);
}

function readRows(text, ref) {
  const rows = text === null ? [] : parse(text);
  requireThat(Array.isArray(rows) && rows.every(row => reference(row) && row.item === ref),
    "Invalid guidance evidence for " + ref + ".");
  return rows;
}

const evidencePath = dir => dir + "/execution/guidance-evidence.json";
const answers = (row, match) => row.lesson === match.source && row.revision === match.revision && row.claim === match.claim;

export async function attachEvidence(root, dir, ref, matches) {
  if (!matches.some(m => m.claim)) return;
  const rows = readRows(await readText(root, evidencePath(dir)), ref);
  for (const match of matches) {
    if (match.claim) match.evidence = rows.findLast(row => answers(row, match)) ?? null;
  }
}

// A citation records presence only. No source is opened or executed. The
// reviewer must check both independence and whether the evidence is persuasive.
export async function citeEvidence(root, dir, ref, input, matches) {
  const row = parse(await readText(root, input));
  requireThat(reference(row) && Object.keys(row).length === 5,
    "Supply lesson, revision, exact claim, source and kind (peer-implementation or observed-interaction).");
  requireThat(matches.some(m => answers(row, m)), "No matching approved evidence requirement on this item.");
  const file = evidencePath(dir);
  await withLock(root, file + ".lock", async () => {
    const original = await readText(root, file);
    const rows = readRows(original, ref);
    const entry = { item: ref, ...row };
    if (rows.length && digest(rows.at(-1)) === digest(entry)) return;
    await saveText(root, file, JSON.stringify([...rows, entry], null, 2) + "\n", original);
  });
}
