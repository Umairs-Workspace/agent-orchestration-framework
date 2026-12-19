import { commandError } from "@aof/contracts/error";
import { parseStorySpan } from "./identity.mjs";
import { qualifiedRefsIn } from "./declared-id.mjs";
import { isLiveStreamRow, listItems } from "./discovery.mjs";
import { extractAdrBlocks } from "./phase-brief.mjs";
import { projectRelative, readText, saveText, withLock } from "./guardrails/project.mjs";
import { digest } from "./guardrails/proposal.mjs";

const ledger = "execution/decision-challenges.json";
function check(value, message) {
  if (!value) throw commandError(message, "decision-challenge-invalid", 409);
}
function fields(input, names) {
  for (const key of names) check(typeof input?.[key] === "string" && input[key].trim(), "Supply " + key + ".");
}
function validate(report) {
  const { owner, kind, decision, affected, phase } = report;
  fields(report, ["role", "clause", "decision"]);
  check(/^\d+$/u.test(owner) && ["refine", "build", "review", "verify"].includes(phase), "Supply an owner and phase.");
  check(Array.isArray(affected) && affected.length && new Set(affected).size === affected.length
    && affected.every(ref => typeof ref === "string" && (ref === owner || ref.startsWith(owner + "/"))),
  "List the affected work under this owner.");
  const [target] = qualifiedRefsIn(decision);
  check(target?.ref === decision && target.id.startsWith("ADR-") && /^\d+$/u.test(target.item), "Cite a qualified ADR.");
  check(["reliance", "request", "contradiction"].includes(kind), "Choose reliance, request or contradiction.");
  const detail = kind === "request" ? ["question"] : ["assumption", "evidence", "overturn"];
  if (kind === "contradiction") {
    check(["objective", "principle", "behaviour"].includes(report.basis), "Name the basis of the conflict.");
    detail.push("basis", "counterexample", "consequence");
  }
  fields(report, detail);
  const allowed = ["owner", "kind", "decision", "clause", "affected", "phase", "role", ...detail];
  check(Object.keys(report).every(k => allowed.includes(k)), "Unexpected decision report field.");
  return target;
}

async function inputFile(root, path) {
  const text = await readText(root, path);
  check(text, "Missing decision input file.");
  try { return JSON.parse(text); }
  catch { check(false, "Expected JSON in " + path + "."); }
}

export { history as challengeHistory };
async function history(workDir) {
  const raw = await readText(workDir, ledger);
  let records;
  try { records = raw === null ? [] : JSON.parse(raw); }
  catch { check(false, "Invalid decision history in " + ledger + "."); }
  check(Array.isArray(records), "Invalid decision history.");
  const pending = [];
  const seen = new Set();
  for (const row of records) {
    check(row?.id && !seen.has(row.id), "Invalid or repeated decision record.");
    seen.add(row.id);
    const { id, source, ...report } = row;
    check(id === digest({ source, ...report }), "Changed decision record.");
    if (row.kind === "settlement") {
      const index = pending.findIndex(entry => entry.id === row.challenge);
      checkSettlement(row, pending[index]);
      pending.splice(index, 1);
      continue;
    }
    validate(report);
    if (report.kind === "contradiction") pending.push(row);
  }
  return { raw, records, pending };
}

function unique(items, ref) {
  const matches = items.filter(row => row.ref === ref && ["milestone", "story"].includes(row.type));
  check(matches.length === 1, "Expected one decision owner or story for " + ref + ".");
  return matches[0];
}
async function readBlock(workDir, items, decision) {
  const [{ item, id }] = qualifiedRefsIn(decision);
  const path = projectRelative(workDir, unique(items, item).dir) + "/ARCHITECTURE.md";
  const architecture = await readText(workDir, path);
  const { blocks } = extractAdrBlocks(architecture?.replaceAll("\r\n", "\n"), [id]);
  check(blocks.length === 1, "Expected one block for " + decision + ".");
  return blocks[0].text.trimEnd();
}
function locate(text, clause) {
  const start = text.indexOf(clause);
  check(start > text.indexOf("\n") && start === text.lastIndexOf(clause), "Quote one unique clause in the ADR body.");
  return start;
}

export async function checkChallenges(workDir, ref) {
  if (!workDir || !ref) return;
  const { pending } = await history(workDir);
  const held = pending.find(row => affects(row, ref));
  if (held) throw commandError(held.decision + " is disputed for " + held.affected.join(", ")
    + ". Run aof work drive decision-review " + held.owner, "decision-challenge-pending", 409);
}

