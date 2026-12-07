import { createHash, randomUUID } from "node:crypto";
import { access, mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { readJson, writeText } from "@aof/foundation/fs";
import { importSqliteRuntime } from "@aof/foundation/sqlite-runtime";
import { isLiveStreamRow } from "../discovery.mjs";
import { BOARD_KEY_FILE } from "../identity.mjs";

export { BOARD_KEY_FILE };

export function inside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

function canonical(data) {
  return Object.fromEntries(Object.entries(data).sort(([a], [b]) => a.localeCompare(b)));
}

const JOURNAL_FILES = [".json", ".documents.json"];

// A journal is named by the board it links to. A definition that declares `identity` names it by
// those `board:` keys alone, so a value that does not change the board (a repo, an initiative) never
// orphans its links (219 F-06); without one, every `board:` value names it, as before.
export function createBoardLinks(workspace, manifestPath, coordinates, { identity } = {}) {
  const hashOf = data => createHash("sha256").update(JSON.stringify([manifestPath, canonical(data)])).digest("hex");
  const picked = identity ? Object.fromEntries(identity.map(name => [name, coordinates[name]])) : coordinates;
  const key = hashOf(picked);
  const root = path.join(workspace.projectRoot, ".aof", "board-state");
  const file = path.join(root, `${key}.json`);

  // A journal written before `identity` was declared is named by the identity keys and whichever
  // other values the definition held then: each subset of today's other values is a candidate.
  function legacyKeys() {
    if (!identity) return [];
    const others = Object.keys(coordinates).filter(name => !identity.includes(name)).sort();
    const keys = [];
    for (let mask = 1; mask < 2 ** others.length; mask++) {
      keys.push(hashOf({ ...picked, ...Object.fromEntries(others.filter((_, index) => mask & (1 << index)).map(name => [name, coordinates[name]])) }));
    }
    return keys;
  }
  const exists = target => access(target).then(() => true, () => false);
  async function source() {
    if (await exists(file)) return key;
    const found = [];
    for (const legacy of legacyKeys()) if (await exists(path.join(root, `${legacy}.json`))) found.push(legacy);
    if (found.length > 1) throw commandError(`Several board journals in .aof/board-state match this board (${found.map(name => name.slice(0, 8)).join(", ")}). Keep the one that holds this workspace's links and remove the others.`, "work-board-journal-ambiguous", 409);
    return found[0] ?? key;
  }
  // The legacy journal takes this board's name at the first write claim, never on a read.
  async function adopt() {
    const from = await source();
    if (from === key) return;
    for (const suffix of JOURNAL_FILES) {
      if (await exists(path.join(root, `${from}${suffix}`))) await rename(path.join(root, `${from}${suffix}`), path.join(root, `${key}${suffix}`));
    }
  }

  async function read() {
    let state;
    try {
      state = await readJson(path.join(root, `${await source()}.json`));
    } catch (error) {
      if (error.code === "ENOENT") return { version: 1, links: {} };
      throw error;
    }
    if (state?.version !== 1 || !state.links || Array.isArray(state.links) || typeof state.links !== "object") {
      throw commandError("The workspace board journal has an unsupported format.", "work-board-journal-invalid", 409);
    }
    return state;
  }

  async function claim(operation) {
    await mkdir(root, { recursive: true });
    const { DatabaseSync } = await importSqliteRuntime();
    // SQLite releases the exclusive claim on process death. Keep the journal
    // separate so each acknowledged member can reach disk during the claim.
    const db = new DatabaseSync(path.join(root, `${key}.lock.sqlite`));
    try {
      try {
        db.exec("BEGIN IMMEDIATE");
      } catch (error) {
        if (error.errcode === 5 || /database is locked/i.test(error.message)) {
          throw commandError("Another process holds this board's write claim. Retry when it finishes.", "work-board-busy", 409);
        }
        throw error;
      }
      await adopt();
      const state = await read();
      const save = () => writeText(file, JSON.stringify(state, null, 2) + "\n");
      return await operation(state, save);
    } finally {
      db.close();
    }
  }

  // 219/ADR-007: each board-held document's text as last pulled or pushed (its base) and the
  // uploads its diagrams link to, beside the journal and outside the work tree. It is written only
  // under the journal's claim.
  const documentsFile = path.join(root, `${key}.documents.json`);
  const documents = {
    async read() {
      let state;
      try {
        state = await readJson(path.join(root, `${await source()}.documents.json`));
      } catch (error) {
        if (error.code === "ENOENT") return { version: 1, items: {} };
        throw error;
      }
      if (state?.version !== 1 || !state.items || typeof state.items !== "object" || Array.isArray(state.items)) {
        throw commandError("The workspace board document bases have an unsupported format.", "work-board-journal-invalid", 409);
      }
      return state;
    },
    write: state => writeText(documentsFile, JSON.stringify(state, null, 2) + "\n"),
  };

  return { read, claim, documents };
}

export async function itemBoardKey(workDir, documentHome, { create = false } = {}) {
  if (!documentHome) return null;
  const candidate = path.resolve(workDir, documentHome);
  if (!inside(workDir, candidate)) throw commandError("Invalid board document home.", "work-board-home-invalid", 409);
  const file = path.join(candidate, BOARD_KEY_FILE);
  async function read() {
    const key = (await readFile(file, "utf8")).trim();
    if (!/^[0-9a-f-]{36}$/.test(key)) throw commandError("Invalid board key for " + documentHome, "work-board-key-invalid", 409);
    return key;
  }
  try {
    return await read();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    if (!create) return null;
    if (!inside(await realpath(workDir), await realpath(candidate))) {
      throw commandError("The document home resolves outside the work directory.", "work-board-home-invalid", 409);
    }
    const key = randomUUID();
    await writeFile(file, key + "\n", { encoding: "utf8", flag: "wx" }).catch(error => {
      if (error.code !== "EEXIST") throw error;
    });
    return read();
  }
}

export async function localBoardItems(workDir, snapshot, links) {
  const selected = new Map();
  if (Object.keys(links).length === 0) return selected;
  for (const item of snapshot.items) {
    if (item.number != null && !isLiveStreamRow(item)) continue;
    const key = await itemBoardKey(workDir, item.documentHome);
    if (key == null || !Object.hasOwn(links, key)) continue;
    if (selected.has(key)) throw commandError("The same board key occurs in multiple document homes.", "work-board-key-duplicate", 409);
    selected.set(key, item);
  }
  return selected;
}
