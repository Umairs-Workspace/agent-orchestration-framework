import { constants, link, lstat, mkdir, open, readdir, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { idForm } from "../declared-id.mjs";
import { lessonSections, readLessonMeta, readPromotion } from "../memory-vocabulary.mjs";

const invalidPath = relative => commandError(`Expected a regular project file: ${relative}`, "guardrail-path", 400);
const conflict = relative => commandError(`Concurrent change to ${relative}. Inspect again.`, "guardrail-conflict", 409);

// Validate before normalising. Walk one directory at a time so that even when
// creating a new state file, mkdir never follows a pre-existing directory link.
async function projectFile(root, relative, create = false) {
  const parts = typeof relative === "string" ? relative.split("/") : [];
  if (!parts.length || parts.some(part => !part || /[\\<>:"|?*\x00-\x1f]|[. ]$/u.test(part)
    || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(part))) throw invalidPath(relative);
  const file = parts.pop();
  let dir = path.resolve(root);
  if (!(await lstat(dir)).isDirectory()) throw invalidPath(relative);
  for (const part of parts) {
    dir = path.join(dir, part);
    if (create) {
      try { await mkdir(dir); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
    }
    if (!(await lstat(dir)).isDirectory()) throw invalidPath(relative);
  }
  return path.join(dir, file);
}

// Keep the planner's record exception as narrow as the harness inventory.
export const HISTORY_NAME = new RegExp(String.raw`^(\d+(?:-\d+)?-${idForm("R").id})(\.guidance)?(\.replays)?\.json$`, "u");
export const EVALUATION_NAME = /^\d+(?:-\d+)?\.json$/u;

export function isHarnessRecord(file) {
  const name = file.slice(file.lastIndexOf("/") + 1);
  return (file === ".aof/guardrails/" + name && HISTORY_NAME.test(name))
    || (file === ".aof/work/evaluations/" + name && EVALUATION_NAME.test(name));
}

export function historyFile(source, guidance) {
  return ".aof/guardrails/" + source.replaceAll("/", "-") + (guidance ? ".guidance.json" : ".json");
}

// Legacy pointers have no approved bytes. Check the target without opening it.
export async function hasTarget(root, relative) {
  try {
    const stat = await lstat(await projectFile(root, relative));
    return stat.isFile() && stat.size > 0;
  } catch { return false; }
}

export function projectRelative(root, directory) {
  return path.relative(root, directory).split(path.sep).join("/");
}

export async function historyNames(root, directory = ".aof/guardrails") {
  try {
    // Walk both parent directories with the same no-link checks as an individual read.
    const file = await projectFile(root, directory + "/index");
    return (await readdir(path.dirname(file))).sort();
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function readText(root, relative, limit = Infinity) {
  let handle;
  try {
    const file = await projectFile(root, relative);
    if (!(await lstat(file)).isFile()) throw invalidPath(relative);
    handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const info = await handle.stat();
    if (!info.isFile()) throw invalidPath(relative);
    if (info.size > limit) throw commandError("Evidence exceeds the size limit: " + relative, "guardrail-size", 400);
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await handle.readFile());
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  } finally {
    await handle?.close();
  }
}

// Writers hold the lesson lock. Check the original again just before publishing
// to avoid overwriting an edit made while the project runner was active.
export async function saveText(root, relative, text, expected) {
  const file = await projectFile(root, relative, expected === null);
  const temporary = `${relative}.${crypto.randomUUID()}.tmp`;
  const temp = path.join(root, temporary);
  const mode = expected === null ? 0o600 : (await lstat(file)).mode & 0o666;
  const handle = await open(temp, "wx", mode);
  try {
    try { await handle.writeFile(text); }
    finally { await handle.close(); }
    if (await readText(root, relative) !== expected) throw conflict(relative);
    if (expected === null) await link(temp, file);
    else await rename(temp, file);
  } catch (error) {
    if (error.code === "EEXIST") throw conflict(relative);
    throw error;
  } finally {
    try { await unlink(await projectFile(root, temporary)); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
}

export async function withLock(root, relative, fn) {
  const file = await projectFile(root, relative, true);
  let handle;
  try { handle = await open(file, "wx"); }
  catch (error) {
    if (error.code === "EEXIST") throw conflict(relative);
    throw error;
  }
  try { return await fn(); }
  finally {
    // The runner may have changed the checkout while it held the lock.
    const owned = await handle.stat().finally(() => handle.close());
    const current = await lstat(await projectFile(root, relative));
    if (current.dev !== owned.dev || current.ino !== owned.ino) throw conflict(relative);
    await unlink(file);
  }
}

// The vocabulary owns section boundaries and value parsing. Locate the single
// field in the original bytes so a promotion never reformats the retrospective.
export async function readLesson(root, relative, id) {
  const text = await readText(root, relative);
  const matches = lessonSections(text).filter(lesson => lesson.id === id);
  const refusal = () => commandError(`Expected one ${id} with one Promoted to field in ${relative}.`, "guardrail-lesson", 400);
  if (matches.length !== 1) throw refusal();
  const { line, body } = matches[0];
  const raw = readLessonMeta(body)["promoted to"];
  const { value: promotion, conforms } = readPromotion(raw);
  const lines = text.split(/(?<=\n)/u);
  const heading = line - 1;
  const section = lines.slice(heading, line + body.length).join("").replace(/\r?\n$/u, "");
  const fields = [...section.slice(lines[heading].length).matchAll(/\*\*Promoted to:\*\*/giu)];
  if (!conforms || fields.length !== 1 || !raw.includes(promotion)) throw refusal();
  const prefix = lines.slice(0, heading).join("").length;
  const offset = prefix + lines[heading].length + fields[0].index + fields[0][0].length;
  const segment = /^[^\r\n·]*/u.exec(text.slice(offset))[0];
  if (segment.trim() !== raw) throw refusal();
  const start = offset + segment.indexOf(promotion);
  return {
    text, promotion,
    // Promotion is the one part of the evidence this workflow changes.
    evidence: (section.slice(0, start - prefix) + section.slice(start - prefix + promotion.length)).trimEnd(),
    replace: value => text.slice(0, start) + value + text.slice(start + promotion.length),
  };
}
