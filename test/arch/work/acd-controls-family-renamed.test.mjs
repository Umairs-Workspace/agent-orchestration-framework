import { defaultApplication as _aofApplication } from "aof/default-application";
// Fitness function: FF-22805 (228/ADR-006) —
//
//   "No command descriptor routes under `work loops` or `work loop-record`. The bundle ships no `loops/`
//    asset directory. `aof work`'s help lists the `controls` family."
//
// The rename is HARD: no alias, no deprecation shim, no second spelling. So the control is three legs, each
// read from the thing that would regress rather than from a list someone must remember to extend:
//
//   (a) the REGISTRY — every registered descriptor's route is read, and none starts `work loops` or is
//       `work loop-record`; the family's five verbs route under `work controls`, each carrying the id its
//       route names. Non-vacuous: a planted descriptor under the retired route is caught by the same
//       predicate, and the five verbs are demanded present so an emptied family cannot pass.
//   (b) the BUNDLE — `packages/acd/assets/` ships `controls/` and no `loops/`, and not one bundle member
//       sources from or targets a `loops/` path.
//   (c) the HELP — the usage `aof work` prints for an unknown subcommand names the family, and
//       `aof work controls --help` lists its five verbs. Both are read from a REAL subprocess, because the
//       help is the CLI shim's, not a descriptor's.
//
// The old spellings answer the CLI's ordinary unknown-command answer, which is asserted by running them
// beside a verb that never existed (the same body, differing only in the name it quotes).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";

import { spawnCliSync } from "../../support/cli-spawn.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const VERBS = Object.freeze(["show", "map", "check", "document", "record"]);
const home = mkdtempSync(path.join(os.tmpdir(), "aof-ff22805-home-"));

const retired = (route) => Array.isArray(route) && route[0] === "work" && (route[1] === "loops" || route[1] === "loop-record");
const retiredRoutes = (commands) => commands.filter((command) => retired(command.cli?.route)).map((command) => `${command.id}: ${command.cli.route.join(" ")}`);

function run(args) {
  const spawned = spawnCliSync(process.execPath, [cliPath, ...args], { cwd: repoRoot, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home } });
  return { status: spawned.status, text: `${spawned.stdout ?? ""}${spawned.stderr ?? ""}` };
}

export const archTests = [
  {
    name: "arch/228 FF-22805 leg 1: no command descriptor routes under `work loops` or `work loop-record`, and the family routes under `work controls`",
    run: async () => {
      const commands = _aofApplication.listCommands();
      assert.ok(commands.length > 100, "the registry sweep is non-vacuous");
      assert.deepEqual(retiredRoutes(commands), [], "no descriptor carries a retired route");
      assert.deepEqual(
        retiredRoutes([{ id: "work:planted", cli: { route: ["work", "loops", "show"] } }, { id: "work:planted-two", cli: { route: ["work", "loop-record"] } }]),
        ["work:planted: work loops show", "work:planted-two: work loop-record"],
        "self-check: the predicate catches a planted descriptor under either retired route",
      );
      const family = commands.filter((command) => command.cli?.route?.[0] === "work" && command.cli.route[1] === "controls");
      assert.deepEqual(family.map((command) => command.cli.route[2]).sort(), [...VERBS].sort(), "the family is exactly its five verbs");
      for (const command of family) assert.equal(command.id, `work:controls-${command.cli.route[2]}`, `${command.id} carries the id its route names`);
      assert.ok(!commands.some((command) => /^work:(?:loops-|loop-document$|loop-record$)/u.test(command.id)), "and no retired command id is registered");
    },
  },
  {
    name: "arch/228 FF-22805 leg 2: the bundle ships no `loops/` asset directory — it ships `controls/`",
    run: async () => {
      const assets = path.join(repoRoot, "packages", "acd", "assets");
      assert.ok(!existsSync(path.join(assets, "loops")), "packages/acd/assets/loops/ does not exist");
      const shipped = (await readdir(path.join(assets, "controls"))).filter((name) => name.endsWith(".md"));
      assert.ok(shipped.length >= 17, `packages/acd/assets/controls/ holds the registry's records (${shipped.length}), so the walk is not the empty set`);
      const descriptor = JSON.parse(await readFile(path.join(assets, "bundle.json"), "utf8"));
      const members = (descriptor.members ?? []).filter((member) => `${member.file ?? ""} ${member.target ?? ""}`.includes("controls/") || `${member.file ?? ""} ${member.target ?? ""}`.includes("loops/"));
      assert.ok(members.length >= shipped.length, "the descriptor names a member for every shipped record (non-vacuous)");
      for (const member of members) {
        assert.ok(String(member.file).startsWith("controls/"), `${member.file} sources from controls/`);
        assert.ok(String(member.target).startsWith(".aof/controls/"), `${member.target} installs under .aof/controls/`);
      }
      const manifest = await readFile(path.join(assets, "manifest.json"), "utf8");
      assert.ok(!manifest.includes('"path": ".aof/loops/'), "and the shipped manifest lists no `.aof/loops/` path");
    },
  },
  {
    name: "arch/228 FF-22805 leg 3: `aof work`'s help lists the `controls` family, and `aof work controls --help` its five verbs",
    run: async () => {
      const unknown = run(["work", "no-such-verb-ff22805"]);
      assert.notEqual(unknown.status, 0);
      for (const verb of VERBS) assert.match(unknown.text, new RegExp(`aof work controls ${verb}\\b`, "u"), `aof work's examples list controls ${verb}`);
      const help = run(["work", "controls", "--help"]);
      assert.equal(help.status, 0, help.text);
      for (const verb of VERBS) assert.match(help.text, new RegExp(`aof work controls ${verb}\\b`, "u"), `controls --help lists ${verb}`);
      const top = run(["--help"]);
      assert.match(top.text, /aof work controls show/u, "the top-level help, derived from the registry, lists the family too");
    },
  },
  {
    name: "arch/228 FF-22805 leg 4: the retired spellings answer the CLI's ordinary unknown-command answer, with no alias",
    run: async () => {
      const body = (text) => text.replace(/Unknown work command "[^"]*"\./u, 'Unknown work command "<name>".').replace(/\s+$/u, "");
      const control = body(run(["work", "no-such-verb-ff22805"]).text.replace("no-such-verb-ff22805", "<name>"));
      for (const argv of [["work", "loops", "show"], ["work", "loops", "--help"], ["work", "loop-record", "228"]]) {
        const answer = run(argv);
        assert.equal(answer.status, 1, `${argv.join(" ")} exits 1`);
        assert.equal(body(answer.text), control, `${argv.join(" ")} answers exactly as a verb that never existed does`);
      }
    },
  },
];
