
import { defaultApplication as _aofApplication } from "aof/default-application";
// Fitness function: acd-launcher-seam (m42 wave (d) leg d1, wave-3 tail part 2 —
// the successor of acd-desktop-verbs-outside-bijection, REWORKED twice as its
// subject migrated). The original gate kept launcher verbs OUT of the registry so
// no bijection probe could hang on a serve; the launcher seam inverts the
// posture: a verb whose real body is a long-lived foreground process now
// REGISTERS, declaring the body as `cli.launch` — and what this gate protects is
// the seam's discipline:
//
//  A. THE SHIMS STAY SHIMS: `repo` and `desktop` dispatch in meshCommand only as
//     no-verb/unknown-verb refusal shims (refusals a route cannot express) and
//     register NO bare `mesh:repo` / `mesh:desktop` id — their inner verbs are
//     the three-word-routed commands (mesh:repo-publish, app:install,
//     app:run).
//  B. THE SEAM SHAPE: every registered command declaring `cli.launch` also keeps
//     a runnable PROBE — a real run() plus the cli.spec/json faces — because the
//     probe IS the verb's --json face. (That the probe returns without blocking
//     is proven behaviourally by the bijection gates' spawn probes.) Armed
//     non-vacuously: mesh:ui and mesh:serve ride the seam today.
//  C. THE PROBE RULE IS FACE POLICY: packages/core/src/spine/face.mjs consults cli.launch ONLY
//     when --json was not asked for — `--json` can never launch, so a bijection
//     spawn probe can never hang on a serve BY CONSTRUCTION, not per-command
//     care. Self-checked with a synthetic unguarded face body.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const listCommands = _aofApplication.listCommands;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const CLI_MJS = path.join(repoRoot, "packages", "core", "src", "cli.mjs");
const FACE_MJS = path.join(repoRoot, "packages/core/src/application/bindings/spine/face.mjs");

