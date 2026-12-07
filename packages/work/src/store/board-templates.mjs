import path from "node:path";
import { copyFile, mkdir, readdir, readFile, stat } from "node:fs/promises";
import yaml from "js-yaml";
import { commandError } from "@aof/contracts/error";

// 219/ADR-006 — board templates. A template is a folder holding a `template.yaml` (its one-line
// description) and a `board.yaml`, beside the adapter modules the definition names. AOF ships its
// templates in @aof/work's assets; a path names a team's own. Installing one copies the files the
// project lacks into `.aof/boards/<name>/` and never replaces one it has, so an edited definition
// survives a second `board init`. This module names no template and no provider.
export const TEMPLATE_FILE = "template.yaml";
export const DEFINITION_FILE = "board.yaml";

const exists = file => stat(file).then(() => true, () => false);
const isPath = value => /^(?:\.{1,2}[\\/]|[\\/]|[A-Za-z]:[\\/])/u.test(value);

async function readTemplate(dir, name) {
  if (!(await exists(path.join(dir, TEMPLATE_FILE))) || !(await exists(path.join(dir, DEFINITION_FILE)))) return null;
  const meta = yaml.load(await readFile(path.join(dir, TEMPLATE_FILE), "utf8"), { schema: yaml.JSON_SCHEMA }) ?? {};
  return { name, dir, description: typeof meta.description === "string" ? meta.description : "" };
}

export async function listBoardTemplates(templatesDir) {
  const entries = await readdir(templatesDir, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(entries.filter(entry => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))
    .map(entry => readTemplate(path.join(templatesDir, entry.name), entry.name)));
  return found.filter(Boolean);
}

// A shipped template by name, or a folder by path; anything else is refused naming what exists.
export async function resolveBoardTemplate(templatesDir, value, cwd) {
  if (isPath(value)) {
    const dir = path.resolve(cwd, value);
    const template = await readTemplate(dir, path.basename(dir));
    if (!template) throw commandError(`${value} is not a board template: it needs a ${TEMPLATE_FILE} and a ${DEFINITION_FILE}.`, "board-template-unknown", 400);
    return template;
  }
  const shipped = await listBoardTemplates(templatesDir);
  const template = shipped.find(entry => entry.name === value);
  if (!template) {
    throw commandError(`No board template named ${value}. Available: ${shipped.map(entry => entry.name).join(", ") || "none"}.`, "board-template-unknown", 400);
  }
  return template;
}

async function filesOf(dir, prefix = "") {
  const out = [];
  for (const entry of await readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const rel = path.join(prefix, entry.name);
    if (entry.isDirectory()) out.push(...await filesOf(dir, rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out.sort();
}

// The files a template would add to `target`, and those already there and kept.
export async function planTemplateInstall(template, target) {
  const files = await filesOf(template.dir);
  const present = await Promise.all(files.map(rel => exists(path.join(target, rel))));
  return { copy: files.filter((_, index) => !present[index]), kept: files.filter((_, index) => present[index]) };
}

export async function installTemplate(template, target) {
  const plan = await planTemplateInstall(template, target);
  for (const rel of plan.copy) {
    await mkdir(path.dirname(path.join(target, rel)), { recursive: true });
    await copyFile(path.join(template.dir, rel), path.join(target, rel));
  }
  return plan;
}

// Writes values the adapter chose (`board.team`, …) into the `board:` block of a definition's text,
// line by line, so its comments and anchors are kept. A key the block lacks is appended to it.
export function setBoardValues(text, values) {
  const lines = text.split("\n");
  const start = lines.findIndex(line => /^board:\s*$/u.test(line));
  if (start < 0) throw commandError(`The board definition has no board: block to write ${Object.keys(values).join(", ")} into.`, "work-board-definition-invalid", 400);
  let end = start + 1;
  while (end < lines.length && (lines[end] === "" || /^\s/u.test(lines[end]))) end += 1;
  while (end > start + 1 && lines[end - 1] === "") end -= 1;
  for (const [key, value] of Object.entries(values)) {
    const field = key.replace(/^board\./u, "");
    if (field === key || !/^[A-Za-z][\w-]*$/u.test(field)) throw commandError(`${key} is not a board value; init sets board.<name> only.`, "board-init-value", 400);
    const rendered = `  ${field}: ${JSON.stringify(String(value))}`;
    const at = lines.slice(start + 1, end).findIndex(line => new RegExp(`^  ${field}:`, "u").test(line));
    if (at >= 0) lines[start + 1 + at] = rendered;
    else {
      lines.splice(end, 0, rendered);
      end += 1;
    }
  }
  return lines.join("\n");
}
