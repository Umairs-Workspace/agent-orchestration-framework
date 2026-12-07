import os from "node:os";
import path from "node:path";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { writeJson } from "@aof/foundation/fs";
import { commandError } from "@aof/contracts/error";
import { loadBoardDefinition } from "../store/board-definition.mjs";
import { DEFINITION_FILE, installTemplate, listBoardTemplates, planTemplateInstall, resolveBoardTemplate, setBoardValues } from "../store/board-templates.mjs";
import { createBoardLinks } from "../store/board-links.mjs";
import { redactCredentials } from "./board-access.mjs";

// 219/ADR-006 — `aof work board init [<template>]`: install a board template into the project,
// select it, and hand the template's own `setup` capability the sign-in, the team and the board's
// statuses and labels. Shared code names no template and no provider (FF-21901, FF-21903): what
// the adapter asks, creates and writes back is the adapter's.
export const NEXT_STEP = "aof work board publish --dry-run";

// A terminal port for the adapter: a question, a hidden secret, a choice. Without a terminal it
// asks nothing; every question fails naming what was needed and the --set key that answers it.
export function createTerminalIo({ input = process.stdin, output = process.stderr, template } = {}) {
  const interactive = Boolean(input.isTTY && output.isTTY);
  const needsTerminal = (question, key) => {
    const error = commandError(`"${question}" needs an answer${key ? `: pass --set ${key}=<value>, or` : ":"} run "aof work board init ${template}" in a terminal.`, "board-init-needs-terminal", 400);
    error.needsTerminal = true;
    return error;
  };
  async function ask(question, { key } = {}) {
    if (!interactive) throw needsTerminal(question, key);
    const prompt = createInterface({ input, output, terminal: true });
    try {
      return await prompt.question(`${question}: `);
    } finally {
      prompt.close();
    }
  }
  // Raw mode, so no character reaches the screen; Enter ends it and Ctrl-C stops the command.
  async function askSecret(question) {
    if (!interactive) throw needsTerminal(question);
    output.write(`${question} (hidden): `);
    input.setRawMode(true);
    input.resume();
    try {
      return await new Promise((resolve, reject) => {
        let value = "";
        const onData = chunk => {
          for (const char of String(chunk)) {
            if (char === "\r" || char === "\n") { input.off("data", onData); output.write("\n"); return resolve(value); }
            if (char === "\u0003") { input.off("data", onData); output.write("\n"); return reject(commandError("Stopped at the secret prompt.", "board-init-cancelled", 400)); }
            if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
            else value += char;
          }
        };
        input.on("data", onData);
      });
    } finally {
      input.setRawMode(false);
      input.pause();
    }
  }
  async function choose(question, options, { key } = {}) {
    if (!interactive) throw needsTerminal(question, key);
    output.write(`${question}\n${options.map((option, index) => `  ${index + 1}. ${option.label}`).join("\n")}\n`);
    for (;;) {
      const answer = (await ask(`Choose 1-${options.length}`)).trim();
      const picked = options[Number(answer) - 1] ?? options.find(option => option.value === answer);
      if (picked) return picked.value;
    }
  }
  return { interactive, ask, askSecret, choose, say: text => output.write(`${text}\n`) };
}

const posix = value => String(value ?? "").replaceAll("\\", "/").replace(/^\.\//u, "");

function setupFault(error, template) {
  if (error?.needsTerminal && error.code === "board-init-needs-terminal") return error;
  const message = redactCredentials(error?.message ?? "unknown fault");
  if (error?.needsTerminal) return commandError(`${message} Run "aof work board init ${template}" in a terminal to sign in.`, "board-init-needs-terminal", 400);
  return commandError(message, error?.code ?? "board-init-setup", Number.isInteger(error?.status) && error.status >= 400 ? error.status : 400);
}

// The board IDs this workspace already links, tasks included: setup adopts them into what it
// prepares (219 F-06). The journal is read, never claimed, so a dry run writes nothing.
async function linkedIds(workspace, board) {
  const links = createBoardLinks(workspace, board.manifestPath, board.definition.board, { identity: board.definition.identity });
  return [...new Set(Object.values((await links.read()).links).map(entry => entry.id).filter(id => typeof id === "string"))];
}

export async function initBoard(input, { workspace, templatesDir, io, cwd = process.cwd() }) {
  if (!input.template) return { listed: await listBoardTemplates(templatesDir) };
  const template = await resolveBoardTemplate(templatesDir, input.template, cwd);
  const dryRun = input.dryRun === true;
  const manifest = `.aof/boards/${template.name}/${DEFINITION_FILE}`;
  const project = JSON.parse(await readFile(workspace.configPath, "utf8").catch(() => "{}"));
  const selected = project.work?.store?.manifest ?? null;
  if (selected && posix(selected) !== manifest) {
    throw commandError(`This project already keeps its work on ${selected}. Moving from one board to another is not supported; nothing was written.`, "board-init-other-board", 409);
  }
  const target = path.join(workspace.projectRoot, ".aof", "boards", template.name);
  const install = dryRun ? await planTemplateInstall(template, target) : await installTemplate(template, target);

  // A dry run of a template not yet installed loads a scratch copy, so nothing lands in the project.
  let scratch = null;
  let root = workspace.projectRoot;
  if (dryRun && install.copy.length) {
    scratch = await mkdtemp(path.join(os.tmpdir(), "aof-board-init-"));
    root = scratch;
    const copy = path.join(scratch, ".aof", "boards", template.name);
    await installTemplate(template, copy);
    for (const rel of install.kept) await copyFile(path.join(target, rel), path.join(copy, rel));
  }
  try {
    let board = await loadBoardDefinition({ ...workspace, projectRoot: root }, manifest);
    let outcome = { values: {}, adopted: [], created: [], described: [], missing: [], planned: [] };
    if (typeof board.setup === "function") {
      try {
        outcome = { ...outcome, ...await board.setup({ io, values: input.set ?? {}, dryRun, project: { name: path.basename(workspace.projectRoot) }, linked: await linkedIds(workspace, board) }) };
      } catch (error) {
        throw setupFault(error, input.template);
      }
    }
    const values = outcome.values ?? {};
    if (!dryRun && Object.keys(values).length) {
      const file = path.join(target, DEFINITION_FILE);
      await writeFile(file, setBoardValues(await readFile(file, "utf8"), values));
      board = await loadBoardDefinition(workspace, manifest);
    }
    // Selected only once setup has answered: a sign-in that fails leaves the project on its files.
    if (!dryRun && !selected) {
      await writeJson(workspace.configPath, { ...project, work: { ...project.work, store: { manifest } } });
    }
    let access = null;
    if (!dryRun && !outcome.missing.length && typeof board.accessProbe === "function") {
      try {
        await board.accessProbe({});
        access = { ok: true };
      } catch (error) {
        access = { ok: false, code: error?.code ?? null, message: redactCredentials(error?.message ?? "unknown fault") };
      }
    }
    return {
      template: template.name, manifest, dryRun,
      install: { copied: install.copy.map(posix), kept: install.kept.map(posix) },
      selected: !selected,
      signIn: outcome.signIn ?? null, values,
      adopted: outcome.adopted, created: outcome.created, described: outcome.described,
      missing: outcome.missing, ...(outcome.permission && { permission: outcome.permission }),
      ...(outcome.note && { note: outcome.note }),
      planned: outcome.planned ?? [], access,
      next: NEXT_STEP,
    };
  } finally {
    if (scratch) await rm(scratch, { recursive: true, force: true });
  }
}