export async function recordChallenge({ workDir, projectRoot }, { ref: owner, challenge, challenges }) {
  if (challenges) {
    const { records, pending } = await history(workDir);
    const own = row => row.owner === owner;
    const rows = records.filter(own);
    const open = pending.filter(own);
    const summary = rows.map(row => {
      const state = row.kind === "settlement" ? row.successor ? "superseded" : "retained"
        : open.includes(row) ? "pending" : row.kind;
      const detail = row.successor?.replacement ?? row.question ?? row.counterexample ?? row.answer?.reason ?? row.evidence;
      return [row.decision, state, row.affected.join(", "), row.challenge ?? row.id, detail].join(" · ");
    });
    return { records: rows, pending: open, message: summary.join("\n") || "No decision records for " + owner };
  }
  const input = await inputFile(projectRoot, challenge);
  check(input && !Object.hasOwn(input, "owner"), "Supply the report as project JSON.");
  const report = { ...input, owner };
  validate(report);
  report.affected.sort();
  return withLock(workDir, ledger + ".lock", async () => {
    const { records, raw, pending } = await history(workDir);
    const items = await listItems(workDir);
    for (const ref of [owner, ...report.affected]) check(isLiveStreamRow(unique(items, ref)), "Name live affected work.");
    const block = await readBlock(workDir, items, report.decision);
    const effective = project(block, report.decision, records);
    const start = locate(effective, report.clause);
    const entry = { ...report, source: digest(block) };
    const id = digest(entry);
    if (!records.some(row => row.id === id)) {
      if (entry.kind === "contradiction") {
        const other = pending.find(row => {
          if (row.decision !== entry.decision) return false;
          const at = locate(effective, row.clause);
          return start < at + row.clause.length && at < start + entry.clause.length;
        });
        // Reporting the same observation from another role or phase must not buy another attempt.
        if (other && other.owner === owner && digest(other.affected) === digest(entry.affected)
            && ["clause", "counterexample", "consequence", "evidence", "assumption", "overturn"].every(key => other[key] === entry[key])) {
          return { id: other.id, state: other.kind, message: "Already pending. Run aof work drive decision-review " + owner };
        }
        check(!other, "A challenge to this clause is already open on " + other?.owner + ". Resolve " + other?.id + " first.");
      }
      records.push({ id, ...entry });
      await saveText(workDir, ledger, JSON.stringify(records, null, 2) + "\n", raw);
    }
    return { id, state: report.kind, message: report.kind + " " + id + " for " + report.affected.join(", ")
      + (report.kind === "contradiction" ? ". Run aof work drive decision-review " + owner : "") };
  });
}

export async function challengeSubject(workDir, owner, runs = []) {
  if (!workDir) return null;
  const { pending, records } = await history(workDir);
  const report = pending.find(row => row.owner === owner);
  if (!report) return null;
  const block = await readBlock(workDir, await listItems(workDir), report.decision);
  check(digest(block) === report.source, "The disputed ADR changed. Restore the reviewed record before proceeding.");
  const effective = project(block, report.decision, records);
  locate(effective, report.clause);
  const revision = report.id;
  const attempts = runs.filter(run => run.itemRef === owner && run.retryOf == null && run.brief?.coordinated
    && run.brief.phase === "decision-review" && run.brief.decisionReview?.challenge === revision);
  return { owner, revision, challenge: report, block: effective, members: [{ id: report.decision, kind: "challenge", hash: revision }],
    used: attempts.length, owed: true, obligation: true, state: "outstanding" };
}

// A settlement is appended after the original report. Replay in file order,
// always against the unedited source, including when a successor is itself challenged.
function project(original, decision, records) {
  let text = original;
  for (const row of records) {
    if (row.kind !== "settlement" || row.decision !== decision) continue;
    check(row.source === digest(original), "The source of " + decision + " changed after reconciliation.");
    if (!row.successor) continue;
    const at = locate(text, row.clause);
    text = text.slice(0, at) + row.successor.replacement + text.slice(at + row.clause.length);
  }
  return text;
}

// Start and resume can select a range. Hold it only if it includes work
// covered by the disputed choice. Compare numeric identities across padding.
function affects(row, ref) {
  const span = parseStorySpan(ref);
  if (span) return span.driver === Number(row.owner) && row.affected.some(target => {
    const story = parseStorySpan(target);
    return target === row.owner || (story && story.lo <= span.hi && span.lo <= story.hi);
  });
  const range = /^(\d+)(?:-(\d+))?$/u.exec(ref);
  if (range) return Number(range[1]) <= Number(row.owner) && Number(row.owner) <= Number(range[2] ?? range[1]);
  return row.affected.includes(ref) || row.affected.includes(ref.split("/")[0]);
}

export async function currentDecisions(workDir, ref) {
  if (!workDir) return [];
  const { records, pending } = await history(workDir);
  const refs = new Set(records.filter(row => !ref || affects(row, ref)
    || (row.kind === "settlement" && row.decision.split("/")[0] === ref.split("/")[0])).map(row => row.decision));
  if (!refs.size) return [];
  const items = await listItems(workDir);
  return Promise.all([...refs].map(async decision => {
    const original = await readBlock(workDir, items, decision);
    const text = project(original, decision, records);
    const held = pending.filter(row => row.decision === decision && (!ref || affects(row, ref)));
    const warning = held.length ? "Disputed for " + held.flatMap(row => row.affected).join(", ") + ". Check the challenge before relying on this ADR." : "";
    return { decision, original, text, summary: text.slice(text.indexOf("\n") + 1).trim(), warning };
  }));
}

