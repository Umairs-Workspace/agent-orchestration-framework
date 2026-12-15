import { defaultApplication as _aofApplication } from "aof/default-application";
// arch/228 FF-22804 (acd-phase-loop-ids-one-home) — THE PHASE-TO-LOOP TABLE HAS ONE HOME, AND EVERY ID
// IN IT RESOLVES TO A `kind: loop` RECORD (228 ADR-004 §1, §4).
//
// It supersedes the shell-id check of `test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs` (102),
// which still holds — the shell's id did not move — but checks one id where the shell now mints four.
// Each leg here is that check widened to every id in the table:
//
//   1. every id the table maps a phase to is declared by the SHIPPED registry, as a loop, by exactly
//      one record (`packages/acd/assets/controls/`, the copy aof controls — read through the one route,
//      `withShippedRegistry`, never a second copy of the assets, FF-5809);
//   2. the check is armed: re-pointing one record's id fails it, naming both sides;
//   3. one home: no `packages/*/src` module but `phase-loops.mjs` spells a table id, the shell's
//      `declarationFor` takes the id from `phaseLoop(phase)` and from nowhere else, and every phase a
//      `declarationFor(` call site names is a phase the table maps.
//
// The ids checked are the table's own binding, read through the application, never a second
// spelling of them here (F-78-E).
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { stripComments } from "../../support/source-slice.mjs";
import { withShippedRegistry } from "../../support/registry-fixture.mjs";

const PHASE_LOOPS = _aofApplication.loop.commandTools.loop.PHASE_LOOPS;
const SHELL_LOOP_ID = _aofApplication.loop.commandTools.loop.SHELL_LOOP_ID;
const loadLoops = _aofApplication.graph.work.loops.loadLoops;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HOME = path.join("packages", "work-loop", "src", "phase-loops.mjs");
const SHELL = path.join("packages", "work-loop", "src", "commands", "loop.mjs");
const WORK_LOOP_SRC = path.join("packages", "work-loop", "src");

const tableIds = () => [...new Set(Object.values(PHASE_LOOPS))].sort();
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const declares = (id) => new RegExp(`^id: ${escape(id)}\\s*$`, "mu");

// THE CHECK, as one pure function over (the table, the loaded registry), so leg 2 can arm it
// against a mutated registry and watch it fail.
function checkTableIsDeclared(table, model) {
  const declared = model.nodes.map((node) => node.id);
  const problems = [];
  for (const [phase, id] of Object.entries(table)) {
    const node = model.nodes.find((candidate) => candidate.id === id) ?? null;
    if (node === null) problems.push(`The loop shell's ${phase} phase mints ${id}, which the shipped registry does not declare.`);
    else if (node.kind !== "loop") problems.push(`The loop shell's ${phase} phase mints ${id}, which the shipped registry declares as kind "${node.kind}" rather than "loop".`);
  }
  return { ok: problems.length === 0, message: problems.length === 0 ? null : `${problems.join(" ")} Declared ids: ${declared.join(", ")}.`, declared };
}

async function sourceFiles(dir) {
  const found = [];
  for (const entry of await readdir(path.join(root, dir), { withFileTypes: true })) {
    const relative = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== "test") found.push(...await sourceFiles(relative));
    } else if (entry.name.endsWith(".mjs")) found.push(relative);
  }
  return found;
}

