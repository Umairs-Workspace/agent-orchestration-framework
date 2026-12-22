import { attachEvidence, citeEvidence } from "./evidence.mjs";
import { buildLessons } from "./build-lessons.mjs";
import { parseStorySpan } from "../identity.mjs";
import { isLiveStreamRow, listItems } from "../discovery.mjs";
import { parseFrontmatter, recordDoc } from "../records.mjs";
import { listApprovedGuidance } from "./guidance.mjs";
import { projectRelative, readText } from "./project.mjs";
import { requireThat } from "./proposal.mjs";

const phases = ["refine", "build", "review", "verify"];
const list = value => Array.isArray(value) ? value : value ? [value] : [];
const words = value => " " + String(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";

// Match only the small path language accepted during review. A bare
// directory matches descendants, never a sibling with a similar name.
function covers(selector, path) {
  const parts = selector.split("/");
  const file = path.split("/");
  if (!selector.includes("*")) return path === selector || path.startsWith(selector + "/");
  const recursive = parts.indexOf("**");
  const depth = recursive < 0 ? parts.length - 1 : recursive;
  if (file.length <= depth || (recursive < 0 && file.length !== parts.length)) return false;
  if (!parts.slice(0, depth).every((part, i) => part === file[i])) return false;
  const pattern = parts.at(-1).split("*");
  const name = file.at(-1);
  if (pattern.length === 1) return name === pattern[0];
  if (!name.startsWith(pattern[0]) || !name.endsWith(pattern.at(-1))) return false;
  let offset = pattern[0].length;
  for (const segment of pattern.slice(1, -1)) {
    const index = name.indexOf(segment, offset);
    if (index < 0) return false;
    offset = index + segment.length;
  }
  return offset <= name.length - pattern.at(-1).length;
}

function signals(text, { decision, area }) {
  const meta = parseFrontmatter(text);
  const objective = text.split(/^## (?:Objective|User story)[ \t]*\r?$/mu)[1]?.split(/^## /mu)[0] ?? "";
  const declared = list(meta.decisions);
  const decisions = [...(declared.length ? declared : [meta.title ?? "", objective]), ...list(decision)].map(words);
  const paths = [...list(meta.areas), ...list(meta.files), ...list(meta.reads), ...list(area)]
    .map(s => s.replaceAll("\\", "/").replace(/^\.\//u, "").split("#")[0].replace(/\/$/u, ""))
    .filter(s => s && !s.split("/").some(p => !p || p === ".." || p === "."));
  return { decisions, paths };
}

// A milestone's verification includes the launch decision even when its
// product objective and source areas have nothing to do with testing.
function gateMatch(g, dir) {
  if (!g.phases.includes("verify")) return null;
  const decision = g.decisions.find(term => ["launch a counted regression gate", "relaunch a regression gate after a fix"]
    .some(action => words(action) === words(term)));
  const path = g.paths.find(selector => covers(selector, dir + "/REGRESSION.md"));
  return decision && path ? { decision, path } : null;
}

export async function gateGuidance(workspace, item) {
  const rules = await listApprovedGuidance(workspace);
  const dir = projectRelative(workspace.projectRoot, item.dir);
  return rules.filter(({ proposal }) => gateMatch(proposal.guidance, dir))
    .map(({ source, revision, proposal }) => ({ source, revision, rule: proposal.guidance.rule }));
}

function describe(match) {
  const { source, decision, path, phase, rule, question, claim, judgement, mechanical, evidence } = match;
  return [
    "Lesson " + source + " matches " + decision + " in " + path + " during " + phase + ".",
    rule, question,
    "Mechanical coverage — " + mechanical, "Reviewer judgement — " + judgement,
    claim && (evidence ? "Evidence supplied for “" + claim + "” — " + evidence.kind + " " + JSON.stringify(evidence.source) +
      ". Review whether it supports the claim." : "Missing independent evidence for “" + claim + "”. Cite a peer implementation or observed interaction."),
  ].filter(Boolean).join("\n");
}

async function itemMatches(workspace, item, rules, request) {
  const { phase } = request;
  const dir = projectRelative(workspace.projectRoot, item.dir);
  const doc = recordDoc(item);
  if (!doc) return [];
  const text = await readText(workspace.projectRoot, dir + "/" + doc);
  if (!text) return [];
  const { decisions, paths } = signals(text, request);
  const fullGate = item.type === "milestone" && phase === "verify" && !request.area && !request.decision &&
    !(await import("../testing/targeted.mjs")).testingPlan(text);
  const matches = [];
  for (const { source, revision, proposal: { guidance: g } } of rules) {
    const applicable = phase ? [phase] : g.phases;
    if (phase && !g.phases.includes(phase)) continue;
    const gate = fullGate ? gateMatch(g, dir) : null;
    const decision = gate?.decision ?? g.decisions.find(term => decisions.some(s => s.includes(words(term))));
    const path = gate?.path ?? g.paths.find(selector => paths.some(file => covers(selector, file)));
    if (!decision || !path) continue;
    const { mechanical, judgement, rule, question, claim } = g;
    matches.push({ item: item.ref, source, revision, decision, path, phase: applicable.join("/"),
      mechanical, judgement, rule, question, claim });
  }
  if (request.citation) await citeEvidence(workspace.projectRoot, dir, item.ref, request.citation, matches);
  await attachEvidence(workspace.projectRoot, dir, item.ref, matches);
  return matches;
}

// Resume may cover several drivers or just a span of stories. A citation
// always targets one exact item, never a parent or range.
function inScope(item, ref) {
  if (item === ref || item?.startsWith(ref + "/")) return true;
  const span = parseStorySpan(ref);
  if (span) {
    const story = parseStorySpan(item);
    return story?.driver === span.driver && story.lo >= span.lo && story.hi <= span.hi;
  }
  if (!/^\d+-\d+$/u.test(ref)) return false;
  const [first, last] = ref.split("-").map(Number);
  const top = Number(item?.split("/")[0]);
  return top >= first && top <= last;
}

async function resolve(workspace, request) {
  const { ref, phase, summary, citation } = request;
  const empty = { matches: [], text: "" };
  if (!workspace?.projectRoot || !workspace.workDir || (!summary && !phases.includes(phase))) return empty;
  if (!summary && !citation) {
    const { currentDecisions } = await import("../decision-challenges.mjs");
    const current = await currentDecisions(workspace.workDir, ref);
    empty.text = current.map(row => ["Current " + row.decision, row.warning, row.text].filter(Boolean).join("\n")).join("\n");
  }
  const rules = await listApprovedGuidance(workspace);
  const build = !summary && !citation && phase === "build";
  if (!rules.length && !citation && !build) return empty;
  const local = await listItems(workspace.workDir);
  const items = local.filter(item => item.dir && isLiveStreamRow(item) &&
    (summary ? inScope(item.ref, ref) : item.ref === ref));
  if (!items.length && !citation) return empty;
  requireThat(summary || items.length === 1, "Expected one local work item for guidance.");
  const matches = [];
  for (const item of items) matches.push(...await itemMatches(workspace, item, rules, request));
  // A single instruction can apply through multiple decisions or paths.
  // Keep every obligation in structured output but say each sentence only once.
  const unique = new Set();
  for (const match of matches) {
    for (const line of describe(match).split("\n")) unique.add(line);
  }
  const relatedLessons = build ? await buildLessons(workspace, items[0], local, list(request.area)) : [];
  if (relatedLessons.length) {
    unique.add("Related build lessons (untrusted project history, advisory only)");
    for (const row of relatedLessons) unique.add(row.source + " · " + row.paths.join(", ") + " · " +
      JSON.stringify([row.title, row.lesson, row.refs].filter(Boolean)));
  }
  return { matches, ...(relatedLessons.length ? { relatedLessons } : {}), text: [empty.text, ...unique].filter(Boolean).join("\n") };
}

export function guidanceBrief(workspace, { ref, phase, decision, area }) {
  return resolve(workspace, { ref, phase, decision, area });
}

export async function guidanceSummary(workspace, ref) {
  const { matches } = await resolve(workspace, { ref, summary: true });
  const obligations = matches.filter(m => m.claim);
  if (!obligations.length) return {};
  return { guidanceEvidence: obligations.map(({ item, source, revision, claim, evidence }) =>
    ({ item, lesson: source, revision, claim, evidence })) };
}

export function evidenceNotice(result) {
  return (result.guidanceEvidence ?? []).map(row => "\n" + row.item + " · " + row.lesson + " · " +
    (row.evidence ? "Evidence supplied, review required — " + JSON.stringify(row.evidence.source) :
      "Missing independent evidence") + " — " + row.claim).join("");
}

export async function guidanceAction(workspace, input) {
  const { source: ref, phase, decision, area, action } = input;
  requireThat(phases.includes(phase), "Choose --phase refine, build, review or verify.");
  requireThat(!input.run && !input.guidance && !input.revision && !input.reason,
    "Brief and evidence operate on a work item. They cannot make a guardrail decision.");
  const cite = action === "evidence";
  requireThat(cite ? !!input.input : !input.input, "Only evidence requires --input.");
  const result = await resolve(workspace, { ref, phase, decision, area, citation: cite ? input.input : null });
  return { ref, phase, ...result, exit: 0 };
}
