import { defaultApplication as _aofApplication } from "aof/default-application";
// FF-22907 (milestone 229 / ADR-007 §1, §4) — A RENAMED COMMAND IS GONE, WITH NO ALIAS.
//
// "The bundle ships no `continue`, `autonomous` or `loop-diagram` command on any runtime or prompt
//  version. No source or asset names `aof:continue`, `aof:autonomous` or `aof:loop-diagram`."
//
// Story 06 retires `continue` (it is `build`). The table below is the milestone's retired list: story 07
// appends `autonomous`, and the same legs then hold for it. Four legs, each read from the thing that
// would regress rather than from a list someone must remember to extend:
//   1. the BUNDLE — neither prompt version declares a retired command member or guide, and no shipped
//      file is named for one;
//   2. the REGISTRY — no descriptor carries a retired command id or route, and the one door the phase
//      kept, `build`, is registered beside `refine` and `verify`;
//   3. the SOURCE — no source module or asset names a retired command in either spelling (`aof:<name>`
//      and the Codex skill `aof-<name>`);
//   4. the FACE — a retired spelling typed at the CLI is refused (the ordinary unknown-command answer;
//      the drive names the phases it accepts), by a REAL subprocess.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const home = mkdtempSync(path.join(os.tmpdir(), "aof-ff22907-home-"));

// The retired command words, and what each became. `autonomous` (229/07) became no command at all: `aof work start`
// is the one front door, so its row names none (`became: null`) and the legs that look for a successor skip it.
const RETIRED = Object.freeze([{ word: "continue", became: "build" }, { word: "autonomous", became: null }]);

function run(args) {
  const spawned = spawnCliSync(process.execPath, [cliPath, ...args], { cwd: repoRoot, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home } });
  return { status: spawned.status, text: `${spawned.stdout ?? ""}${spawned.stderr ?? ""}` };
}

// The named spellings of one retired command: the slash command and the Codex skill.
const spelled = (word) => [`aof:${word}`, `aof-${word}`];

