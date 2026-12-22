// 236/ADR-003. The caller resolves the owner's records and supplies them oldest
// first. The SPEC describes obligations only. No prose in it can discharge one.
import { SPEC_SIGN_OFF } from "../records.mjs";
import { completedStepRun } from "../plan-gate.mjs";

const nonblank = value => typeof value === "string" && value.trim() !== "";
const timestamp = value => nonblank(value) && Number.isFinite(Date.parse(value));
const rows = value => Array.isArray(value) ? value : [];
const sameBasis = (record, basis) => record?.owner === basis.owner &&
  record.revision === basis.revision && record.content === basis.content;
// The loop declares a run's phase under `brief.loop`; a run minted by hand names it on the brief itself. Evidence
// is judged the same whichever door minted the run.
export const runPhase = run => run?.brief?.loop?.phase ?? run?.brief?.phase ?? null;
const usableRun = run => run.state === "running" || completedStepRun(run);

function invalid(message) {
  throw Object.assign(new Error("SPEC.md ## Acceptance — " + message), { code: "spec-results-invalid", status: 400 });
}

// Reject an unrecognised line rather than accepting only the promises we could
// parse. Fenced examples outside Acceptance cannot introduce a real contract.
export function specResults(text) {
  const results = [];
  const ids = new Set();
  let inside = false;
  let seen = false;
  let fence = null;
  const body = String(text ?? "").replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u, "")
    .replace(/<!--[\s\S]*?-->/gu, "");
  for (const line of body.split(/\r?\n/u)) {
    if (!inside) {
      if (fence) {
        if (line.trim().startsWith(fence) && [...line.trim()].every(c => c === fence[0])) fence = null;
        continue;
      }
      fence = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
      if (fence) continue;
    }
    if (/^ {0,3}#{1,2}(?:\s|$)/u.test(line)) {
      inside = /^ {0,3}##\s+Acceptance\s*$/iu.test(line);
      if (inside && seen) invalid("duplicate section. Keep all results in one section.");
      seen ||= inside;
      continue;
    }
    if (!inside || !line.trim()) continue;
    const match = /^ {0,3}-\s+\[([A-Za-z0-9][A-Za-z0-9_-]*)\]\s+(agent|human|test)\s+([^|]*?)\|\s*(.+)$/u.exec(line);
    const [, id, verifier, name, description] = match ?? [];
    if (!description?.trim() || (verifier === "test") !== Boolean(name.trim())) {
      invalid(`Uncovered result "${line.trim()}". Use - [id] agent | result, - [id] human | result or - [id] test exact case | result.`);
    }
    if (ids.has(id)) invalid(`duplicate result [${id}]. Give each promise a unique id.`);
    ids.add(id);
    results.push({ id, verifier, description: description.trim(), ...(verifier === "test" ? { case: name.trim() } : {}) });
  }
  if (!seen || !results.length) invalid("list at least one observable result and its required verifier.");
  return results;
}

// A stale record is useful to explain a refusal, but cannot replace a verdict
// on this basis. A different owner is never relevant, even for the same case.
function latest(records, basis, covers) {
  const relevant = records.filter(r => r?.owner === basis.owner && covers(r));
  return relevant.findLast(r => sameBasis(r, basis)) ?? relevant.at(-1);
}

function testCheck(result, basis, tests) {
  const record = latest(tests, basis, t => rows(t.cases).some(c => c?.name === result.case));
  if (!record) return `run test "${result.case}" for ${basis.owner}`;
  const label = `test ${record.id} (${result.case})`;
  if (!sameBasis(record, basis)) return `${label} is stale. Rerun it on the current revision`;
  const cases = record.cases.filter(c => c?.name === result.case);
  if (cases.length !== 1 || cases[0].status !== "passed") return `${label} failed or has no unique passing result`;
  if (!nonblank(record.id) || !timestamp(record.instant)) return `${label} needs a recorded id and time`;
  return { ...result, testId: record.id, href: record.href, instant: record.instant, observed: cases[0].status };
}

function agentCheck(result, basis, observations, verifyRuns) {
  const record = latest(observations, basis, o => rows(o.checks).some(c => c?.id === result.id));
  if (!record) return `record an agent observation on a verify run for ${basis.owner}`;
  const label = `verify run ${record.runId}`;
  if (!sameBasis(record, basis)) return `${label} has a stale observation. Repeat the check`;
  const run = verifyRuns.find(r => r.runId === record.runId);
  if (!run) return `${label} must be running or done for ${basis.owner} on the checked revision`;
  const checks = record.checks.filter(c => c?.id === result.id);
  const check = checks[0];
  if (checks.length !== 1 || check.verdict !== "pass") return `${label} failed or has no unique passing observation`;
  if (!nonblank(record.actor) || !timestamp(record.instant) || !nonblank(check.procedure) || !nonblank(check.observed)) {
    return `${label} needs an actor, time, procedure and observed result`;
  }
  return { ...result, runId: run.runId, href: record.href, actor: record.actor, instant: record.instant,
    procedure: check.procedure, observed: check.observed };
}