export const archTests = [
  {
    name: "arch/228 FF-22804 leg 1: every id in the phase-to-loop table is declared, as a loop, by exactly one shipped record",
    run: async () => {
      assert.deepEqual(Object.keys(PHASE_LOOPS).sort(), ["build", "loop-start", "refine", "repair", "review", "verify"], "the table maps every phase the shell declares");
      assert.equal(PHASE_LOOPS["loop-start"], SHELL_LOOP_ID, "the shell records its own start");
      assert.equal(PHASE_LOOPS.refine, SHELL_LOOP_ID, "refine is the shell's own work");
      assert.equal(PHASE_LOOPS.repair, SHELL_LOOP_ID, "repair is the shell's own work");
      await withShippedRegistry(null, async (fixture) => {
        const model = await loadLoops(fixture.workDir);
        assert.equal(model.present, true, "the shipped registry is present");
        assert.equal(model.nodes.length, fixture.names.length, "every shipped record parsed");
        const result = checkTableIsDeclared(PHASE_LOOPS, model);
        assert.equal(result.ok, true, result.message ?? "");
        for (const id of tableIds()) {
          const declaring = Object.keys(fixture.files).filter((name) => declares(id).test(fixture.files[name]));
          assert.equal(declaring.length, 1, `exactly one shipped record declares ${id} (found ${declaring.join(", ") || "none"})`);
        }
      });
    },
  },
  {
    name: "arch/228 FF-22804 leg 2: re-pointing a shipped record's id fails the check, naming the phase, the id and the declared ids",
    run: async () => {
      await withShippedRegistry(null, async (fixture) => {
        assert.equal(checkTableIsDeclared(PHASE_LOOPS, await loadLoops(fixture.workDir)).ok, true, "the unmutated copy passes first");
        const id = PHASE_LOOPS.build;
        const [name] = Object.keys(fixture.files).filter((candidate) => declares(id).test(fixture.files[candidate]));
        await fixture.write({ [name]: fixture.files[name].replace(declares(id), "id: loop:renamed-by-drift") });

        const result = checkTableIsDeclared(PHASE_LOOPS, await loadLoops(fixture.workDir));
        assert.equal(result.ok, false, "the check fails once the registry no longer declares the id");
        assert.ok(result.message.includes(`build phase mints ${id}`), result.message);
        assert.ok(result.message.includes("loop:renamed-by-drift"), result.message);
        assert.equal(result.declared.includes(id), false);
      });
    },
  },
  {
    name: "arch/228 FF-22804 leg 3: the table has one home — no other source module spells its ids, and declarationFor takes the id from phaseLoop(phase) alone",
    run: async () => {
      const files = [];
      for (const dir of await readdir(path.join(root, "packages"), { withFileTypes: true })) {
        if (!dir.isDirectory()) continue;
        const src = path.join("packages", dir.name, "src");
        try { files.push(...await sourceFiles(src)); } catch (error) { if (error.code !== "ENOENT") throw error; }
      }
      assert.ok(files.includes(HOME), `guard: the walk reaches ${HOME}`);
      // 229/07 (ADR-007 §3): the translation table names the shell's CURRENT id as the value a recorded
      // `loop:autonomous-cascade` reads as. It declares no loop and mints nothing; it is the one other home that names it.
      const TRANSLATION_TABLE = path.join("packages", "contracts", "src", "legacy-run-values.mjs");
      for (const file of files.filter((candidate) => candidate !== HOME && candidate !== TRANSLATION_TABLE)) {
        const code = stripComments(await readFile(path.join(root, file), "utf8"));
        for (const id of tableIds()) {
          assert.equal(code.includes(`"${id}"`) || code.includes(`'${id}'`), false, `${file} spells ${id}: read it from ${HOME}`);
        }
      }

      const shell = stripComments(await readFile(path.join(root, SHELL), "utf8"));
      const body = /function declarationFor\([^)]*\)\s*\{([\s\S]*?)\n  \}/u.exec(shell)?.[1];
      assert.ok(body != null, "guard: the shell's declarationFor was found");
      assert.match(body, /\.\.\.phaseLoop\(phase\)/u, "declarationFor spreads the table's answer for its phase");
      assert.equal(/\bid\s*:/u.test(body), false, "declarationFor sets no id of its own");

      // Every phase a declarationFor( call site names literally is one the table maps; a computed
      // phase (`act.phase`) is the engine's refine/continue/verify decision, all three in the table.
      const named = new Set();
      for (const file of await sourceFiles(WORK_LOOP_SRC)) {
        const code = stripComments(await readFile(path.join(root, file), "utf8"));
        for (const call of code.matchAll(/declarationFor\(\{[^}]*?phase:\s*"([a-z-]+)"/gu)) named.add(call[1]);
      }
      assert.ok(named.size >= 3, `guard: the literal call sites were found (${[...named].join(", ")})`);
      for (const phase of named) assert.ok(Object.hasOwn(PHASE_LOOPS, phase), `declarationFor is called for "${phase}", which the table does not map`);
    },
  },
];
