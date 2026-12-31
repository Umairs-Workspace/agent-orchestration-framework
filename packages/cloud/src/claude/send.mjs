// The one way to reach a session in Claude's cloud (ADR-010): a message, which Claude queues. Its reply does not come back, and
// nothing is ever sent unless the operator asks for it.
import { commandError } from "@aof/contracts/error";
import { said } from "../exec.mjs";
import { placeOf } from "../records.mjs";
import { stopMessage } from "./message.mjs";
import { followClaudeRun, HOME } from "./status.mjs";

const refuse = (message, code) => { throw commandError(message, code, 409); };

// The message goes in on standard input, so nothing in it is taken for an option.
// → { archived: null }, or { archived: Claude's words } for a session that takes no more. Anything else is refused.
async function tell({ exec, session, message }) {
  const answer = await exec(["claude", "-p", "--cloud", session, "--output-format", "json"], { input: message });
  if (answer.timedOut) refuse(`Claude did not answer, so aof cannot tell whether the message was sent. Look at ${session}.`, "cloud-not-sent");
  let told = null;
  try { told = JSON.parse(answer.stdout); } catch { /* it has said it in words */ }
  if (answer.code === 0 && told?.ok === true) return { archived: null };
  const words = typeof told?.error === "string" && told.error !== "" ? told.error : said(answer) || `nothing (exit ${answer.code})`;
  // Only this means that it is over. "Not found" is also what another account is told.
  if (!/\bis archived\b/u.test(words)) refuse(`The message was not sent. Claude answered: ${words}`, "cloud-not-sent");
  return { archived: words };
}

async function reach(near, record) {
  const followed = await followClaudeRun(near, record);
  const { row, branch: { there, problem } } = followed;
  const session = () => row.session ?? refuse(there == null && problem ? `${problem}\nSo aof cannot tell which session it is. Run this again when that is put right, or look for it at ${HOME}.` : `No commit of run ${record.run} names its session yet, so aof cannot reach it. Look for it at ${HOME}.`, "cloud-session-unknown");
  // Until a later commit, the run is over.
  const archive = () => near.records.update(record.run, { archivedAt: followed.branch.tip ?? record.base });
  return { ...followed, session, archive };
}

export async function sendToClaudeRun(near, run, message) {
  const record = await near.records.read(run);
  if (placeOf(record) !== "claude") refuse(`Run ${run} is on a pool VM. Only a session in Claude's cloud takes messages.`, "cloud-run-not-on-claude");
  if (message.trim() === "") refuse(`There is nothing to send. Say it in quotes: aof cloud claude send ${run} "<message>"`, "cloud-nothing-to-send");
  const { session, archive } = await reach(near, record);
  const link = session();
  const { archived } = await tell({ exec: near.exec, session: link, message });
  if (archived == null) return { run, sent: true, session: link };
  await archive();
  return refuse(`The message was not sent. Claude answered: ${archived}\nBring the run's work home: aof cloud collect ${run}`, "cloud-session-archived");
}

// A request, because aof cannot end a session.
export async function stopClaudeRun(near, record) {
  const { row, session, archive } = await reach(near, record);
  const { run } = record;
  if (row.state === "ended") return { run, where: "claude", asked: false, result: row.result };
  if (row.state === "starting") refuse(`Run ${run} is still being started. Press Ctrl+C where it was started.`, "cloud-run-setting-up");
  const link = session();
  const { archived } = await tell({ exec: near.exec, session: link, message: stopMessage({ branch: record.runBranch }) });
  if (archived == null) return { run, where: "claude", asked: true, result: null, session: link };
  await archive();
  return { run, where: "claude", asked: false, result: "stopped" };
}