function humanCheck(result, basis, runs) {
  const run = runs.findLast(r => {
    const approval = r.brief?.approve;
    return runPhase(r) === "approve" && approval?.before === "verify" &&
      sameBasis(approval.spec, basis) && rows(approval.spec.ids).includes(result.id);
  });
  if (!run) return `awaiting an operator answer for ${basis.owner} on the current revision`;
  const ask = rows(run.asks).at(-1);
  const label = `approval run ${run.runId}`;
  if (!nonblank(ask?.by) || !timestamp(ask.answeredAt) || !nonblank(ask.answer) ||
      !nonblank(ask.question) || !/\bApprove\b/iu.test(ask.question) || !ask.question.includes(`[${result.id}]`) ||
      (ask.phase != null && ask.phase !== "approve")) {
    return `${label} needs a recorded operator answer to this question`;
  }
  if (!usableRun(run) || ask.answer.trim().toLowerCase() !== "approve") {
    return `${label} has no standing operator approval. Ask again`;
  }
  return { ...result, runId: run.runId, href: run.href, actor: ask.by, instant: ask.answeredAt, observed: ask.answer };
}

export function evaluateSpec({ results, owner, revision, content, runs = [], tests = [], observations = [] }) {
  const basis = { owner, revision, content };
  const checks = [];
  const missing = [];
  if (!rows(results).length) missing.push("SPEC.md ## Acceptance needs an observable result");
  if (![owner, revision, content].every(nonblank)) {
    return { checks, missing: [...missing, "Provide the owner, assessed revision and tested content"], verifyRun: null };
  }
  const owned = runs.filter(r => r?.itemRef === owner && nonblank(r.runId));
  const verifyRuns = owned.filter(r => runPhase(r) === "verify" &&
    r.brief.deliveryRevision === revision && usableRun(r));
  const verifyRun = verifyRuns.at(-1) ?? null;
  if (!verifyRun) missing.push(`Start a verify run for ${owner} on the assessed revision`);
  for (const result of rows(results)) {
    let verdict;
    switch (result.verifier) {
      case "test": verdict = testCheck(result, basis, tests); break;
      case "agent": verdict = agentCheck(result, basis, observations, verifyRuns); break;
      case "human": verdict = humanCheck(result, basis, owned); break;
      default: verdict = "choose agent, test or human as the verifier";
    }
    if (typeof verdict === "string") missing.push(`[${result.id}] ${verdict}`);
    else checks.push(verdict);
  }
  return { checks, missing, verifyRun };
}

// Keep each value in its own cell. Evidence may include copied Markdown,
// HTML or line breaks. Only links supplied by the record reader are active.
function cell(value) {
  return String(value).trim().replace(/\s+/gu, " ")
    .replace(/[&<>|\\`*_[\]~]/gu, char => `&#${char.charCodeAt(0)};`);
}

function link(label, href) {
  if (!nonblank(href) || !href.split("/").every(part => /^[A-Za-z0-9._-]+$/u.test(part) && part !== "." && part !== "..")) {
    throw new Error(`Missing or invalid relative evidence link for ${label}`);
  }
  return `[${cell(label)}](${href})`;
}

function evidence(check) {
  const { verifier, actor, instant, href, runId, testId } = check;
  if (verifier === "test") return `Automated · ${link("test " + testId, href)} · ${cell(check.case)} · ${cell(instant)}`;
  const kind = verifier === "human" ? "Operator approval" : "Agent observation";
  return `${kind} · ${cell(actor)} · ${link("run " + runId, href)} · ${cell(instant)}`;
}

export function renderSignOff({ checks, verifyRun, owner, revision, content, actor, at }) {
  if (!checks?.length || !verifyRun || ![actor, owner, revision, content].every(nonblank) || !timestamp(at)) {
    throw new Error("Spec acceptance requires successful checks, verify run, owner, revision, content, actor and time");
  }
  const lines = [SPEC_SIGN_OFF, "", "| Result | Observed | Evidence |", "| --- | --- | --- |"];
  for (const check of checks) {
    const procedure = check.verifier === "agent" ? cell(check.procedure) + " → " : "";
    lines.push(`| ${cell(check.id)} · ${cell(check.description)} | PASS · ${procedure}${cell(check.observed)} | ${evidence(check)} |`);
  }
  const run = link("verify run " + verifyRun.runId, verifyRun.href);
  lines.push("", `Accepted by ${cell(actor)} at ${cell(at)} for ${cell(owner)} · ${run} · revision ${cell(revision)} · content ${cell(content)}.`, "");
  return lines.join("\n");
}
