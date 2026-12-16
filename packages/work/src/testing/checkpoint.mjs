// The sharded runner supplies versioned progress alongside its report. Other
// projects can still use the original file-list resume contract.
import { createHash } from "node:crypto";

const digest = data => createHash("sha256").update(data).digest("hex");
export const evidenceDigest = evidence => digest(JSON.stringify(evidence));

function check(valid) {
  if (!valid) throw new Error("Invalid or incomplete sharded checkpoint");
}

// Treat the worker's data as untrusted. Index by ordinal, not display name:
// several chunks can have the same file name, and a pack has several files.
function inventorySummary({ inventory, total, states }) {
  check(Number.isSafeInteger(total) && total > 0 && Array.isArray(inventory) && inventory.length);
  check(typeof states === "string" && /^[niprf]+$/u.test(states) && states.length === inventory.length);
  const seen = new Set(), lanes = new Set(), files = new Set();
  const notFinished = [], notStarted = [], failed = [], pendingRetry = [];
  let rerun = 0, completed = 0, noLanes = true;
  for (const [index, group] of inventory.entries()) {
    const state = states[index], due = state !== "p";
    const names = [];
    if (group.lane != null) {
      check(!group.files && typeof group.lane === "string" && group.lane && !lanes.has(group.lane));
      lanes.add(group.lane);
      names.push(group.lane);
      if (due) noLanes = false;
    } else {
      check(Array.isArray(group.files) && group.files.length > 0);
      for (const { key, positions } of group.files) {
        check(typeof key === "string" && !/[\0\r\n\\]/u.test(key) && !key.startsWith("-")
          && !key.split("/").some(part => !part || part === "." || part === ".."));
        check(Array.isArray(positions) && positions.length > 0);
        for (const position of positions) {
          const identity = key + "\0" + position;
          check(Number.isSafeInteger(position) && position >= 0 && !seen.has(identity));
          seen.add(identity);
        }
        if (due) files.add(key);
        else completed += positions.length;
        names.push(key);
      }
    }
    if (due) rerun++;
    if (state === "n") notStarted.push(names.join(", "));
    if (state === "f") failed.push(...names);
    if (state === "r") pendingRetry.push(...names);
    if (state === "i" || state === "r") notFinished.push(...names);
  }
  check(seen.size === total);
  return { total: inventory.length, rerun, noLanes, files: [...files].sort(), notFinished, notStarted,
    pendingRetry, failed, completed, registered: total };
}

// Legacy projects declare their own unit and lane maps. They predate counts,
// but an empty object, a missing inventory or contradictory counts never suffice.
export function legacyReport(report) {
  const name = value => typeof value === "string" && value.length > 0 && !/[\r\n\0]/u.test(value);
  if (!report?.units || typeof report.units !== "object" || Array.isArray(report.units)
      || !Array.isArray(report.lanes) || !Array.isArray(report.notFinished) || !Array.isArray(report.notStarted)) return false;
  const entries = Object.entries(report.units);
  const known = new Set(report.lanes);
  if (!entries.length || !report.lanes.every(name)) return false;
  for (const [unit, files] of entries) {
    if (!name(unit) || !Array.isArray(files) || (!files.length && !known.has(unit)) || !files.every(name)) return false;
    known.add(unit);
    for (const file of files) known.add(file);
  }
  return [...report.notFinished, ...report.notStarted].every(key => known.has(key));
}

export async function loadReport(read, file, previous) {
  if (!file) return {};
  try {
    const report = JSON.parse(await read(file, "utf8"));
    if (!report?.checkpoint) {
      check(!previous && legacyReport(report) && !("checkpoint" in report));
      // An interrupted v1 report cannot downgrade to the legacy contract.
      const progress = await read(file + ".progress", "utf8").catch(error => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      check(progress === null);
      const counted = "registered" in report || "executed" in report;
      const complete = !report.stopped && !report.notFinished.length && !report.notStarted.length
        && (!counted || (Number.isSafeInteger(report.executed) && report.executed > 0 && report.registered === report.executed));
      return { report, complete };
    }
    const checkpoint = report.checkpoint;
    check(checkpoint.version === 1 && typeof checkpoint.attempt === "string" && checkpoint.attempt);
    const { progress: states, checksum } = JSON.parse(await read(file + ".progress", "utf8"));
    check(checksum === digest(evidenceDigest(checkpoint) + states));
    const { inventory, total, logs } = checkpoint;
    const summary = inventorySummary({ inventory, total, states });
    if (previous) {
      check(previous.total === total && evidenceDigest(previous.inventory) === evidenceDigest(inventory));
      check([...previous.states].every((state, i) => state !== "p" || states[i] === "p"));
    }
    const continuation = { ...checkpoint, states };
    const carried = previous ? inventorySummary(previous).completed : 0;
    const complete = !summary.rerun && report.stopped === false && report.executed === total - carried
      && report.registered === report.executed && report.registeredTotal === total
      && [report.failures, report.notFinished, report.notStarted].every(list => Array.isArray(list) && !list.length);
    return { report, continuation, summary: { ...summary, carried, logs }, complete };
  } catch {
    return { invalid: true };
  }
}

export function recoverCheckpoint(attachment, expected) {
  if (!expected || expected !== evidenceDigest(attachment)) return null;
  try {
    const summary = inventorySummary(attachment);
    if (!summary.rerun || summary.failed.length) return null;
    return { ...summary, checkpoint: attachment };
  } catch {
    return null;
  }
}
