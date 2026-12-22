import { lessonSections, normaliseLessonMeta, outcomeLessons, readLessonMeta } from "../memory-vocabulary.mjs";
import { parseFrontmatter, recordDoc } from "../records.mjs";
import { storyContractList } from "../story-contract.mjs";
import { projectRelative, readText } from "./project.mjs";

const field = (body, label) => body.find(line => line.includes(label))?.split(label)[1]?.trim().slice(0, 400);
const clean = path => path.replaceAll("\\", "/").replace(/^\.\//u, "").split("#")[0];

// Read local work records only. A shared dependency read by two stories is
// too weak a connection. Look for files this story will actually change.
export async function buildLessons(workspace, target, items, area) {
  if (target.type !== "story") return [];
  const root = workspace.projectRoot;
  const work = projectRelative(root, workspace.workDir) + "/";
  const read = async (item, name) => {
    try { return await readText(root, projectRelative(root, item.dir) + "/" + name, 256 * 1024); }
    catch { return null; } // Unreadable history cannot block a current brief.
  };
  const fileList = (text, key) => storyContractList(text, key).values.map(clean);
  const story = await read(target, "STORY.md");
  if (!story) return [];
  const paths = new Set([...fileList(story, "files"), ...area.map(clean)]
    .filter(path => path && !path.startsWith(work) && !path.split("/").includes("..")));
  if (!paths.size) return [];
  const major = Number(target.parent ?? target.number);
  const prior = items.filter(i => i.dir && i.ref && Number(i.parent ?? i.number) < major);
  const byRef = new Map(prior.map(i => [i.ref, i]));
  const candidates = [];
  const documents = new Map();
  const doc = item => {
    if (!documents.has(item)) documents.set(item, read(item, recordDoc(item)));
    return documents.get(item);
  };
  for (let offset = 0; offset < prior.length; offset += 12) {
    await Promise.all(prior.slice(offset, offset + 12).map(async item => {
      const retro = await read(item, "RETROSPECTIVE.md");
      const lessons = retro ?? outcomeLessons(await read(item, "OUTCOME.md") ?? "");
      if (!lessons || parseFrontmatter(await doc(item) ?? "").status !== "done") return;
      for (const { id, rawTitle, body } of lessonSections(lessons)) {
        const { stage, kind } = normaliseLessonMeta(readLessonMeta(body));
        if (stage !== "build" || !["mistake", "near-miss"].includes(kind)) continue;
        const refs = field(body, "**Refs:**") ?? "";
        const incident = [field(body, "**What happened:**"), refs].join(" ");
        const owners = item.parent ? [item.ref] : (incident.match(/\b\d+\/\d+\b/gu) ?? [])
          .filter(ref => ref.startsWith(item.ref + "/"));
        const files = new Set(incident.split(/[^\w./-]+/u));
        for (const ref of new Set(owners)) {
          const owner = byRef.get(ref);
          if (owner?.type !== "story") continue;
          const text = await doc(owner);
          if (!text) continue;
          for (const key of ["files", "reads"]) for (const path of fileList(text, key)) files.add(path);
        }
        const shared = [...paths].filter(path => files.has(path));
        if (shared.length) candidates.push({ source: item.ref + "/" + id, paths: shared,
          title: rawTitle.slice(0, 160), lesson: field(body, "**Lesson:**"), refs });
      }
    }));
  }
  return candidates.sort((a, b) => b.paths.length - a.paths.length ||
    Number(b.source.split("/")[0]) - Number(a.source.split("/")[0]) ||
    a.source.localeCompare(b.source)).slice(0, 3);
}
