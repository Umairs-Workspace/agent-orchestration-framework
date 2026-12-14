import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { DECISIONS_DOC, DECISION_ID, readDecisions } from "@aof/contracts/decision-record";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { headingCaptureRe } from "./declared-id.mjs";
import { extractAdrBlocks } from "./phase-brief.mjs";

const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const adrHeading = headingCaptureRe("ADR");
const replaces = new RegExp(String.raw`\b(?:supersedes?|replaces?)\s+(${DECISION_ID})\b`, "iu");

export function decisionOwner(item) {
  if (item.type === "milestone") return { ref: item.ref, dir: item.dir };
  if (item.type !== "story") return null;
  const [ref, child] = item.ref.split("/");
  return { ref, dir: child == null ? item.dir : path.resolve(item.dir, "../..") };
}

// An ambiguous run id (including one reused on another node) proves nothing.
// Callers supply run records from the owner and its children.
function operational(entry, runs, owner) {
  let stage = entry.stage;
  if (stage == null) {
    const id = /^run\s+(\S+)$/u.exec(entry.taken)?.[1];
    const matches = id ? runs.filter(run => run.runId === id && (run.itemRef == null || run.itemRef === owner || run.itemRef.startsWith(owner + "/"))) : [];
    if (matches.length === 1) {
      const brief = matches[0].brief;
      stage = currentRunPhase(brief?.loop?.phase ?? brief?.phase);
    }
  }
  return stage === "build" || stage === "verify";
}

function adrContent(block) {
  return block.replace(/^\s*(?:```|~~~)(?:mermaid|plantuml|dot)\b[^]*?^(?:```|~~~)\s*$/gmu, "\n")
    .replace(/<!--[^]*?-->/gu, "")
    .replace(/^\s*!\[[^\]]*\]\([^)]+\)\s*$/gmu, "\n")
    .replace(/^- \*\*Review disposition:\*\*.*$/gmu, "")
    .replace(/\n{3,}/gu, "\n\n").trim();
}

// Only hashes and identifiers travel with evidence. The source remains in the
// two owner documents. Never treat a broken document as a first empty set.
export function decisionRevision({ owner, architecture = "", decisions = "", runs = [] }) {
  const members = [], problems = [];
  const add = (kind, id, content) => {
    if (members.some(member => member.id === id)) problems.push({ code: "duplicate", id });
    else members.push({ kind, id, hash: hash(content) });
  };
  const text = architecture.replaceAll("\r\n", "\n");
  const ids = text.split("\n").map(line => adrHeading.exec(line)?.[1]).filter(Boolean);
  for (const block of extractAdrBlocks(text, ids).blocks) add("adr", block.id, adrContent(block.text));

  const register = readDecisions(decisions);
  for (const line of register.malformed ?? []) problems.push({ code: "malformed-register", line });
  // A later stage label cannot hide a reviewed choice or revive a clean subset.
  const reviewed = new Set();
  for (const run of runs) {
    const result = run.brief?.decisionReviewResult;
    if (run.itemRef !== owner || run.retryOf != null || run.state !== "done" || !run.brief?.coordinated
        || result?.kind !== "decision-review" || result.reviewRunId !== run.runId
        || result.owner !== owner || result.status !== "complete") continue;
    for (const member of result.members ?? []) if (member.kind === "decision") reviewed.add(member.id);
  }
  const included = [], excluded = [];
  for (const entry of register.entries) {
    if (!entry.complete) problems.push({ code: "incomplete", id: entry.id, fields: entry.missing });
    const target = replaces.exec(entry.settles + " " + entry.decision)?.[1]?.toUpperCase();
    if (!reviewed.has(entry.id) && operational(entry, runs, owner)) excluded.push({ id: entry.id, target });
    else {
      const { id, question, settles, decision, evidence, why } = entry;
      included.push({ id, target });
      add("decision", id, [question, settles, decision, evidence, why]);
    }
  }
  for (const id of register.duplicates) {
    if (!problems.some(problem => problem.code === "duplicate" && problem.id === id)) problems.push({ code: "duplicate", id });
  }
  for (const { id, target } of excluded) {
    if (target && !included.some(entry => entry.target === target || entry.target === id)) {
      problems.push({ code: "superseding-decision-required", id, target });
    }
  }
  members.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const version = 1;
  const revision = problems.length ? null : hash([version, owner, members]);
  return { version, owner, revision, members, problems };
}

export async function readDecisionRevision(item, { read = readFile, runs = [] } = {}) {
  const owner = decisionOwner(item);
  if (owner == null) return null;
  const errors = [];
  const document = async file => {
    try { return await read(path.join(owner.dir, file), "utf8"); }
    catch (error) {
      if (error.code !== "ENOENT") errors.push({ code: "unreadable", file });
      return "";
    }
  };
  const architecture = await document("ARCHITECTURE.md");
  const decisions = await document(DECISIONS_DOC);
  const current = decisionRevision({ owner: owner.ref, architecture, decisions, runs });
  if (errors.length) return { ...current, revision: null, problems: [...errors, ...current.problems] };
  return current;
}

// Compare to the last reviewed membership, never to a prior failed check.
// An operator waiver has its own result and cannot be presented as a clean pass.
export function compareDecisionRevision(current, { evidence = null, previous = evidence } = {}) {
  if (current == null) return { state: "exempt", owed: false };
  const known = previous?.owner === current.owner ? previous.lastKnown ?? previous.members ?? [] : [];
  const before = new Map(known.map(member => [member.id, member.hash]));
  const after = new Map(current.members.map(member => [member.id, member.hash]));
  const added = [...after.keys()].filter(id => !before.has(id));
  const edited = [...after.keys()].filter(id => before.has(id) && before.get(id) !== after.get(id));
  const removed = [...before.keys()].filter(id => !after.has(id));
  const matches = evidence?.kind === "decision-review" && evidence.owner === current.owner
    && current.revision != null && evidence.revision === current.revision;
  let state = "outstanding";
  if (current.problems.length) state = "invalid";
  else if (!after.size && !before.size) state = "exempt";
  else if (after.size && matches && evidence.verdict === "clean") state = "covered";
  else if (after.size && matches && evidence.verdict === "waived" && typeof evidence.reason === "string" && evidence.reason.trim()) state = "waived";
  const owed = state === "outstanding" || state === "invalid";
  const lastKnown = owed && known.length ? known : current.members;
  return { ...current, lastKnown, added, edited, removed, state, owed };
}
