import path from "node:path";
import { DECISIONS_DOC, readDecisions, decisionNamed } from "@aof/contracts/decision-record";
import { parseFeature } from "@aof/work/feature-parse";
import { severityFor } from "@aof/work/lifecycle";
import {
  EXAMPLES_DOC,
  RESEARCH_DOC,
  findingNamed,
  decisionClaims,
  mapToken,
  malformedLines,
  openQuestions,
  parseExampleMap,
  provenanceClaims,
  readFindings,
  researchClaims,
  ruleCount,
  rulesWithoutExample,
  untracedExamples,
} from "./map.mjs";
import { researchDocOf } from "./story-probe.mjs";

// Application policy is supplied by core: the gate's one resolver.
export function createDoctorExamples({ examplesEnabledFromConfig }) {
// work:doctor — milestone 134 / story 04: THE EXAMPLES LANE (ADR-005 §1), the tenth `CHECK_GROUPS`
// entry, which core appends through the engine's `extensionGroups` seam (135 / ADR-001 §3). One
// pure `(snapshot, ctx) => Finding[]` group, appended; it edits no existing group.
//
// WHAT IT ASKS. A story's example map (ADR-001) makes two claims a builder will act on: that a
// business question is settled, and that an example was agreed by a person. Neither may rest on an
// agent's word. The lane checks both against code — the map through story 02's one parser and its
// queries, and the claims against the answers story 03's `collectAnswers` read from the harness:
//
//   example-question-open          a `policy` or `business` question that is not `answered`, or a
//                                  `domain` question neither `answered` nor `researched` (193/ADR-002 §1)
//   example-provenance-unanchored  a claim (`confirmed`, `stated Q<n>`, `answered`) whose token
//                                  no answer record carries
//   example-research-unanchored    a `researched F<n>` example or question whose finding the research
//                                  document does not hold once, with a source (193/ADR-002 §2)
//   example-map-malformed          a line the grammar does not admit
//   example-rule-no-example        a rule with no example — ALWAYS `warn`
//   example-map-too-many-rules     more than four rules, once per map — ALWAYS `warn`
//   example-untraced               a `confirmed`, `stated` or `researched` example no scenario or
//                                  Examples row carries, by its id, inside its own rule's group
//                                  (135 / ADR-004; 193/ADR-001 §8)
//
// THE TRACE (135 / ADR-004 §4) judges only a contract formulated from the map: the story has a task
// feature and at least one of its groups names a rule id. It reads the row's `featureTexts` (on
// every story row of the snapshot) through the one feature parser, and resolves an example only
// through `./map.mjs`'s id readers — never by comparing an example's text with a scenario's.
//
// THIS LANE GATES. Its error codes take the acceptance horizon (`severityFor`): `error` while
// the story is open, `warn` once it is `done`, because a delivered map may no longer be edited (the
// diagrams lane's precedent, 133/ADR-006). Its codes are therefore NOT exported as a
// `*_FINDING_CODES` array — that suffix is the advisory class's marker (FF-12402).
//
// ONE JUDGEMENT, TWO CALLERS. `examplesFindings` judges one map; the lane calls it per story row
// and the continue door's before-build check (`./build-door.mjs`) calls it for the one story it
// opens, so the doctor and the door cannot disagree about a story (ADR-005 §4).
//
// THE LANE READS NO DISK. The map's text, its answers and the research document's text ride the
// snapshot row as `extensions.examples`, read by this package's story probe (`./story-probe.mjs`) at
// the engine's impure edge only when the gate is on and the file is there (ADR-005 §2). A row with
// no research text judges as a story with no research document. Every map pattern, label and
// finding is read through `./map.mjs` (FF-13402, FF-19201).

const EXAMPLE_LANE_CODES = Object.freeze([
  "example-question-open",
  "example-provenance-unanchored",
  "example-map-malformed",
  "example-rule-no-example",
  "example-map-too-many-rules",
  "example-untraced",
  "example-research-unanchored",
  "example-decision-unanchored",
]);

// The split signal is a constant, not config: at discovery there are no tasks to measure a story's
// size against (ADR-005 §1, PO ruling 6).
const RULE_LIMIT = 4;

// The task features, parsed, in path order: `featureTexts` is keyed `tasks/<name>`.
function parsedFeatures(featureTexts) {
  return Object.keys(featureTexts ?? {}).sort()
    .map((key) => ({ path: key, feature: parseFeature(featureTexts[key]) }));
}

// A question's state as the map writes it: the pointer a default or a finding carries, included.
const writtenState = (question) => (question.pointer ? `${question.state} ${question.pointer}` : question.state);

// Why an open question is open, by who owns it. A `business` question keeps 134's message to the
// byte; a question that parsed malformed reads `business` too, its fail-closed class.
function openMessage(question) {
  const at = `${question.id} (${EXAMPLES_DOC} line ${question.line})`;
  if (question.class === "domain") {
    return `${at} is a domain question still ${writtenState(question)} — research must settle it with a cited finding, or the operator must answer it, before the build.`;
  }
  if (question.class === "policy") return `${at} is a policy question still ${writtenState(question)} — a person must answer it before the build.`;
  return `${at} is a business question still ${question.state} — a person must answer it before the build.`;
}

// Why a cited finding does not resolve, or null when it does: one heading for the id, with a source.
function unresolvedFinding(read, id, document) {
  if (read == null) return `there is no research document: ${document} does not exist`;
  const finding = findingNamed(read, id);
  if (finding) return finding.sourced ? null : `${id} in ${document} names no source`;
  if (read.duplicates.some((entry) => entry.id === id)) return `${document} holds the "## ${id} · " heading more than once, so it resolves to neither`;
  return `${document} holds no "## ${id} · " heading`;
}

function unresolvedDecision(register, map, ref, claim) {
  const entry = decisionNamed(register, claim.decision);
  if (!entry) return `${DECISIONS_DOC} has no unique entry for ${claim.decision}`;
  if (!entry.complete) return `the entry is missing ${entry.missing.join(", ")}`;
  const token = mapToken(ref, claim.id);
  if (entry.settles === token) return null;
  // Sharing the very same decision is the explicit link between an example and its question.
  if (claim.id.startsWith("E") && map.questions.some(question =>
    question.state === "decided" && question.pointer === claim.decision && mapToken(ref, question.id) === entry.settles)) return null;
  return `the entry settles "${entry.settles}" instead of "${token}"`;
}

function examplesFindings({ ref, status, dir, text, answers, featureTexts = {}, research = null, decisions = null }) {
  const map = parseExampleMap(text);
  const severity = severityFor(status);
  const target = path.join(dir, EXAMPLES_DOC);
  const anchored = new Set((answers ?? []).map((record) => record?.token).filter((token) => typeof token === "string"));
  const findings = [];
  const push = (code, level, message) => findings.push({ code, severity: level, path: target, message: `${ref}: ${message}` });

  for (const entry of malformedLines(map)) {
    push("example-map-malformed", severity, `${EXAMPLES_DOC} line ${entry.line} is malformed (${entry.reason}): ${entry.text ?? ""}`);
  }
  for (const question of openQuestions(map)) push("example-question-open", severity, openMessage(question));
  for (const claim of provenanceClaims(map, ref)) {
    if (anchored.has(claim.token)) continue;
    const claimed = claim.state ?? claim.provenance;
    push("example-provenance-unanchored", severity, `${claim.id} (${EXAMPLES_DOC} line ${claim.line}) is ${claimed}, but no person's answer carries the token "${claim.token}".`);
  }
  for (const rule of rulesWithoutExample(map)) {
    push("example-rule-no-example", "warn", `${rule.id} (${EXAMPLES_DOC} line ${rule.line}) has no example.`);
  }
  const rules = ruleCount(map);
  if (rules > RULE_LIMIT) {
    push("example-map-too-many-rules", "warn", `the map holds ${rules} rules, over the limit of ${RULE_LIMIT} — the story is likely too big.`);
  }
  for (const example of untracedExamples(map, parsedFeatures(featureTexts))) {
    const claimed = example.provenance === "stated" ? `stated ${example.question}`
      : example.provenance === "researched" ? `researched ${example.finding}` : example.provenance;
    const where = example.foundAt == null
      ? ""
      : example.foundAt.rule
        ? ` It was found under rule ${example.foundAt.rule} (${example.foundAt.path} line ${example.foundAt.line}).`
        : ` It was found outside rule ${example.rule} (${example.foundAt.path} line ${example.foundAt.line}).`;
    push("example-untraced", severity, `${example.id} (${EXAMPLES_DOC} line ${example.line}) is ${claimed} under ${example.rule}, but no scenario or Examples row in the story's task features carries it inside a group naming ${example.rule}.${where}`);
  }
  const claims = researchClaims(map);
  if (claims.length > 0) {
    const read = typeof research === "string" ? readFindings(research) : null;
    const document = `${researchDocOf({ ref, dir }).whose} ${RESEARCH_DOC}`;
    for (const claim of claims) {
      const why = unresolvedFinding(read, claim.finding, document);
      if (why) push("example-research-unanchored", severity, `${claim.id} (${EXAMPLES_DOC} line ${claim.line}) is researched ${claim.finding}, but ${why}.`);
    }
  }
  const citations = decisionClaims(map);
  if (citations.length > 0) {
    const register = readDecisions(decisions);
    for (const claim of citations) {
      const why = unresolvedDecision(register, map, ref, claim);
      if (why) push("example-decision-unanchored", "error", `${claim.id} (line ${claim.line}) cites ${claim.decision}, but ${why}.`);
    }
  }
  return findings;
}

function examplesGroup(snapshot, ctx = {}) {
  if (!examplesEnabledFromConfig(ctx.config ?? {})) return [];
  const findings = [];
  for (const item of snapshot?.items ?? []) {
    // A row with no map is silent: the gate was off at the probe, the row is not a story, the story
    // holds no `EXAMPLES.md`, or another node holds it (PO ruling 5).
    const map = item?.extensions?.examples;
    if (item?.type !== "story" || map == null || typeof map.text !== "string") continue;
    if (typeof item.dir !== "string" || item.dir === "") continue;
    findings.push(...examplesFindings({
      ref: item.ref,
      status: item.meta?.status ?? null,
      dir: item.dir,
      text: map.text,
      answers: map.answers,
      featureTexts: item.featureTexts,
      research: map.research,
      decisions: map.decisions,
    }));
  }
  return findings;
}

return { EXAMPLE_LANE_CODES, examplesFindings, examplesGroup };
}