function checkSettlement(row, report) {
  check(report && row.owner === report.owner && row.decision === report.decision && row.source === report.source
    && row.clause === report.clause && digest(row.affected) === digest(report.affected), "Settlement does not match its challenge.");
  fields(row, ["reviewRunId", "resolutionRunId"]);
  if (row.answer?.action === "keep") {
    check(!row.successor, "A retained clause cannot be replaced.");
    fields(row.answer, ["reason", "evidence"]);
  } else {
    check(row.answer?.action === "return", "Expected a current operator disposition.");
    fields(row.successor, ["replacement", "reason", "assumption", "evidence", "overturn"]);
    check(row.successor.replacement.trim() !== row.clause.trim() && !/[\r\n]/u.test(row.successor.replacement),
      "Supply a changed clause on one line.");
  }
  check(Array.isArray(row.work) && row.work.length === report.affected.length
    && report.affected.every(ref => row.work.some(e => e?.ref === ref)), "Reconcile every affected work item once.");
  for (const entry of row.work) fields(entry, ["contract", "check", "result", "contractHash", "checkHash"]);
}

async function evidence(workspace, items, work) {
  const { projectRoot } = workspace;
  check(Array.isArray(work), "List contract and check evidence.");
  return Promise.all(work.map(async entry => {
    fields(entry, ["ref", "contract", "check", "result"]);
    const { ref, contract, check: test, result } = entry;
    const item = unique(items, ref);
    const prefix = projectRelative(projectRoot, item.dir) + "/";
    const relative = contract.slice(prefix.length);
    check(contract.startsWith(prefix) && (relative === (item.type === "story" ? "STORY.md" : "SPEC.md")
      || /^tasks\/[^/]+\.feature$/u.test(relative)), "Cite the affected contract for " + ref + ".");
    const contractText = await readText(projectRoot, contract);
    const testText = await readText(projectRoot, test);
    check(contractText?.trim() && testText?.trim() && test !== contract, "Cite a nonempty contract and a separate check.");
    return { ref, contract, check: test, result, contractHash: digest(contractText), checkHash: digest(testText) };
  }));
}

export async function reconcileChallenge(workspace, item, input, readRuns) {
  const { workDir, projectRoot } = workspace;
  const request = await inputFile(projectRoot, input);
  return withLock(workDir, ledger + ".lock", async () => {
    const { records, raw, pending } = await history(workDir);
    const subject = await challengeSubject(workDir, item.ref);
    check(subject && request?.id === subject.revision, "Reconcile the current challenge ID.");
    const { challenge, revision } = subject;
    const runs = (await readRuns(item)).filter(run => run.itemRef === item.ref && !run.retryOf && run.state === "done"
      && run.brief?.decisionReview?.challenge === revision);
    const resolution = runs.findLast(run => run.brief.phase === "decision-resolution" && run.brief.decisionProgress?.revision === revision);
    const progress = resolution?.brief.decisionProgress;
    const review = runs.find(run => run.runId === progress?.reviewRunId && run.brief.phase === "decision-review" && run.brief.coordinated);
    const result = review?.brief.decisionReviewResult;
    const answer = progress?.answers?.[0];
    check(result?.status === "complete" && result.kind === "decision-review" && result.reviewRunId === review.runId
      && result.revision === revision && result.owner === item.ref && progress.owner === item.ref
      && answer?.id === "challenge" && answer.decisionId === challenge.decision && !answer.by
      && progress.state === (answer.action === "keep" ? "retained" : "returned"),
      "Resolve the independent review with the current operator token first.");
    const { owner, source, decision, clause, affected } = challenge;
    const row = { kind: "settlement", challenge: revision, owner, source, decision, clause, affected,
      reviewRunId: review.runId, resolutionRunId: resolution.runId, answer,
      work: await evidence(workspace, await listItems(workDir), request.work), successor: request.successor ?? null };
    checkSettlement(row, challenge);
    // A successor must itself be addressable, and must leave queued clauses addressable.
    if (row.successor) {
      const at = locate(subject.block, clause);
      const changed = subject.block.slice(0, at) + row.successor.replacement + subject.block.slice(at + clause.length);
      locate(changed, row.successor.replacement);
      for (const other of pending) {
        if (other.decision === decision && other.id !== revision) locate(changed, other.clause);
      }
    }
    const id = digest(row);
    records.push({ id, ...row });
    await saveText(workDir, ledger, JSON.stringify(records, null, 2) + "\n", raw);
    return { id, state: progress.state, message: "Reconciled " + decision + " for " + affected.join(", ") + "." };
  });
}
