import { fitnessDeclarations, registerColumn } from "../audit/controls.mjs";
import { idForm, registerDeclarations } from "../declared-id.mjs";
import { listItems } from "../discovery.mjs";
import { compileRawFeedback, compileFeedbackClassification } from "../feedback-records.mjs";
import { lessonSections, outcomeLessons } from "../memory-vocabulary.mjs";
import { parseFrontmatter } from "../records.mjs";
import { addressArchitecture, addressObjective, addressStory, normalizeAdrDeclaration } from "../phase-brief.mjs";
import { isNotFinishedRow, parseRegressionRows, regressionLaunchRows } from "../regression-record.mjs";
import { projectRelative, readText } from "./project.mjs";
import { requireThat } from "./proposal.mjs";

const bytes = text => Buffer.byteLength(text);
const tokens = text => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
const adrReference = new RegExp("\\b" + idForm("ADR").id + "\\b", "gu");
const order = ref => ref.split("/").map(Number);

// Relevance is about the incident, never the writer's role or classification.
// Restrict retrieval to local work documents. This path performs no memory model calls.
async function earlierLessons(items, ref, query, read, relative, priority) {
  const [major] = order(ref);
  const wanted = tokens(query);
  const candidates = items.filter(item => {
    const [m] = order(item.ref);
    return m < major;
  });
  const ranked = [];
  for (let i = 0; i < candidates.length; i += 12) {
    await Promise.all(candidates.slice(i, i + 12).map(async item => {
      const retro = await read(item, "RETROSPECTIVE.md");
      const source = retro ? "RETROSPECTIVE.md" : "OUTCOME.md";
      const text = retro ?? outcomeLessons(await read(item, source) ?? "");
      for (const { id, rawTitle, body, line } of lessonSections(text)) {
        const value = [rawTitle, ...body].join("\n").trim();
        const terms = tokens(value.replace(/^.*\*\*Kind:.*$/gmu, ""));
        const overlap = [...terms].filter(word => wanted.has(word)).length;
        const key = item.ref + "/" + id;
        const relevant = priority.has(key);
        if (overlap || relevant) ranked.push({ score: relevant ? Infinity : overlap / Math.sqrt(terms.size), id: key,
          source: relative(item) + "/" + source + ":" + line, text: value.slice(0, 1400) });
      }
    }));
  }
  return ranked.sort((a,b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, 6)
    .map(({ score, ...lesson }) => lesson);
}

function feedback(packet, raw, source, onlyRef) {
  for (const line of (raw ?? "").split(/\r?\n/u).filter(s => s.trim())) {
    try {
      const row = JSON.parse(line);
      if (row.kind === "recall" || (onlyRef && !row.refs?.split(/[\s,]+/u).includes(onlyRef))) continue;
      if (row.kind === "raw") {
        const { text, id, actor, at, refs } = compileRawFeedback(row);
        packet.observations.push({ kind: "feedback", id: source + "#" + id, actor, at, refs, source, text });
      } else {
        requireThat(row.kind === "classification", "Unexpected feedback record.");
        const { raw, classification } = compileFeedbackClassification(row);
        packet.interpretations.push({ source, raw, text: JSON.stringify(classification) });
      }
    } catch { packet.gaps.push("Unreadable feedback in " + source); break; }
  }
}

function decisions(text, ref, parent) {
  if (!parent) return text;
  return text.split(/(?=^## )/mu).filter(block => {
    const targets = block.match(/^[- ]*\*\*Settles:\*\*.*$/mu)?.[0].match(/\d+\/\d+/gu);
    return !targets || targets.includes(ref);
  }).join("").trim();
}

function findings(packet, text, source, onlyRef) {
  const lines = (text ?? "").split(/\r?\n/u);
  for (const { id, line } of registerDeclarations(text, source)) {
    if (!id.startsWith("F-")) continue;
    if (onlyRef) {
      // The observation can mention another story. Use only the explicit
      // destination column and exclude ambiguous or shared routes.
      const route = registerColumn(lines, line, /^\s*routed[- ]to\s*$/iu);
      const owners = route?.match(/\b\d+\/\d+\b/gu);
      if (!owners?.length || /\d+\/\d+-\d+/u.test(route) || !owners.every(owner => owner === onlyRef)) continue;
    }
    packet.observations.push({ kind: "finding", id: source + "#" + id,
      source: source + ":" + line, text: lines[line - 1] });
  }
}

function gates(packet, text, source) {
  if (!text) return;
  const rows = parseRegressionRows(text);
  const launched = new Set(regressionLaunchRows(rows));
  // Collapse a continuous chain before limiting the evidence window. A resume
  // can finish its launch without being a new launch in the budget.
  const attempts = [];
  for (const row of rows) {
    const last = attempts.at(-1);
    const prior = last?.row;
    if (last?.launched && isNotFinishedRow(prior) && prior.commit === row.commit &&
        prior.scope === row.scope && row.detail?.startsWith("resumed from " + prior.instant + ": ")) {
      last.row = row;
    } else attempts.push({ row, launched: launched.has(row) });
  }
  for (const { row, launched: ran } of attempts.slice(-5)) {
    const { scope, result, instant, commit, detail } = row;
    if (["green", "red"].includes(result) && (ran ||
      (scope === "targeted" && detail?.includes("required suites") && detail.includes("passes in run")))) {
      packet.checks.push({ source, scope, result, instant, commit, detail });
    } else packet.gaps.push("No completed launch for " + source + " (" + result + ")");
  }
}

export async function evaluationPacket({ projectRoot: root, workDir }, { source: ref, incident }, { readRuns } = {}) {
  const local = (await listItems(workDir)).filter(item => item.number != null && ["milestone", "story"].includes(item.type));
  const unique = id => {
    const found = local.filter(item => item.ref === id);
    requireThat(found.length === 1, "Expected one local work item for " + id);
    return found[0];
  };
  const target = unique(ref);
  const owner = target.parent ? unique(target.parent) : target;
  const members = [target, ...local.filter(item => item.parent === ref)];
  const relative = item => projectRelative(root, item.dir);
  const read = (item, name) => readText(root, relative(item) + "/" + name, 512 * 1024);
  const spec = await read(owner, owner.type === "milestone" ? "SPEC.md" : "STORY.md");
  const goal = (owner.type === "milestone" ? addressObjective : addressStory)(spec ?? "") ?? "";
  const story = target.parent ? await read(target, "STORY.md") ?? "" : "";
  const declared = normalizeAdrDeclaration(parseFrontmatter(story).adrs).ids;
  const objective = [goal, target.parent && addressStory(story)].filter(Boolean).join("\n");
  const packet = { ref, objective, decisions: [], observations: [], interpretations: [],
    checks: [], controls: [], earlier: [], gaps: [] };
  if (!objective.trim()) packet.gaps.push("Missing objective for " + owner.ref);
  if (incident !== undefined) {
    requireThat(typeof incident === "string" && /\.(?:md|txt)$/iu.test(incident)
      && !incident.split("/").some(p => p.startsWith(".")), "Use a project incident report (.md or .txt).");
    const text = await readText(root, incident, 16 * 1024);
    if (!text?.trim()) packet.gaps.push("Missing incident " + incident);
    else packet.observations.push({ kind: "incident", id: "incident:" + incident, source: incident, text });
  }
  for (const item of new Set([owner, ...members])) {
    const dir = relative(item);
    const parentOnly = item !== target && item === owner;
    for (const name of ["DECISIONS.md", "ARCHITECTURE.md"]) {
      const raw = await read(item, name);
      if (!raw) continue;
      let text = decisions(raw, ref, parentOnly);
      if (name === "ARCHITECTURE.md") {
        // The complete register also occurs in the document text. Slice both views.
        if (parentOnly) text = addressArchitecture(raw, { declared })?.text;
        for (const { id, entry } of fitnessDeclarations(raw)) {
          if (parentOnly) {
            const refs = entry.match(/\b\d+\/\d+\b/gu) ?? [];
            const links = entry.match(adrReference) ?? [];
            if (refs.length ? !refs.includes(ref) : !links.some(link => declared.includes(link))) continue;
          }
          if (id.startsWith("FF-")) packet.controls.push({ control: item.ref + "/" + id, entry });
        }
      }
      if (text) packet.decisions.push({ source: dir + "/" + name, text });
    }
    feedback(packet, await read(item, "FEEDBACK.ndjson"), dir + "/FEEDBACK.ndjson", parentOnly ? ref : null);
    if (parentOnly) {
      findings(packet, await read(item, "VERIFICATION.md"), dir + "/VERIFICATION.md", ref);
      continue;
    }
    if (item.type === "story") {
      const text = addressStory(await read(item, "STORY.md") ?? "");
      if (text) packet.decisions.push({ source: dir + "/STORY.md", text });
    }
    for (const file of ["VERIFICATION.md", "SESSION.md"]) findings(packet, await read(item, file), dir + "/" + file);
    for (const file of ["RETROSPECTIVE.md", "OUTCOME.md"]) {
      const text = await read(item, file);
      if (text?.trim()) packet.interpretations.push({ source: dir + "/" + file, text });
    }
    gates(packet, await read(item, "REGRESSION.md"), dir + "/REGRESSION.md");
    if (readRuns) {
      for (const { runId, brief } of (await readRuns(item)).slice(-20)) {
        const g = brief?.grade;
        if (!g) continue;
        const { total, failed, skipped } = g.cases ?? {};
        const source = item.ref + "/runs/" + runId;
        if (Number.isInteger(g.runner?.exit) && ["pass", "fail"].includes(g.verdict) &&
          [total, failed, skipped].every(n => Number.isSafeInteger(n) && n >= 0) && total > skipped &&
          (g.verdict === "fail" || (!g.runner.exit && !failed))) {
          packet.checks.push({ source, result: g.verdict, cases: { total, failed, skipped },
            report: g.report?.path, at: g.gradedAt });
        } else packet.gaps.push("No conclusive grade for " + source);
      }
    }
  }
  requireThat(new Set(packet.observations.map(row => row.id)).size === packet.observations.length,
    "Duplicate observation identity.");
  if (!packet.decisions.length) packet.gaps.push("No recorded decisions.");
  if (!packet.checks.length) packet.gaps.push("No executed checks recorded.");
  if (!packet.observations.length) packet.gaps.push("No incident, finding or feedback recorded.");
  const query = [objective, ...packet.observations.map(row => row.text)].join("\n");
  // Show the evaluator which instructions applied to this decision. A rule
  // alone supplies no evidence that anyone followed it.
  if (target.type === "milestone" && packet.checks.some(row => row.scope === "all")) {
    const { gateGuidance } = await import("./brief.mjs");
    const rules = await gateGuidance({ projectRoot: root, workDir }, target);
    if (rules.length) packet.gateGuidance = rules;
  }
  const priority = new Set(packet.gateGuidance?.map(row => row.source));
  packet.earlier = await earlierLessons(local, ref, query, read, relative, priority);
  requireThat(bytes(JSON.stringify(packet)) <= 64 * 1024, "Evidence exceeds 64 KiB. Select a story or smaller report.");
  return packet;
}
