import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { writeText } from "@aof/foundation/fs";
import { isNotFinishedRow, parseRegressionRows, regressionLaunchRows, regressionRecordPath } from "../regression-record.mjs";

// Only a hold can be stored here. An approval must always come from the
// existing operator answer reader, never from a project file or an option.
// An environment variable may only NAME the session whose transcript that reader reads.
async function directory(projectRoot, record) {
  return record?.decisionDirectory ? record.decisionDirectory(projectRoot) : path.join(projectRoot, ".tmp", "gate-requests");
}

function requestFile(dir, token) {
  return path.join(dir, encodeURIComponent(token) + ".json");
}

async function readHold(file) {
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

function stop(state, detail, message) {
  const error = commandError(message, "regression-gate-" + state, 409);
  error.detail = { ...detail, state };
  throw error;
}

function explanation({ launches, commit, reason, budgetMinutes, token, remaining }) {
  const last = launches.at(-1);
  const samples = launches.map(row => /· ([\d.]+) min\b/u.exec(row.detail)?.[1])
    .filter(Boolean).map(minutes => Math.round(Number(minutes) * 60_000));
  const estimateMs = samples.at(-1) ?? null;
  const remainingMs = remaining ?? (budgetMinutes && samples.length === launches.length
    ? Math.max(0, budgetMinutes * 60_000 - samples.reduce((sum, ms) => sum + ms, 0)) : null);
  return {
    token, estimateMs, remainingMs, fits: remainingMs == null || estimateMs == null ? null : estimateMs <= remainingMs,
    uncovered: "The required full inventory lacks a current pass. No targeted plan covers it.",
    alternatives: isNotFinishedRow(last)
      ? "Check --resume first. A checkpoint needs the same content and inventory."
      : "Use aof test --failed --dry-run for diagnosis. There is no interrupted run to resume.",
    changed: (!last ? "First gate for " + commit : last.commit === commit ? "Same revision " + commit : last.commit + " to " + commit) + " · " + reason,
  };
}

export async function confirmLaunch({ item, projectRoot, record, launches, answers, commit, reason, budgetMinutes, remaining }) {
  const number = launches.length + 1;
  const token = item.ref + " G" + number;
  const affirmative = "Run gate " + number;
  const reopen = "Reopen gate " + number;
  const dir = await directory(projectRoot, record);
  const file = requestFile(dir, token);
  await mkdir(dir, { recursive: true });
  const detail = explanation({ launches, commit, reason, budgetMinutes, token, remaining });
  const previous = await readHold(file);
  // A malformed local hold can never supply consent or cancel a decline.
  if (previous && (previous.token !== token || !["pending", "declined", "reopened"].includes(previous.state))) {
    stop("pending", detail, token + " has an invalid decision record. Inspect the existing request.");
  }
  let state = previous?.state;
  let at = previous?.at;
  // A restart may supply the entire old transcript or only its latest answer.
  // A decline survives both. Reopening and consent are separate operator actions.
  for (const answer of answers.filter(entry => entry.token === token)) {
    if (at && !(Date.parse(answer.at) > Date.parse(at))) continue;
    if (answer.answer === affirmative) {
      if (state !== "declined") state = "approved";
    } else {
      state = answer.answer === reopen ? "reopened" : "declined";
      at = answer.at;
    }
  }
  if (state === "approved") return { token, reason };
  if (state === "declined" || state === "reopened") {
    await writeText(file, JSON.stringify({ token, state, at }));
    stop(state, detail, state === "declined"
      ? "The operator declined " + token + ". Do not repeat the request or run an equivalent trial. Use focused checks."
      : token + " was reopened. A separate operator approval is still required.");
  }
  if (!previous) {
    try {
      await writeFile(file, JSON.stringify({ token, state: "pending" }), { flag: "wx" });
      const ordinal = ["", "first", "second", "third", "fourth"][number] ?? number + "th";
      const question = token + " · Run a " + ordinal + " whole-tree gate for milestone " + item.ref + "?";
      const budget = detail.fits == null ? "The estimate or remaining budget is unknown."
        : "Estimate " + detail.estimateMs + " ms, remaining " + detail.remainingMs + " ms, fits " + detail.fits + ".";
      stop("confirmation-missing", { ...detail, question, affirmative },
        [detail.uncovered, detail.alternatives, detail.changed, budget, question,
          'Affirmative option: "' + affirmative + '". --again alone confirms nothing.'].join(" "));
    } catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  stop("pending", detail, token + " is already pending. Use the existing request. Do not ask again.");
}

// The gate calls the runner without a stream reader after its own approval.
// Only direct whole-inventory requests need to inspect active holds.
export async function heldTrial({ projectRoot, record, items }) {
  const dir = await directory(projectRoot, record);
  const names = await readdir(dir).catch(error => { if (error.code === "ENOENT") return []; throw error; });
  if (!names.length) return null;
  for (const item of await items()) {
    if (item.type !== "milestone" || item.status === "done" || !item.dir) continue;
    if (!names.some(name => name.startsWith(encodeURIComponent(item.ref + " G")))) continue;
    const file = regressionRecordPath(item.dir);
    const text = await readFile(file, "utf8").catch(error => { if (error.code !== "ENOENT") throw error; });
    if (!text) continue;
    const number = regressionLaunchRows(parseRegressionRows(text, file)).length + 1;
    const token = item.ref + " G" + number;
    const hold = await readHold(requestFile(dir, token));
    if (hold) return { code: "regression-gate-" + hold.state,
      message: token + " is " + hold.state + ". Use focused checks or the existing gate decision. Nothing ran." };
  }
  return null;
}
