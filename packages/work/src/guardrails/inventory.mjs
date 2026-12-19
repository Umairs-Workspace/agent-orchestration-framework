import { listItems } from "../discovery.mjs";
import { lessonSections, outcomeLessons, readLessonMeta, readPromotion } from "../memory-vocabulary.mjs";
import { challengeHistory } from "../decision-challenges.mjs";
import { checkAdoption, diagnose } from "./effectiveness/health.mjs";
import { controlsFor } from "./proposal.mjs";
import { readHistory } from "./history.mjs";
import { evaluations } from "./evaluation.mjs";
import { results } from "./effectiveness/results.mjs";
import { EVALUATION_NAME, HISTORY_NAME, historyNames, projectRelative, readLesson, readText } from "./project.mjs";

// A project installation is not evidence of learning. Return identifiers and
// derived stages only. Never return proposal bodies or lesson text.
export async function harnessInventory(root, workDir, config, delivery) {
  const registers = [], owners = new Map(), attention = [];
  const lessons = [], checks = [], guidance = [], controls = [], challenges = [], opinions = [], replays = [];
  const issues = new Set(), legacy = [];
  async function inspect(label, read) {
    try { await read(); } catch { issues.add(label); }
  }
  await inspect("work items", async () => {
    for (const item of await listItems(workDir)) {
      if (!item.number || !["story", "milestone"].includes(item.type)) continue;
      const dir = projectRelative(root, item.dir);
      owners.set(item.ref, owners.has(item.ref) ? null : dir);
      await inspect(item.ref + " lessons", async () => {
        const text = await readText(root, dir + "/RETROSPECTIVE.md", 2 ** 21);
        const sections = lessonSections(text ?? outcomeLessons(await readText(root, dir + "/OUTCOME.md", 2 ** 21) ?? ""));
        if (text?.trim() && !sections.length) legacy.push(item.ref);
        for (const section of sections) {
          if (!/^R\d+$/.test(section.id)) { issues.add(item.ref + " lessons"); continue; }
          const promotion = readPromotion(readLessonMeta(section.body)["promoted to"]);
          lessons.push({ source: item.ref + "/" + section.id, archived: !!item.archived,
            promoted: promotion.conforms && promotion.value !== "none" });
        }
      });
      if (item.type === "milestone") await inspect(item.ref + " controls", async () => {
        const declarations = await controlsFor(root, [{ dir, ref: item.ref }]);
        registers.push(...declarations);
        for (const row of declarations) controls.push(row.control);
      });
    }
  });
  await inspect("guardrail history", async () => {
    for (const name of await historyNames(root)) {
      const parts = HISTORY_NAME.exec(name);
      if (!parts) { issues.add("unrecognized guardrail entry"); continue; }
      const source = parts[1].replaceAll("-", "/");
      const scoped = !!parts[2];
      await inspect(source + " history", async () => {
        if (parts[3]) {
          const rows = await results(root, source, scoped);
          if (rows.length) replays.push({ source, guidance: scoped, count: rows.length });
          return;
        }
        const text = await readText(root, ".aof/guardrails/" + name, 16 * 2 ** 20);
        const { status, draft } = readHistory(text, source, scoped);
        if (!draft) { issues.add(source + " empty history"); return; }
        const summary = { source, status, revision: draft.revision };
        (scoped ? guidance : checks).push(summary);
        if (!scoped || status === "approved") {
          const parts = source.split("/");
          const id = parts.pop();
          const owner = owners.get(parts.join("/"));
          if (!owner) { issues.add(source + " missing or ambiguous owner"); return; }
          const lesson = await readLesson(root, owner + "/RETROSPECTIVE.md", id);
          const workspace = { projectRoot: root, workDir, config };
          const state = { status, draft, lesson };
          if (scoped) {
            const health = await diagnose(workspace, { source, guidance: true }, state, delivery, () => registers);
            summary.guidance = true;
            summary.adoption = health.diagnosis;
            summary.protected = health.protected;
            if (health.delivery) summary.delivery = health.delivery;
            if (!health.protected) {
              summary.next = health.delivery && ["absent", "stale"].includes(health.diagnosis)
                ? "Review aof assets apply --dry-run and preserve local changes."
                : health.repair;
            }
          } else {
            Object.assign(summary, await checkAdoption(workspace, source, state, () => registers));
          }
          if (summary.next) attention.push(summary);
        }
        if (!lessons.some(item => item.source === source)) issues.add(source + " missing lesson");
      });
    }
  });
  await inspect("decision challenges", async () => {
    const { pending, records } = await challengeHistory(workDir);
    for (const row of records) challenges.push({
      owner: row.owner, decision: row.decision, kind: row.kind, pending: pending.includes(row),
    });
  });
  await inspect("evaluation history", async () => {
    for (const name of await historyNames(root, ".aof/work/evaluations")) {
      if (!EVALUATION_NAME.test(name)) { issues.add("unrecognized evaluation entry"); continue; }
      const ref = name.slice(0, -5).replace("-", "/");
      await inspect(ref + " evaluations", async () => {
        const { entries } = await evaluations(root, ref);
        if (entries.length) opinions.push({ ref, count: entries.length, attempted: entries.filter(entry => entry.attempted).length });
      });
    }
  });

  const artifacts = { lessons, checks, guidance, controls, challenges, evaluations: opinions, replays, legacy };
  const counts = Object.fromEntries(Object.entries(artifacts).map(([key, rows]) => [key, rows.length]));
  const existing = Object.values(counts).some(Boolean);
  const state = issues.size ? "incomplete" : existing ? "existing" : "empty";
  const choices = state === "empty" ? ["Build", "Cancel"] :
    state === "existing" ? ["Extend", "Review", "Cancel"] : ["Review", "Cancel"];
  // A long-lived checkout can hold thousands of lessons. Keep the warning
  // bounded and use memory recall and guardrail inspection for each subject.
  const samples = {};
  for (const [key, rows] of Object.entries(artifacts)) samples[key] = rows.slice(-12);
  return { mode: "inventory", state, choices, counts, attention, issues: [...issues].slice(0, 12), samples };
}
