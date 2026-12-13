// FF-13301 (milestone 133 / ADR-001 §3, ADR-002, ADR-008 §2) — THE GENERATOR IS NAMED ONCE.
//
// "In a comment-stripped sweep of `packages/core/src/**` (including `packages/acd/assets/**`), the literal
//  `diagram-design` appears only in `packages/core/src/diagrams/generator-diagram-design.mjs`.
//  `packages/core/src/config-inspect.mjs` takes generator ids from `generatorIds()`, and the registry map is
//  built from adapter `id`s. Every registered adapter carries the six contract keys, and
//  `readBack` is present."
//
// Why it matters: swapping the generator must be one config value plus one adapter file. A second
// spelling — in the config validator, the architect prose or a command — is a weld, and the swap
// would then need an edit nobody knows to make.
//
// The needle is ASSEMBLED, so this file is not its own subject. Code files are read through the
// one home's comment stripper (a comment naming the tool is documentation, not a weld); every other
// file under `packages/core/src/` — the bundle's prose — is read raw, because prose has no comments to strip.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stripComments } from "../../support/source-slice.mjs";
import { dependencySpecifiers } from "../../support/workspace/configured-source.mjs";
import { generatorFor, generatorIds } from "@aof/diagrams/generators";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const THE_ONE_HOME = "packages/diagrams/src/generator-diagram-design.mjs";
const NEEDLE = ["diagram", "design"].join("-");
const CODE = new Set([".mjs", ".js", ".cjs", ".ts"]);
const CONTRACT_KEYS = ["id", "instructions", "locate", "readBack", "sourceExt", "toSvg"];

async function sourceFiles(dir = path.join(repoRoot, "packages", "core", "src")) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await sourceFiles(full));
    else out.push(full);
  }
  return out;
}

// An import specifier that resolves to the one home is the registry reaching its adapter by the
// file name ADR-002 §1 gives it — a path, not a second naming of the tool.
// The specifiers come from the one extractor (test/support/module-family.mjs, FF-11901), and only
// the quoted literal of a specifier that resolves to the home is blanked.
function withoutImportsOfTheHome(file, code) {
  let out = code;
  for (const { specifier } of dependencySpecifiers(code)) {
    if (path.posix.join(path.posix.dirname(file), specifier) !== THE_ONE_HOME) continue;
    for (const quote of ['"', "'", "`"]) out = out.split(`${quote}${specifier}${quote}`).join("");
  }
  return out;
}

// The detector the real sweep and the red probe share: which of these { file, text } spell it.
function filesNamingTheGenerator(entries) {
  return entries
    .filter(({ file, text }) => (CODE.has(path.extname(file)) ? withoutImportsOfTheHome(file, stripComments(text)) : text).includes(NEEDLE))
    .map(({ file }) => file);
}

// The bundle's prose moved from `packages/core/src/` to `packages/acd/assets/` in 142, and the sweep
// stayed on the old root — the contract's "including the bundle" held by nothing. 145 re-anchors it:
// both roots are swept, and the sweep must reach every command whose prose drives the generator
// (151 added the second: `/aof:add-diagram`, refine's diagram step run after the fact).
const BUNDLE_ROOT = path.join(repoRoot, "packages", "acd", "assets");
// 229/01: `/aof:assess` replaced `/aof:loop-diagram` as the command that draws an item's plan.
const DIAGRAM_COMMANDS = ["packages/acd/assets/commands/assess.md", "packages/acd/assets/commands/add-diagram.md"];

// The adapter moved to @aof/diagrams with the rest of diagramming, so the sweep covers that package's
// src too: the one home is there, and the registry beside it is the only module allowed to reach it.
const DIAGRAMS_SRC = path.join(repoRoot, "packages", "diagrams", "src");

async function readEntries() {
  const entries = [];
  for (const full of [...await sourceFiles(), ...await sourceFiles(BUNDLE_ROOT), ...await sourceFiles(DIAGRAMS_SRC)]) {
    entries.push({ file: path.relative(repoRoot, full).replace(/\\/g, "/"), text: await readFile(full, "utf8") });
  }
  return entries;
}

export const archTests = [
  {
    name: "arch/133 FF-13301: the generator's name appears in src/** only in its adapter",
    run: async () => {
      const entries = await readEntries();
      for (const command of DIAGRAM_COMMANDS) assert.ok(entries.some(({ file }) => file === command), `the sweep reaches the bundle (${command})`);
      assert.deepEqual(filesNamingTheGenerator(entries), [THE_ONE_HOME]);
    },
  },
  {
    name: "arch/133 FF-13301: the config validator takes its ids from the registry, and the registry is keyed by each adapter's own id",
    run: async () => {
      const config = stripComments(await readFile(path.join(repoRoot, "packages/core/src/application/bindings/config-inspect.mjs"), "utf8"));
      assert.match(config, /import\s*\{[^}]*\bgeneratorIds\b[^}]*\}\s*from\s*["']@aof\/diagrams\/generators["']/);
      assert.match(config, /\bgeneratorIds\(\)/, "the validator calls generatorIds()");
      const registry = stripComments(await readFile(path.join(repoRoot, "packages", "diagrams", "src", "generators.mjs"), "utf8"));
      assert.match(registry, /\.map\(\(adapter\)\s*=>\s*\[adapter\.id,\s*adapter\]\)/, "the map is built from adapter.id");
      for (const id of generatorIds()) {
        assert.equal(generatorFor(id).id, id, `${id} is keyed by its own id`);
      }
    },
  },
  {
    name: "arch/133 FF-13301: every registered adapter carries the six contract keys, with readBack present",
    run: () => {
      assert.ok(generatorIds().length > 0, "at least one adapter is registered");
      for (const id of generatorIds()) {
        const adapter = generatorFor(id);
        assert.deepEqual(Object.keys(adapter).sort(), CONTRACT_KEYS, `${id} carries exactly the contract`);
        assert.ok(Object.hasOwn(adapter, "readBack"), `${id} reserves readBack`);
        assert.ok(Object.isFrozen(adapter), `${id} is frozen`);
        for (const fn of ["locate", "instructions", "toSvg"]) assert.equal(typeof adapter[fn], "function", `${id}.${fn}`);
      }
    },
  },
  {
    name: "arch/133 FF-13301 red probe: the detector fires on a planted spelling in code and in prose, and ignores a comment",
    run: () => {
      const planted = [
        { file: THE_ONE_HOME, text: `export const id = "${NEEDLE}";` },
        { file: "packages/core/src/application/bindings/config-inspect.mjs", text: `const legal = ["${NEEDLE}", "off"];` },
        { file: "packages/acd/assets/agents/aof-architect.md", text: `Draw with the ${NEEDLE} plugin.` },
        { file: "packages/core/src/application/bindings/work.mjs", text: `// the ${NEEDLE} plugin draws\nexport const x = 1;` },
        { file: "packages/diagrams/src/generators.mjs", text: `import { a } from "./generator-${NEEDLE}.mjs";` },
        { file: "packages/core/src/work/other.mjs", text: `import { a } from "./generator-${NEEDLE}.mjs";` },
      ];
      assert.deepEqual(
        filesNamingTheGenerator(planted),
        [THE_ONE_HOME, "packages/core/src/application/bindings/config-inspect.mjs", "packages/acd/assets/agents/aof-architect.md", "packages/core/src/work/other.mjs"],
        "only the registry's import of the adapter file is not a naming",
      );
    },
  },
];
