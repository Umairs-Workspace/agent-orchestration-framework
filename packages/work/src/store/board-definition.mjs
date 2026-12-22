import path from "node:path";
import { readFile, realpath } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import Ajv from "ajv";
import yaml from "js-yaml";
import { commandError } from "@aof/contracts/error";
import schema from "./work-board.schema.json" with { type: "json" };

let validate;

function invalid(message) {
  return commandError(message, "work-board-definition-invalid", 400);
}

function within(root, target) {
  const relative = path.relative(root, target);
  return relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

async function containedFile(root, base, name, label) {
  try {
    if (path.isAbsolute(name)) throw new Error("expected a relative path");
    const file = await realpath(path.resolve(base, name));
    if (!within(root, file)) throw new Error("must resolve inside the project's .aof directory");
    return file;
  } catch (error) {
    throw invalid(`Invalid ${label} path ${JSON.stringify(name)}: ${error.message}`);
  }
}

function adapterOperation(module, operation, binding) {
  if (!Object.hasOwn(module, binding) || typeof module[binding] !== "function") {
    throw invalid(`Board operation ${operation} requires a callable export named ${binding}`);
  }
  return module[binding];
}

// Reads and validates the selected definition without importing its adapter, so a caller that
// needs only a declared key (219/04's `access`) runs no project code.
export async function readBoardDefinition(workspace, manifest) {
  const project = await realpath(workspace.projectRoot);
  let root;
  try {
    root = await realpath(path.join(project, ".aof"));
    if (!within(project, root)) throw new Error("must resolve inside the project");
  } catch (error) {
    throw invalid(`Invalid board manifest path: ${error.message}`);
  }
  const file = await containedFile(root, project, manifest, "board manifest");
  let definition;
  try {
    definition = yaml.load(await readFile(file, "utf8"), { schema: yaml.JSON_SCHEMA, filename: manifest });
  } catch (error) {
    throw invalid(`Board manifest ${manifest}: ${error.message}`);
  }
  validate ??= new Ajv().compile(schema);
  if (!validate(definition)) {
    const relevant = validate.errors[0];
    throw invalid(`Board manifest ${manifest} ${relevant.instancePath || "/"}: ${relevant.message}`);
  }
  // The keys that name the board's journal are board: keys the definition sets (219 F-06).
  const unset = (definition.identity ?? []).filter(name => !Object.hasOwn(definition.board, name));
  if (unset.length) throw invalid(`Board manifest ${manifest} names identity ${unset.join(", ")}, which board: does not set`);
  // A board that holds the documents names how they are read and written (219/ADR-007).
  if (definition.documents === "board") {
    const missing = ["readDocuments", "writeDocuments"].filter(operation => definition.operations[operation] == null);
    if (missing.length) throw invalid(`Board manifest ${manifest} declares documents: board and names no ${missing.join(" or ")} operation`);
  }
  return { definition, root, file };
}

export async function loadBoardDefinition(workspace, manifest) {
  const { definition, root, file } = await readBoardDefinition(workspace, manifest);
  const adapter = await containedFile(root, path.dirname(file), definition.adapter, "board adapter");
  let module;
  try {
    module = await import(pathToFileURL(adapter).href);
  } catch (error) {
    throw invalid(`Board adapter ${definition.adapter} failed to load (${error.code ?? error.name})`);
  }
  const operations = Object.fromEntries(Object.entries(definition.operations).map(([operation, binding]) =>
    [operation, adapterOperation(module, operation, binding)]));
  const capabilities = {};
  const probe = definition.capabilities?.accessProbe;
  const attachments = definition.capabilities?.attachments;
  const dryRun = definition.capabilities?.dryRun;
  const setup = definition.capabilities?.setup;
  if (probe !== undefined) capabilities.accessProbe = adapterOperation(module, "accessProbe", probe);
  if (attachments !== undefined) capabilities.copyAttachment = adapterOperation(module, "attachments.copy", attachments.copy);
  if (dryRun !== undefined) capabilities.dryRun = adapterOperation(module, "dryRun", dryRun);
  if (setup !== undefined) capabilities.setup = adapterOperation(module, "setup", setup);
  const invoke = (handler, input) => handler(input, { definition: structuredClone(definition) });
  return {
    definition,
    manifestPath: path.relative(root, file).replaceAll("\\", "/"),
    // `provider`: the board refuses a stale write itself. `compare`: it cannot, and shared
    // execution reads before it writes (219/ADR-002).
    guard: definition.guard ?? "provider",
    // `control`: only control nodes hold the board's credentials (219/ADR-001, amended).
    access: definition.access ?? "any",
    // `board`: the board holds the item documents, and wiki/work the rest (219/ADR-007).
    documents: definition.documents ?? "repository",
    // `exact`: the board stores a document's bytes as given, so a pull restyles nothing (F-14).
    markdown: definition.markdown ?? "restyled",
    pollIntervalMs: definition.poll?.intervalMs,
    readItems: input => invoke(operations.readItems, input),
    readChanges: input => invoke(operations.readChanges, input),
    applyChanges: input => invoke(operations.applyChanges, input),
    ...(operations.readDocuments && { readDocuments: input => invoke(operations.readDocuments, input) }),
    ...(operations.writeDocuments && { writeDocuments: input => invoke(operations.writeDocuments, input) }),
    ...(capabilities.accessProbe && { accessProbe: input => invoke(capabilities.accessProbe, input) }),
    ...(capabilities.copyAttachment && { copyAttachment: input => invoke(capabilities.copyAttachment, input) }),
    ...(capabilities.dryRun && { dryRun: input => invoke(capabilities.dryRun, input) }),
    // `aof work board init` signs in and prepares the board through it (219/ADR-006).
    ...(capabilities.setup && { setup: input => invoke(capabilities.setup, input) }),
  };
}
