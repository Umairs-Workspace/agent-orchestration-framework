import { listItems } from "../discovery.mjs";
import { readHistory } from "./history.mjs";
import { historyNames, projectRelative, readLesson, readText } from "./project.mjs";
import { matchesText, qualified } from "./proposal.mjs";

// The common reader for project assets and live phase briefs. No guidance
// directory is the ordinary case and does not require walking the work stream.
export async function listApprovedGuidance({ projectRoot, workDir }) {
  const suffix = ".guidance.json";
  const names = (await historyNames(projectRoot)).filter(name => name.endsWith(suffix));
  if (!names.length) return [];
  const items = await listItems(workDir);
  const instructions = [];
  for (const name of names) {
    const source = name.slice(0, -suffix.length).replaceAll("-", "/");
    const ref = qualified(source, "R");
    const original = await readText(projectRoot, ".aof/guardrails/" + name);
    const { status, draft } = readHistory(original, source, true);
    if (status !== "approved") continue;
    const owners = items.filter(item => item.ref === ref.item && ["story", "milestone"].includes(item.type));
    if (owners.length !== 1) continue;
    const dir = projectRelative(projectRoot, owners[0].dir);
    const lesson = await readLesson(projectRoot, dir + "/RETROSPECTIVE.md", ref.id);
    if (!matchesText(lesson.evidence, draft.evidence)) continue;
    instructions.push({ source, revision: draft.revision, proposal: draft.proposal });
  }
  return instructions;
}
