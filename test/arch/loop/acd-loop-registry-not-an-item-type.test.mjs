import { defaultApplication as _aofApplication } from "aof/default-application";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const loadLoops = _aofApplication.graph.work.loops.loadLoops;
const controlsShowCommand = _aofApplication.getCommand("work:controls-show");
const controlsMapCommand = _aofApplication.getCommand("work:controls-map");
const createControlsCheckCommand = _aofApplication.graph.commandTools.controlsCheck.createControlsCheckCommand;
const controlsCheckCommand = _aofApplication.getCommand("work:controls-check");
import { matchedBraceBody, stripComments } from "../../support/source-slice.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
// 168/ADR-001 — `prototype` joined the closed vocabulary: a top-level work item that is never a driver.
const six = ["milestone", "story", "task", "uat", "spike", "chore", "prototype"];
const expectedLoopModules = [
  "packages/work-graph/src/registry.mjs", "packages/work-graph/src/checks.mjs", "packages/work-graph/src/commands/controls-show.mjs",
  "packages/work-graph/src/commands/controls-map.mjs", "packages/work-graph/src/commands/controls-check.mjs",
];

// The family's two WRITERS share the `controls-` prefix since 228/05's rename (before it they were named
// outside `loops-*` on purpose). Each is held by its own write-scope gate (FF-7810, 79/01), so this
// gate names them and excludes them from the read-only sweep, rather than narrowing its discovery.
const familyWriters = ["packages/work-graph/src/commands/controls-document.mjs", "packages/work-graph/src/commands/controls-record.mjs"];

// DISCOVERED FROM DISK, then compared with the expected reads plus the named writers — never iterated
// as a literal. A hardcoded list asserted against itself cannot fail, and it leaves a new family
// module — a future `packages/work-graph/src/commands/controls-init.mjs` that writes into
// `.aof/controls/` — scanned by neither this gate nor FF-5202's import-seam leg. The equality is what
// makes a new module a RED here (classify it, deliberately) instead of a silent hole in the
// read-only sweep below.
async function discoverLoopModules() {
  return (await readRuntimeFiles(root)).map(file => file.rel).filter(rel => /^packages\/work-graph\/src\/(?:registry|checks)\.mjs$/.test(rel) || /^packages\/work-graph\/src\/commands\/controls-[^/]+\.mjs$/.test(rel)).sort();
}

function itemTypes(source, label) {
  const match = stripComments(source).match(/ITEM_RE\s*=\s*\/\^\(\\d\+\)_\(([^)]+)\)/);
  assert.ok(match, `${label}: ITEM_RE alternation was found`);
  return match[1].split("|");
}

async function snapshot(dir) {
  const names = (await readdir(dir)).sort();
  return { names, bytes: Object.fromEntries(await Promise.all(names.map(async (name) => [name, (await readFile(path.join(dir, name))).toString("hex")]))) };
}

export const archTests = [
  {
    name: "arch/52 FF-5201: loop records are not work items and loop modules expose no writer call form",
    run: async () => {
      // ONE home (milestone 127/01, 127/ADR-001 §5). This list used to name three files — the
      // enumerator plus the two private copies `packages/core/src/work/doctor.mjs` and
      // `packages/work/src/commands/migrate-folder.mjs` carried — and so enshrined the very duplication the
      // vocabulary had to be edited three times for. Both copies now import `ITEM_RE` from
      // `packages/core/src/work.mjs` (FF-12701 holds that a second definition cannot return), so the closed
      // six-type vocabulary is read where it is defined and nowhere else.
      for (const rel of ["packages/work/src/identity.mjs"]) {
        assert.deepEqual(itemTypes(await readFile(path.join(root, rel), "utf8"), rel), six, `${rel}: closed six-type item vocabulary`);
      }
      // The union is matched INSIDE the `WorkItem` declaration, cut on the language's own braces
      // (the one home, `test/support/source-slice.mjs`). A whole-file `match` takes the FIRST
      // `type: "…"|"…";` union in the file, so any earlier string-union property — on a wrapper,
      // an envelope, a future `type: "run" | "session"` — silently re-aims this gate at a
      // different declaration while it keeps reporting on the item vocabulary.
      const board = stripComments(await readFile(path.join(root, "apps/ui/src/board/api.ts"), "utf8"));
      const declaredAt = board.indexOf("export type WorkItem = {");
      assert.ok(declaredAt >= 0, "apps/ui/src/board/api.ts: `export type WorkItem = {` NOT FOUND — the cut could not be made, so nothing below was measured");
      const workItem = matchedBraceBody(board, declaredAt);
      assert.ok(workItem, "apps/ui/src/board/api.ts: the WorkItem body did not close — the cut could not be made");
      const union = workItem.match(/\btype:\s*((?:"[^"]+"\s*\|\s*)*"[^"]+")\s*;/);
      assert.ok(union, "board WorkItem type union was found inside the WorkItem declaration itself");
      assert.deepEqual([...union[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), six);

      const loopModules = await discoverLoopModules();
      assert.deepEqual(loopModules, [...expectedLoopModules, ...familyWriters].sort(), "the family's modules on disk are exactly the reads this gate scans plus the named writers — a new one is a RED here, not a hole");
      for (const rel of loopModules.filter((candidate) => !familyWriters.includes(candidate))) {
        const source = stripComments(await readFile(path.join(root, rel), "utf8"));
        assert.doesNotMatch(source, /\b(?:writeFile|appendFile|mkdir|rm|rename)\s*\(|\bopen\s*\([^,\n]+,\s*["']w/, `${rel}: no write call form`);
      }
    },
  },
  {
    name: "arch/52 FF-5201: loader and every loop command leave a fixture registry byte-identical",
    run: async () => {
      const temp = await mkdtemp(path.join(os.tmpdir(), "aof-loop-read-only-"));
      try {
        const workDir = path.join(temp, "work");
        const dir = path.join(workDir, "controls");
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, "operator.md"), "---\nid: actor:operator\nkind: actor\ntitle: Operator\nground: exogenous\n---\n# Operator\n");
        const before = await snapshot(dir);
        const workspace = { workDir, aofDir: workDir };
        await loadLoops(workDir);
        await controlsShowCommand.run({}, { workspace });
        await controlsMapCommand.run({}, { workspace });
        await controlsCheckCommand.run({}, { workspace });
        await createControlsCheckCommand().run({}, { workspace });
        assert.deepEqual(await snapshot(dir), before);
      } finally {
        await rm(temp, { recursive: true, force: true });
      }
    },
  },
];