export const archTests = [
  {
    name: "arch/229 FF-22907 leg 1: neither prompt version's bundle declares a retired command, and no shipped file is named for one",
    run: async () => {
      const assets = path.join(repoRoot, "packages", "acd", "assets");
      for (const descriptor of ["bundle.json", path.join("v2", "bundle.json")]) {
        const parsed = JSON.parse(await readFile(path.join(assets, descriptor), "utf8"));
        const members = [...(parsed.members ?? []), ...(parsed.replace ?? []), ...(parsed.add ?? [])];
        assert.ok(members.length > 0, `${descriptor}: the sweep is non-vacuous`);
        for (const { word, became } of RETIRED) {
          const named = members.filter((member) => member.id === word || member.id === `guide-${word}-milestone` || String(member.file ?? "").includes(`${word}.md`) || String(member.file ?? "").includes(`${word}-milestone`) || String(member.target ?? "").includes(`${word}-milestone`) || member.target === `command:${word}`);
          assert.deepEqual(named.map((member) => member.id), [], `${descriptor} declares no \`${word}\` member`);
          if (became != null && (descriptor === "bundle.json" || parsed.replace?.some((member) => member.id === became))) {
            assert.ok(members.some((member) => member.id === became && member.kind === "command"), `${descriptor}: the command is \`${became}\``);
          }
        }
      }
      for (const { word, became } of RETIRED) {
        for (const dir of ["commands", path.join("v2", "commands"), path.join("v2", "guides"), path.join("fragments", "advisor")]) {
          const listed = await readdir(path.join(assets, dir));
          assert.ok(listed.length > 0, `packages/acd/assets/${dir}: the walk is non-vacuous`);
          const names = listed.filter((name) => name.startsWith(`${word}.`) || name.startsWith(`${word}-`));
          assert.deepEqual(names, [], `packages/acd/assets/${dir} ships nothing named for \`${word}\``);
        }
        if (became != null) assert.ok(existsSync(path.join(assets, "commands", `${became}.md`)) && existsSync(path.join(assets, "v2", "commands", `${became}.md`)), `\`${became}\` ships in both prompt versions`);
      }
    },
  },
  {
    name: "arch/229 FF-22907 leg 2: no descriptor carries a retired command id or route, and `build` is registered beside refine and verify",
    run: async () => {
      const commands = _aofApplication.listCommands();
      assert.ok(commands.length > 100, "the registry sweep is non-vacuous");
      for (const { word, became } of RETIRED) {
        const ids = commands.filter((command) => command.id === `work:${word}` || command.id === `work:drive-${word}` || (command.cli?.route?.[0] === "work" && (command.cli.route[1] === word || (command.cli.route[1] === "drive" && command.cli.route[2] === word)))).map((command) => command.id);
        assert.deepEqual(ids, [], `no descriptor is the retired \`${word}\``);
        if (became == null) continue;
        for (const id of [`work:${became}`, `work:drive-${became}`]) assert.ok(commands.some((command) => command.id === id), `${id} is registered`);
        assert.deepEqual(commands.find((command) => command.id === `work:${became}`).cli.route, ["work", became], "the door's route is the phase's own name");
        assert.deepEqual(commands.find((command) => command.id === `work:drive-${became}`).cli.route, ["work", "drive", became]);
      }
    },
  },
  {
    name: "arch/229 FF-22907 leg 3: no source module or asset names a retired command in either spelling",
    run: async () => {
      const files = await readRuntimeFiles(repoRoot, { runtime: "all" });
      assert.ok(files.length > 400, `guard: the walk reaches the sources and the shipped assets (${files.length})`);
      const roots = ["packages/acd/assets", "packages/learning/assets", "packages/integration-hyperagent/assets", "packages/design-system/assets"];
      const texts = [];
      for (const file of files) {
        const rel = path.relative(repoRoot, file.path).split(path.sep).join("/");
        if (rel.includes("/test/") || rel.includes("/node_modules/")) continue;
        texts.push([rel, await readFile(file.path, "utf8")]);
      }
      for (const root of roots) {
        const walk = async (dir) => {
          for (const entry of await readdir(path.join(repoRoot, dir), { withFileTypes: true })) {
            const rel = `${dir}/${entry.name}`;
            if (entry.isDirectory()) await walk(rel);
            else if (/\.(md|json|jsonc|yaml|toml|feature)$/u.test(entry.name) && !texts.some(([seen]) => seen === rel)) texts.push([rel, await readFile(path.join(repoRoot, rel), "utf8")]);
          }
        };
        await walk(root);
      }
      assert.ok(texts.some(([rel]) => rel === "packages/acd/assets/commands/build.md"), "guard: the walk reaches the prompts");
      const problems = [];
      for (const [rel, text] of texts) {
        for (const { word } of RETIRED) for (const name of spelled(word)) if (text.includes(name)) problems.push(`${rel} names ${name}`);
      }
      assert.deepEqual(problems, [], "a renamed command is spelled by its new name everywhere a person reads it");
    },
  },
  {
    name: "arch/229 FF-22907 leg 4: the CLI refuses a retired spelling, and the drive names the phases it accepts",
    run: async () => {
      for (const { word, became } of RETIRED) {
        const door = run(["work", word, "229/03"]);
        assert.equal(door.status, 1, `aof work ${word} exits 1`);
        assert.match(door.text, new RegExp(`Unknown work command "${word}"\\.`, "u"), "the ordinary unknown-command answer");
        const drive = run(["work", "drive", word, "229/03"]);
        assert.notEqual(drive.status, 0, `aof work drive ${word} is refused`);
        const phases = /accepts ([a-z-]+(?:,\s*[a-z-]+)*)\./u.exec(drive.text)?.[1].split(/,\s*/u) ?? [];
        assert.ok(phases.includes("decision-review"), `the refusal lists decision-review as one phase: ${drive.text.split("\n")[0]}`);
        if (became != null) assert.ok(phases.includes(became), `the refusal names ${became} among the phases it accepts: ${drive.text.split("\n")[0]}`);
        assert.ok(!phases.includes(word), "and does not accept the old word");
      }
    },
  },
];