function stripComments(source) {
  return source.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

// Isolate the meshCommand body (borrowed from acd-mesh-command-cli-bijection) so a
// dispatch grep cannot be satisfied by some other function's `subcommand === "…"`.
function meshCommandBody(source) {
  const start = source.search(/(?:async\s+)?function\s+meshCommand\s*\(/);
  if (start === -1) return "";
  const re = /\n(?:export\s+)?(?:async\s+)?function\s/g;
  re.lastIndex = start + 1;
  const next = re.exec(source);
  return source.slice(start, next ? next.index : source.length);
}

// The detector for proof C: the cli.launch consult in runCommandFace must be
// guarded by the probe rule (--json never launches). Text-level on purpose — the
// guard IS the policy line, and a rework that drops it should have to face this
// gate, not slip past a looser semantic probe.
export function launchConsultUnguarded(faceSource) {
  const code = stripComments(faceSource);
  if (!/cli\.launch/.test(code)) return "face never consults cli.launch — the launcher seam is gone";
  const guarded = /options\.json\s*!==\s*true\s*&&\s*typeof\s+cli\.launch\s*===\s*["']function["']/.test(code);
  return guarded ? null : "the cli.launch consult is not guarded by `options.json !== true` — a --json invocation could launch, and a bijection spawn probe could hang on a serve";
}

// The registry ids as a Set, for the "no bare shim id" check.
const registryMeshVerbs = () =>
  new Set(
    listCommands()
      .filter((c) => c.id.startsWith("mesh:"))
      .map((c) => c.id.slice("mesh:".length)),
  );

// The nested groups whose no-verb/unknown-verb refusals a route cannot express:
// each keeps a ladder SHIM in meshCommand and must never register its bare name.
const SHIM_VERBS = ["repo", "desktop"];

export const archTests = [
  {
    name: "arch/m42-launcher-seam (A): the repo + desktop shims dispatch in meshCommand but register NO bare mesh:repo / mesh:desktop id (their inner verbs are the three-word routes)",
    run: async () => {
      const body = meshCommandBody(stripComments(await readFile(CLI_MJS, "utf8")));
      assert.ok(body.length > 0, "meshCommand is defined");
      const registry = registryMeshVerbs();
      for (const verb of SHIM_VERBS) {
        assert.ok(
          new RegExp(`subcommand\\s*===\\s*["']${verb}["']`).test(body),
          `\`${verb}\` keeps its no-verb/unknown-verb shim in meshCommand`,
        );
        assert.ok(
          !registry.has(verb),
          `no bare mesh:${verb} id — the shim is a refusal door, never a command`,
        );
      }
      // The inner verbs ARE registered (the shims guard real, routed commands).
      assert.ok(registry.has("repo-publish"), "mesh:repo-publish is a registered three-word-routed command");
      // `desktop` is the old name of `aof app`: its shim points there and has no command of its own.
      assert.deepEqual([...registry].filter((id) => id.startsWith("desktop")), []);
    },
  },
  {
    name: "arch/m42-launcher-seam (B): every cli.launch command keeps a runnable probe (run + spec + json), and the seam is armed (mesh:ui, mesh:serve ride it)",
    run: async () => {
      const launchers = listCommands().filter((c) => typeof c.cli?.launch === "function");
      const ids = launchers.map((c) => c.id);
      for (const id of ["mesh:ui", "mesh:serve", "mesh:gateway", "graph:serve", "work:ui", "assets:ui"]) {
        assert.ok(ids.includes(id), `${id} declares cli.launch (the seam is armed, not vacuous)`);
      }
      for (const command of launchers) {
        assert.equal(typeof command.run, "function", `${command.id}: a launcher keeps a runnable probe (run)`);
        assert.equal(typeof command.cli.spec?.usage, "string", `${command.id}: the probe declares its face contract (spec.usage)`);
        assert.equal(typeof command.cli.json, "function", `${command.id}: the probe is the --json face (cli.json)`);
        assert.ok(Array.isArray(command.cli.route) && command.cli.route.length > 0, `${command.id}: a launcher rides the route table (cli.route)`);
      }
    },
  },
  {
    name: "arch/m42-launcher-seam (C): the face consults cli.launch only when --json was not asked for — a --json invocation can never launch",
    run: async () => {
      const problem = launchConsultUnguarded(await readFile(FACE_MJS, "utf8"));
      assert.equal(problem, null, problem ?? "");
    },
  },
  {
    // 2026-09-12 — every entry (bin/aof.mjs, cli.mjs's main guard, the SEA bootstrap) prints
    // ONLY `error.message`: the right shape for the command-error contract (`.code` +
    // `.status`, which loops-commands/03 pins on stderr byte for byte) and the wrong shape for
    // a launcher body that falls over hours in with an UNCODED fault — a live loop died with one
    // unstacked line on stderr and three settle sites it could have come from. The seam folds
    // the origin frames INTO the message for an error outside the contract, so all three
    // entries print them without a launcher rebuild; a contract refusal passes untouched.
    // Behavioural, through the real face.
    name: "arch/m42-launcher-seam (D): an uncoded fault escaping a launcher body carries its origin frames in the message the entries print; a contract refusal passes untouched",
    run: async () => {
      const { runCommandFace } = await Promise.resolve(Object.freeze({
  BASE_FLAGS: _aofApplication.cli.BASE_FLAGS,
  parseSpecArgv: _aofApplication.cli.parseSpecArgv,
  deriveRouteTable: _aofApplication.cli.deriveRouteTable,
  resolveRoute: _aofApplication.cli.resolveRoute,
  runCommandFace: _aofApplication.cli.runCommandFace,
}));
      const launcher = (body) => ({
        id: "mesh:synthetic-launcher",
        run: async () => ({ probe: true }),
        cli: { route: ["mesh", "synthetic-launcher"], spec: { usage: "x" }, argv: () => ({}), json: (r) => r, launch: () => body },
      });
      const escape = async (command) => {
        try {
          await runCommandFace(command, []);
        } catch (error) {
          return error;
        }
        return null;
      };

      // The fault: no code, no status — a seam nobody was reading.
      function readSettledRecord() {
        throw new TypeError("Cannot read properties of null (reading 'state')");
      }
      const fault = await escape(launcher(async () => { readSettledRecord(); }));
      assert.ok(fault instanceof TypeError, "the death still propagates to the entry (exit 1 stays the contract)");
      const [first, ...rest] = fault.message.split("\n");
      assert.equal(first, "Cannot read properties of null (reading 'state')", "the first line is the message, unchanged");
      assert.ok(rest.length > 0 && rest.every((line) => /^\s+at /u.test(line)), "the remaining lines are the stack frames");
      assert.ok(rest.some((line) => line.includes("readSettledRecord")), "…and they name the origin");

      // The refusal: the contract's own shape, printed by the entries as the one line it is.
      const refusal = await escape(launcher(async () => {
        const error = new Error("scope matched neither admitted loop scope form");
        error.code = "loop-scope-unsupported";
        error.status = 400;
        throw error;
      }));
      assert.equal(refusal.message, "scope matched neither admitted loop scope form", "a contract error's message is untouched");
      assert.equal(refusal.code, "loop-scope-unsupported");
      assert.equal(refusal.status, 400);
    },
  },
  {
    name: "arch/m42-launcher-seam (self-check): an unguarded cli.launch consult and a launch-only command are the violations this fitness catches (non-vacuous)",
    run: async () => {
      // A synthetic face whose launch consult ignores the probe rule.
      const unguarded = [
        "export async function runCommandFace(command, args) {",
        "  const cli = command.cli ?? {};",
        "  const options = parseSpecArgv(args, cli.spec, command.id);",
        "  if (typeof cli.launch === \"function\") {",
        "    const body = cli.launch(options);",
        "    if (body != null) { await body(await cli.argv(options._, options), { options }); return; }",
        "  }",
        "}",
      ].join("\n");
      assert.notEqual(launchConsultUnguarded(unguarded), null, "an unguarded launch consult trips the detector");
      // And a registry entry that declared launch but dropped its probe would
      // fail proof B's run-is-a-function assertion — the violation shape.
      const launchOnly = { id: "mesh:synthetic", cli: { launch: () => () => {}, spec: { usage: "x" }, json: (r) => r, route: ["mesh", "synthetic"] } };
      assert.notEqual(typeof launchOnly.run, "function", "a launch-only command (no probe) is what proof B refuses");
    },
  },
  {
    // TECH_DEBT 4 (B): a launcher that takes a workspace resolves `--workspace` exactly as the
    // invoke path does, and `mesh serve --serve` loads the root it is handed. Before, the flag was
    // declared on serve and ignored: the daemon only ever loaded `process.cwd()`. Behavioural,
    // through the real face, with a synthetic launcher that records what it was handed.
    name: "arch/m42-launcher-seam (E): a launcher's --workspace reaches its body as faceCtx.workspaceRoot, and mesh serve --serve loads it",
    run: async () => {
      const runCommandFace = _aofApplication.cli.runCommandFace;
      const handed = [];
      const launcher = (spec) => ({
        id: "mesh:synthetic-launcher",
        run: async () => ({ probe: true }),
        cli: { route: ["mesh", "synthetic-launcher"], spec, argv: () => ({}), json: (r) => r, launch: () => async (_input, faceCtx) => { handed.push(faceCtx.workspaceRoot); } },
      });
      const takesWorkspace = { usage: "x", flags: { workspace: { type: "string", description: "w" } } };
      const elsewhere = path.join(repoRoot, "packages");
      await runCommandFace(launcher(takesWorkspace), ["--workspace", elsewhere]);
      await runCommandFace(launcher(takesWorkspace), []);
      await runCommandFace(launcher({ usage: "x", workspace: false }), []);
      assert.deepEqual(handed, [elsewhere, process.cwd(), undefined], "the asked-for path, else the cwd, and nothing for a launcher that takes no workspace");

      const serve = await readFile(path.join(repoRoot, "packages", "mesh", "src", "commands", "serve.mjs"), "utf8");
      assert.match(serve, /runMeshServeDaemon\(faceCtx\.options, faceCtx\.workspaceRoot\)/, "mesh serve --serve hands the daemon the resolved root");
      assert.match(serve, /async function runMeshServeDaemon\(options, workspaceRoot = process\.cwd\(\)\) \{\s*const workspace = await loadWorkspace\(workspaceRoot,/, "and the daemon loads that root");
    },
  },
];
