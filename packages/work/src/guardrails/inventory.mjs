import { listItems } from "../discovery.mjs";
import { lessonSections, outcomeLessons, readLessonMeta, readPromotion } from "../memory-vocabulary.mjs";
import { challengeHistory } from "../decision-challenges.mjs";
import { controlsFor } from "./proposal.mjs";
import { readHistory } from "./history.mjs";
import { evaluations } from "./evaluation.mjs";
import { results } from "./effectiveness/results.mjs";
import { historyNames, projectRelative, readText } from "./project.mjs";

// A project installation is not evidence of learning. Return identifiers and
// recorded states only. Diagnosis, evidence and delivery are separate reads.
export async function harnessInventory(root, workDir) {
  const lessons = [], checks = [], guidance = [], controls = [], challenges = [], opinions = [], replays = [];
  const issues = new Set(), legacy = [];
  async function inspect(label, read) {
    try { await read(); } catch { issues.add(label); }
  }
  await inspect("work items", async () => {
    for (const item of await listItems(workDir)) {
      if (!item.number || !["story", "milestone"].includes(item.type)) continue;
      const dir = projectRelative(root, item.dir);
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
        for (const row of declarations) controls.push(row.control);
      });
    }
  });
  await inspect("guardrail history", async () => {
    for (const name of await historyNames(root)) {
      const parts = /^(\d+(?:-\d+)?-R\d+)(\.guidance)?(\.replays)?\.json$/.exec(name);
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
        (scoped ? guidance : checks).push({ source, status, revision: draft.revision });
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
      if (!/^\d+(?:-\d+)?\.json$/.test(name)) { issues.add("unrecognized evaluation entry"); continue; }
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
  return { mode: "inventory", state, choices, counts, issues: [...issues].slice(0, 12), samples };
}
