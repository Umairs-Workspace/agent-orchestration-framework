// FF-22905 — milestone 229 / ADR-006. "No `work:loop` descriptor declares `stop`, `resume`, `reclaim`, `handOff` or
// `handOffStart`. `work:stop` and `work:resume` route to the work-loop lifecycle, and the run-lineage module answers
// only `work:run-retry`."
//
// THREE LEGS. The loop's descriptor (input schema, CLI flags, and what its argv composes from a full options bag)
// names none of the five lifecycle switches, so the CLI answers each with its unknown-flag message; the registry
// answers `work:stop` and `work:resume` with the descriptors the work-loop lifecycle module builds; and no source
// module of @aof/work declares `work:resume` — the run lineage's one verb is `work:run-retry`.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultApplication as aof } from "aof/default-application";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SWITCHES = ["stop", "resume", "reclaim", "handOff", "handOffStart", "startHandOff"];

async function sources(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await sources(full));
    else if (entry.name.endsWith(".mjs")) out.push(full);
  }
  return out;
}

export const acdLifecycleVerbsOwnStopAndResumeTests = [
  {
    name: "arch/229 FF-22905 (1): the work:loop descriptor declares no lifecycle switch",
    async run() {
      const loop = aof.getCommand("work:loop");
      const declared = [...Object.keys(loop.input.properties), ...Object.keys(loop.cli.spec.flags)];
      assert.deepEqual(SWITCHES.filter((name) => declared.includes(name)), [], "no switch in the schema or the flags");
      const composed = loop.cli.argv(["229"], Object.fromEntries(SWITCHES.map((name) => [name, true])));
      assert.deepEqual(SWITCHES.filter((name) => Object.hasOwn(composed, name)), [], "and the argv composes none of them");
      for (const flag of ["--stop", "--resume", "--reclaim", "--hand-off", "--hand-off-start"]) assert.doesNotMatch(loop.cli.spec.usage, new RegExp(`${flag}(?![\\w-])`, "u"));
    },
  },
  {
    name: "arch/229 FF-22905 (2): work:stop and work:resume route to the work-loop lifecycle",
    async run() {
      const lifecycle = await readFile(path.join(root, "packages/work-loop/src/commands/lifecycle.mjs"), "utf8");
      for (const id of ["work:stop", "work:resume"]) {
        const command = aof.getCommand(id);
        assert.ok(command, `${id} is registered`);
        assert.ok(lifecycle.includes(`id: "${id}"`), `${id} is declared by the lifecycle module`);
        assert.deepEqual(command.cli.route, ["work", id.slice("work:".length)]);
      }
    },
  },
  {
    name: "arch/229 FF-22905 (3): the run-lineage module answers only work:run-retry — no @aof/work module declares work:resume",
    async run() {
      const declaring = [];
      for (const file of await sources(path.join(root, "packages/work/src"))) {
        if ((await readFile(file, "utf8")).includes('id: "work:resume"')) declaring.push(path.relative(root, file));
      }
      assert.deepEqual(declaring, []);
      assert.ok((await readFile(path.join(root, "packages/work/src/commands/resume.mjs"), "utf8")).includes('id: "work:run-retry"'), "the lineage's verb is work:run-retry");
    },
  },
];
