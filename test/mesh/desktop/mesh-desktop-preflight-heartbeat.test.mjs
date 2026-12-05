import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 126 / story 06, task
// 00_a-fourth-check-and-the-count-it-supersedes.feature.
//
// `heartbeat-hook-installed` is the FOURTH preflight check (ADR-007 §4), appended last so
// the three that shipped with `126/04` keep their order. It asks two questions of every
// workspace on this node: does its `.claude/settings.json` register the `claude-run-heartbeat`
// bundle hook, and is the file that registration names on disk. Both, because a registration
// pointing at a missing file fails at hook time and reads as healthy from the settings alone.
//
// WHY THE CHECK EXISTS, MEASURED. On the control node, 2026-09-10, a supervised loop was
// declared in a workspace registering four `aofManaged` hooks and not this one. Its runtime
// died after about a minute; with no hook no `heartbeatAt` was ever stamped, so the attempt's
// last observed liveness fell back to the `updatedAt` the reclaim wrote 8½ hours later and
// `aof work loop 01 --resume` halted `deadline-exhausted, elapsedMs=30851979` against a
// 7,200,000 ms ceiling. Nothing warned. `aof work update` installs the hook, so the condition
// was always fixable — only the report was missing.
//
// WHAT 126/06's POST-HOC REVIEW ADDED HERE. The story was accepted before any review ran, and
// the review found this suite asserting "on both faces" and "the `--json` envelope carries
// them as an ordered list of four" against `renderPreflight` alone — neither verb was invoked
// anywhere in it and no test touched a `--json` envelope, so those rows would have passed
// against a stub that always answers `pass`. The face rows below drive the two registered
// verbs and read the envelope their own `cli.json` produces. The rest of the additions are the
// review's blockers and defects: the two seams reaching the real filesystem on both faces, the
// all-skipped false `pass`, the marker accepted anywhere in the document, the constant probed
// instead of the registration, the unbounded offender list, and the throws that escaped.
//
// NOTHING HERE REACHES THE REAL MACHINE. Every workspace, settings document, hook-file answer
// and bundle declaration is injected; the check writes nothing on any path, which the
// repairs-nothing case asserts by handing it seams that record every call.
import assert from "node:assert/strict";
import path from "node:path";

const PREFLIGHT_CHECKS = _aofApplication.mesh.commandTools.mesh.desktopPreflight.PREFLIGHT_CHECKS;
const PREFLIGHT_SEAMS = _aofApplication.mesh.commandTools.mesh.desktopPreflight.PREFLIGHT_SEAMS;
const runPreflight = _aofApplication.mesh.commandTools.mesh.desktopPreflight.runPreflight;
const renderPreflight = _aofApplication.mesh.commandTools.mesh.desktopPreflight.renderPreflight;
const getCommand = _aofApplication.getCommand;
const invoke = _aofApplication.invoke;
import { withMeshDesktopFixture, seedInstalledApp, DESKTOP_APP_EXE } from "../../support/mesh-desktop-fixture.mjs";
import { renderLaunchAgent } from "@aof/mesh/commands/desktop-launch-agent";
import { PREFLIGHT_CHECKS_DARWIN } from "@aof/mesh/commands/desktop-preflight";

// The argv `markedEntry` writes: the script resolved at run time through the harness's own
// token, never a checkout's absolute path. The check reads the file to probe FROM HERE, which
// is what makes an overridden declaration checkable and a stale canonical file uncatchable.
const HOOK_ARG = "${CLAUDE_PROJECT_DIR}/.claude/hooks/aof/run-heartbeat-enqueue.mjs";

const entry = (id, args = [HOOK_ARG]) => ({ type: "command", command: "node", args, aofManaged: id });
const under = (event, ...entries) => ({ hooks: { [event]: [{ matcher: ".*", hooks: entries }] } });

const REGISTERED = under("PostToolUse", entry("claude-run-heartbeat"));
const NOT_REGISTERED = under("PostToolUse", entry("claude-artifact-sync"));

// The bundle's own declaration of the hook, injected. Its EVENT is what the check compares a
// registration against; nothing in the check re-spells it.
const DECLARATION = { id: "claude-run-heartbeat", event: "PostToolUse", claude: { args: [HOOK_ARG] } };

// The three checks that are NOT this story's subject, answered green so a failure here can
// only be the fourth one's.
function probes(overrides = {}) {
  return {
    env: {},
    nodeId: overrides.nodeId === undefined ? "fixture-node" : overrides.nodeId,
    claudeFn: async () => ({ stdout: JSON.stringify({ loggedIn: true, authMethod: "claude.ai" }), stderr: "", code: 0 }),
    buildInfoFn: () => ({ mode: "payload", buildId: "fixture.20260910T000000", installedAt: null }),
    workspacesFn: overrides.workspacesFn ?? (async () => overrides.workspaces ?? { ok: true, workspaces: [], skipped: [] }),
    workspaceConfigFn: async () => ({ mesh: { workspaceId: "fixture-ws" } }),
    settingsFn: overrides.settingsFn ?? (async () => REGISTERED),
    hookFileFn: overrides.hookFileFn ?? (async () => true),
    bundleHookFn: overrides.bundleHookFn ?? (() => DECLARATION),
    // 191/08 — `control-relay-loopback`'s machine-wide config, injected and healthy, so this suite
    // reads no real `~/.aof/aof.config.json`.
    meshConfigFn: async () => ({ mesh: { relay: { controlNode: "fixture-node" } } }),
    // 175/03 — pinned to Windows' four, so a Mac host answers the same and reaches no darwin probe.
    platform: "win32",
  };
}

const only = (preflight) => preflight.find((item) => item.code === "heartbeat-hook-installed");
const oneWorkspace = { ok: true, workspaces: [{ projectRoot: "/ws/only" }], skipped: [] };

export const meshDesktopPreflightHeartbeatTests = [
  // Scenario: the preflight reports FOUR checks, in one order, on both faces.
  {
    name: "126/06 task00 the preflight reports FOUR checks in one order — the count that supersedes 126/04 task03's three",
    async run() {
      // 191/08 (191/ADR-001 amendment 2026-11-14 §5) appended a FIFTH, `control-relay-loopback`,
      // LAST again, so the four 126/06 shipped keep their order. 126/06's own count stays its
      // feature's record; the list it pinned is now this one.
      assert.deepEqual(
        [...PREFLIGHT_CHECKS],
        ["claude-authenticated", "payload-build", "workspace-identity-pinned", "heartbeat-hook-installed", "control-relay-loopback", "board-access"],
        "four codes, the new one LAST so the three that shipped keep their order — then 191/08's fifth and 209/04's sixth",
      );

      const preflight = await runPreflight(probes({ workspaces: { ok: true, workspaces: [{ projectRoot: "/ws/a" }], skipped: [] } }));
      assert.equal(preflight.length, PREFLIGHT_CHECKS.length, "exactly the PREFLIGHT_CHECKS are reported (four, and 191/08's fifth)");
      assert.deepEqual(preflight.map((item) => item.code), [...PREFLIGHT_CHECKS], "in PREFLIGHT_CHECKS' order");

      const lines = renderPreflight(preflight);
      const text = Array.isArray(lines) ? lines.join("\n") : String(lines);
      assert.equal(preflight.filter((item) => item.code === "heartbeat-hook-installed").length, 1, "the fourth code appears once");
      assert.match(text, /heartbeat-hook-installed/, "and it reaches the shared render both faces print");
    },
  },

  // Scenario (same row, the half the delivered suite asserted against the render alone): "on
  // BOTH faces", and "the `--json` envelope carries them as an ordered list of four".
  {
    name: "126/06 task00 BOTH REGISTERED VERBS are driven, and each `--json` envelope carries the four codes in order — the leg that was asserted against renderPreflight alone",
    async run() {
      await withMeshDesktopFixture(async ({ installDir, appArtifactPath, bootstrapperArtifactPath }) => {
        await seedInstalledApp(installDir);
        const seams = probes({ workspaces: { ok: true, workspaces: [{ projectRoot: "/ws/a" }], skipped: [] } });

        const installed = await invoke(
          "mesh:desktop-install",
          { installDir, appArtifact: appArtifactPath, bootstrapperArtifact: bootstrapperArtifactPath },
          { ...seams, platform: "win32" },
        );
        const launched = await invoke(
          "mesh:desktop-run",
          { installDir },
          { ...seams, platform: "win32", spawnFn: () => ({ pid: 1, on() {}, unref() {} }) },
        );

        for (const [face, result] of [["mesh:desktop-install", installed], ["mesh:desktop-run", launched]]) {
          const envelope = getCommand(face).cli.json(result);
          assert.equal(envelope.ok, true, `${face}: the envelope reports success`);
          assert.ok(Array.isArray(envelope.preflight), `${face}: the envelope carries preflight as a LIST`);
          assert.equal(envelope.preflight.length, PREFLIGHT_CHECKS.length, `${face}: an ordered list of FOUR, and 191/08's fifth`);
          assert.deepEqual(
            envelope.preflight.map((item) => item.code),
            [...PREFLIGHT_CHECKS],
            `${face}: in PREFLIGHT_CHECKS' order`,
          );
          assert.equal(
            envelope.preflight.find((item) => item.code === "heartbeat-hook-installed").status,
            "pass",
            `${face}: the fourth check really ran over the injected seams — a stub could not know this`,
          );
        }

        assert.deepEqual(installed.preflight, launched.preflight, "and the two faces report the SAME four");
      });
    },
  },

  // BLOCKER (126/06 review): both new seams were dropped on both faces, so the two reads hit
  // the real filesystem on the only path an operator takes and no caller could displace them.
  {
    name: "126/06 task00 the two 126/06 seams REACH the check through both verbs' ctx — the drop that made every operator-path read hit the real filesystem",
    async run() {
      await withMeshDesktopFixture(async ({ installDir, appArtifactPath, bootstrapperArtifactPath }) => {
        await seedInstalledApp(installDir);

        for (const [face, input, extra] of [
          ["mesh:desktop-install", { installDir, appArtifact: appArtifactPath, bootstrapperArtifact: bootstrapperArtifactPath }, { platform: "win32" }],
          ["mesh:desktop-run", { installDir }, { platform: "win32", spawnFn: () => ({ pid: 1, on() {}, unref() {} }) }],
        ]) {
          const settingsCalls = [];
          const hookFileCalls = [];
          const bundleCalls = [];
          const result = await invoke(face, input, {
            ...probes({
              workspaces: { ok: true, workspaces: [{ projectRoot: "/ws/injected" }], skipped: [] },
              settingsFn: async (root) => {
                settingsCalls.push(root);
                return REGISTERED;
              },
              hookFileFn: async (hookPath) => {
                hookFileCalls.push(hookPath);
                return true;
              },
              bundleHookFn: () => {
                bundleCalls.push("asked");
                return DECLARATION;
              },
            }),
            ...extra,
          });

          assert.deepEqual(settingsCalls, ["/ws/injected"], `${face}: the injected settingsFn was called — not the real filesystem`);
          assert.equal(hookFileCalls.length, 1, `${face}: the injected hookFileFn was called`);
          assert.equal(bundleCalls.length, 1, `${face}: the injected bundle declaration was read once`);
          assert.equal(
            result.preflight.find((item) => item.code === "heartbeat-hook-installed").status,
            "pass",
            `${face}: and its answer is the one the seams gave`,
          );
        }
      });
    },
  },

  // The forwarding is by CONSTRUCTION, not by two hand-kept lists: a seam the check reads and
  // the faces do not forward is the defect above, and this is what makes it unrepeatable.
  {
    name: "126/06 task00 every seam runPreflight reads is named in PREFLIGHT_SEAMS, which is the ONE list both faces forward",
    async run() {
      const source = await (await import("node:fs/promises")).readFile(
        new URL("../../../packages/mesh/src/commands/desktop-preflight.mjs", import.meta.url),
        "utf8",
      );
      const read = new Set([...source.matchAll(/options\.([A-Za-z][A-Za-z0-9]*)/g)].map((match) => match[1]));
      const forwarded = new Set(PREFLIGHT_SEAMS);
      for (const seam of read) {
        assert.ok(forwarded.has(seam), `\`options.${seam}\` is read but not in PREFLIGHT_SEAMS, so no face forwards it`);
      }
      assert.ok(read.size >= 8, `non-vacuous: the sweep found ${read.size} option reads`);

      const face = await (await import("node:fs/promises")).readFile(
        new URL("../../../packages/mesh/src/commands/desktop.mjs", import.meta.url),
        "utf8",
      );
      assert.equal(
        // 175/03: each verb overrides exactly one key — the install dir it resolved.
        [...face.matchAll(/runPreflight\(preflightSeams\(\{ \.\.\.ctx, installDir: [^,{}]+ \}\)\)/g)].length,
        2,
        "and both verbs forward that one list rather than spelling keys of their own",
      );
    },
  },

  // Scenario Outline: the check over each condition — and a probe that cannot answer is a fail.
  {
    name: "126/06 task00 outline the check over each condition — registered-and-present passes, and every other shape is a FAIL that names what it found",
    async run() {
      const cases = [
        {
          why: "registers the id and the file is present",
          settingsFn: async () => REGISTERED,
          hookFileFn: async () => true,
          status: "pass",
          names: [],
        },
        {
          why: "registers the id but the file is absent — the shape that fails silently at hook time",
          settingsFn: async () => REGISTERED,
          hookFileFn: async () => false,
          status: "fail",
          names: ["/ws/only", "run-heartbeat-enqueue.mjs"],
        },
        {
          why: "omits the id entirely — the measured test-bed's shape",
          settingsFn: async () => NOT_REGISTERED,
          hookFileFn: async () => true,
          status: "fail",
          names: ["/ws/only", "claude-run-heartbeat"],
        },
        {
          why: "the settings document cannot be read — a probe that cannot answer is a FAIL, never a pass",
          settingsFn: async () => {
            throw new Error("ENOENT: no such file or directory");
          },
          hookFileFn: async () => true,
          status: "fail",
          names: ["/ws/only", "ENOENT"],
        },
      ];

      for (const testCase of cases) {
        const found = only(await runPreflight(probes({ workspaces: oneWorkspace, settingsFn: testCase.settingsFn, hookFileFn: testCase.hookFileFn })));
        assert.equal(found.status, testCase.status, testCase.why);
        for (const named of testCase.names) {
          assert.ok(found.message.includes(named), `${testCase.why} — the message names ${named} (got: ${found.message})`);
        }
      }
    },
  },

  // DEFECT (126/06 review): the marker was accepted ANYWHERE in the document, so a marker
  // under a key the harness never dispatches reported `pass` — the exact silent green the
  // check exists to refuse, one level up from the one it was written for.
  {
    name: "126/06 task00 the registration must sit under the event the hook is DECLARED for — a marker parked elsewhere in the document dispatches nothing and is a FAIL",
    async run() {
      const parked = [
        {
          why: "under a different event than the declaration names",
          settings: under("SessionEnd", entry("claude-run-heartbeat")),
          names: ["SessionEnd", "PostToolUse"],
        },
        {
          why: "outside the `hooks` map entirely — an operator's disabled shelf",
          settings: { hooks: {}, disabledByOperator: [entry("claude-run-heartbeat")] },
          names: ["outside the `hooks` map"],
        },
        {
          why: "at the document root, with no `hooks` map at all",
          settings: entry("claude-run-heartbeat"),
          names: ["outside the `hooks` map"],
        },
      ];

      for (const testCase of parked) {
        const found = only(await runPreflight(probes({ workspaces: oneWorkspace, settingsFn: async () => testCase.settings })));
        assert.equal(found.status, "fail", testCase.why);
        for (const named of testCase.names) {
          assert.ok(found.message.includes(named), `${testCase.why} — names ${named} (got: ${found.message})`);
        }
      }

      // Non-vacuity, and the other half of the same rule: the event comes from the DECLARATION,
      // so a bundle that declares the hook on another event makes that other event the right one.
      const moved = only(await runPreflight(probes({
        workspaces: oneWorkspace,
        settingsFn: async () => under("SessionEnd", entry("claude-run-heartbeat")),
        bundleHookFn: () => ({ ...DECLARATION, event: "SessionEnd" }),
      })));
      assert.equal(moved.status, "pass", "the check follows the declaration rather than a constant beside it");
    },
  },

  // DEFECT (126/06 review): the file was a hardcoded constant while the real entry carries its
  // path in `args`. An overridden hook got a false FAIL; a stale canonical file beside a missing
  // registered one got a false PASS.
  {
    name: "126/06 task00 the file probed is the one the REGISTRATION names, not a constant beside the check — so an override is checkable and a stale canonical file is not mistaken for it",
    async run() {
      const overridden = "${CLAUDE_PROJECT_DIR}/tools/heartbeat.mjs";
      const probed = [];
      const found = only(await runPreflight(probes({
        workspaces: oneWorkspace,
        settingsFn: async () => under("PostToolUse", entry("claude-run-heartbeat", [overridden])),
        hookFileFn: async (hookPath) => {
          probed.push(hookPath);
          return false;
        },
      })));

      assert.equal(probed.length, 1, "one probe, for the file the registration names");
      assert.equal(probed[0], path.resolve("/ws/only", "/ws/only/tools/heartbeat.mjs"), "the ${CLAUDE_PROJECT_DIR} token is substituted exactly as the harness would");
      assert.ok(!probed[0].includes("run-heartbeat-enqueue"), "the canonical file is NOT what was asked about");
      assert.equal(found.status, "fail");
      assert.ok(found.message.includes(overridden), `the verdict names the file as the settings file spells it (got: ${found.message})`);
      assert.ok(!found.message.includes("\\"), "and it prints the separator the settings, the bundle and the docs all use");

      // The registration that names no file at all is its own answer, not "not registered".
      const nameless = only(await runPreflight(probes({
        workspaces: oneWorkspace,
        settingsFn: async () => under("PostToolUse", entry("claude-run-heartbeat", [])),
      })));
      assert.equal(nameless.status, "fail");
      assert.ok(nameless.message.includes("names no file to run"), `got: ${nameless.message}`);
    },
  },

  // Scenario: every workspace that lacks the hook is named, not just the first.
  {
    name: "126/06 task00 EVERY workspace that lacks the hook is named, and the one that carries it is not",
    async run() {
      const workspaces = {
        ok: true,
        workspaces: [{ projectRoot: "/ws/good" }, { projectRoot: "/ws/bad-one" }, { projectRoot: "/ws/bad-two" }],
        skipped: [],
      };
      const found = only(await runPreflight(probes({
        workspaces,
        settingsFn: async (root) => (root === "/ws/good" ? REGISTERED : NOT_REGISTERED),
      })));

      assert.equal(found.status, "fail");
      assert.ok(found.message.includes("/ws/bad-one"), "the first offender is named");
      assert.ok(found.message.includes("/ws/bad-two"), "and so is the second — a report that stops at the first is a report of one fault");
      assert.ok(!found.message.includes("/ws/good"), "the healthy workspace is not named");
    },
  },

  // DEFECT (126/06 review): the offender list was joined verbatim — measured 33,030 characters
  // for 300 offenders. F-28's lesson had been applied to the skip list, not to the list that
  // actually explodes.
  {
    name: "126/06 task00 the offender list is BOUNDED — three hundred offenders still produce a verdict an operator can read, and the ones not named are counted",
    async run() {
      const workspaces = {
        ok: true,
        workspaces: Array.from({ length: 300 }, (_, index) => ({ projectRoot: `/ws/project-number-${index}` })),
        skipped: Array.from({ length: 327 }, (_, index) => ({ workspaceId: `ws-${index}`, reason: "workdir-missing" })),
      };
      const found = only(await runPreflight(probes({ workspaces, settingsFn: async () => NOT_REGISTERED })));

      assert.equal(found.status, "fail");
      assert.ok(found.message.length < 1200, `the whole verdict stays readable (got ${found.message.length} characters)`);
      assert.ok(found.message.includes("/ws/project-number-0"), "the first offender is still named");
      assert.match(found.message, /and \d+ more not named/, "and the remainder is COUNTED rather than dropped in silence");
      assert.ok(found.message.includes("327 workspace(s) skipped"), "skips are counted too (F-28)");
      assert.ok(found.message.includes("aof work update"), "the remedy is named, because a fault with no remedy is an accusation");
    },
  },

  // DEFECT (126/06 review): `aof work update` cannot be run "in" a transient temp-launcher root
  // whose settings are unreadable, so one remedy sentence over both classes is permanently red
  // with an inapplicable instruction. Three such roots exist on the live control node.
  {
    name: "126/06 task00 a workspace that could not be READ is reported as its own class — `aof work update` is offered only where it is the remedy",
    async run() {
      const workspaces = {
        ok: true,
        workspaces: [{ projectRoot: "/ws/no-hook" }, { projectRoot: "/tmp/launcher-abc" }],
        skipped: [],
      };
      const mixed = only(await runPreflight(probes({
        workspaces,
        settingsFn: async (root) => {
          if (root === "/tmp/launcher-abc") throw new Error("ENOENT");
          return NOT_REGISTERED;
        },
      })));
      assert.equal(mixed.status, "fail");
      assert.ok(mixed.message.includes("run `aof work update` in each: /ws/no-hook"), `the remedy is scoped to the class it fixes (got: ${mixed.message})`);
      assert.ok(mixed.message.includes("does not fix"), "and the unreadable class says so in its own sentence");
      assert.ok(mixed.message.includes("/tmp/launcher-abc"), "naming the root it could not read");

      // Unreadable ALONE is still a fail — nothing was checked, so nothing can be vouched for —
      // and it does not tell the operator to run a command that would change nothing.
      const unreadableOnly = only(await runPreflight(probes({
        workspaces: { ok: true, workspaces: [{ projectRoot: "/tmp/launcher-abc" }], skipped: [] },
        settingsFn: async () => {
          throw new Error("ENOENT");
        },
      })));
      assert.equal(unreadableOnly.status, "fail");
      assert.ok(!unreadableOnly.message.includes("run `aof work update` in each"), `no inapplicable remedy (got: ${unreadableOnly.message})`);

      // A settings document that PARSES but is not an object is an unreadable SHAPE, not an
      // absent registration: `aof work update` would refuse to merge into it.
      for (const shape of [[], "true", 7, true, null]) {
        const found = only(await runPreflight(probes({ workspaces: oneWorkspace, settingsFn: async () => shape })));
        assert.equal(found.status, "fail", `${JSON.stringify(shape)} is a fail`);
        assert.ok(
          found.message.includes("rather than a settings object"),
          `${JSON.stringify(shape)} is reported as a shape, not as "no hook registered" (got: ${found.message})`,
        );
      }
    },
  },

  // Scenario: a node with no workspaces registered is a pass, not a fault.
  {
    name: "126/06 task00 a node with no workspaces registered is a PASS — there is nothing that could lose its liveness",
    async run() {
      const found = only(await runPreflight(probes({ workspaces: { ok: true, workspaces: [], skipped: [] } })));
      assert.equal(found.status, "pass");
      assert.match(found.message, /No workspace is registered to this node/);
    },
  },

  // BLOCKER (126/06 review): GENUINELY NONE and ALL SKIPPED are different facts, and the check
  // answered `pass — No workspace is registered to this node` for both. This node carries 327
  // skips, so the false one was the live path; its sibling already reports FAIL on that answer.
  {
    name: "126/06 task00 ALL SKIPPED is not the same fact as NONE REGISTERED — a node whose every row was skipped checked nothing and cannot report a pass",
    async run() {
      const allSkipped = {
        ok: true,
        workspaces: [],
        skipped: Array.from({ length: 327 }, (_, index) => ({ workspaceId: `ws-${index}`, reason: "workdir-missing" })),
      };
      const found = only(await runPreflight(probes({ workspaces: allSkipped })));
      assert.equal(found.status, "fail", "nothing was checked, so nothing can be vouched for");
      assert.ok(found.message.includes("327"), `the verdict says how many (got: ${found.message})`);
      assert.ok(!found.message.includes("No workspace is registered to this node"), "and it does not claim a fact that is untrue");

      // The sibling that was already right about this answer stays right, and the two now agree.
      const preflight = await runPreflight(probes({ workspaces: allSkipped }));
      const sibling = preflight.find((item) => item.code === "workspace-identity-pinned");
      assert.equal(sibling.status, "fail", "workspace-identity-pinned reported FAIL on this answer all along");
    },
  },

  // Scenario: an unenumerable node is a FAIL rather than a silent pass.
  {
    name: "126/06 task00 an unenumerable node is a FAIL rather than a silent pass — in all three ways it can fail to answer",
    async run() {
      const noIdentity = only(await runPreflight(probes({ nodeId: null })));
      assert.equal(noIdentity.status, "fail", "no node identity yet");
      assert.match(noIdentity.message, /could not be enumerated/);

      const threw = only(await runPreflight(probes({
        workspacesFn: async () => {
          throw new Error("the projection store would not open");
        },
      })));
      assert.equal(threw.status, "fail", "the resolver threw");
      assert.ok(threw.message.includes("the projection store would not open"), "and it carries what the resolver said");

      const notOk = only(await runPreflight(probes({ workspaces: { ok: false, workspaces: [], skipped: [] } })));
      assert.equal(notOk.status, "fail", "the resolver answered ok:false — empty workspaces there means 'did not answer', never 'none'");

      // A DEGRADED answer — `ok:true` with a non-array where a list belongs — is a short report,
      // never a TypeError out of the verb.
      const degraded = await runPreflight(probes({ workspaces: { ok: true, workspaces: null, skipped: "many" } }));
      assert.equal(only(degraded).status, "pass", "no workspaces and no skips readable ⇒ nothing registered");
      assert.equal(degraded.length, PREFLIGHT_CHECKS.length, "and all four checks (and 191/08's fifth) still answered");
    },
  },

  // Scenario: the check repairs nothing and reaches nothing it was not given.
  {
    name: "126/06 task00 the check REPAIRS nothing, reaches only its injected seams, counts skips rather than listing them, and names the remedy",
    async run() {
      const calls = [];
      const workspaces = {
        ok: true,
        workspaces: [{ projectRoot: "/ws/bad" }],
        // A live control node carries hundreds of these; F-28 measured a sibling check
        // printing 16,827 characters of them on one line, which is a verdict no operator
        // can read. This one COUNTS them.
        skipped: Array.from({ length: 327 }, (_, index) => ({ workspaceId: `ws-${index}`, reason: "workdir-missing" })),
      };
      const found = only(await runPreflight(probes({
        workspaces,
        settingsFn: async (root) => {
          calls.push(["settings", root]);
          return NOT_REGISTERED;
        },
        hookFileFn: async (hookPath) => {
          calls.push(["hookFile", hookPath]);
          return true;
        },
      })));

      assert.equal(found.status, "fail");
      assert.ok(found.message.includes("aof work update"), "the remedy is named, because a fault with no remedy is an accusation");
      assert.ok(found.message.includes("327 workspace(s) skipped"), "skips are COUNTED, not enumerated (F-28)");
      assert.ok(found.message.length < 1000, `the whole message stays readable (got ${found.message.length} characters)`);
      assert.deepEqual(calls, [["settings", "/ws/bad"]], "one read, for the workspace the resolver named, and no hook-file probe behind a failed registration test");
    },
  },

  // DEFECT (126/06 review): "fails closed" was ONE call wide. A throw from the registration
  // search or from an injected `hookFileFn` escaped `runPreflight` into the face — and on
  // `mesh:desktop-run` that lands AFTER the app has been spawned detached, enveloping a launch
  // that succeeded as a refusal.
  {
    name: "126/06 task00 fails closed AT THE VERB — a throw from any probe becomes a reported FAIL, never an escaping error behind an app that is already running",
    async run() {
      const throwers = [
        { why: "the hook-file probe", overrides: { hookFileFn: async () => { throw new Error("probe exploded"); } } },
        { why: "the bundle declaration", overrides: { bundleHookFn: () => { throw new Error("bundle unreadable"); } } },
      ];
      for (const thrower of throwers) {
        const preflight = await runPreflight(probes({ workspaces: oneWorkspace, ...thrower.overrides }));
        assert.equal(preflight.length, PREFLIGHT_CHECKS.length, `${thrower.why}: all four checks (and 191/08's fifth) still answered`);
        assert.equal(only(preflight).status, "fail", `${thrower.why}: reported, not thrown`);
      }

      // And the one that matters most: through the FACE, after the detached spawn.
      await withMeshDesktopFixture(async ({ installDir }) => {
        await seedInstalledApp(installDir);
        const launched = await invoke(
          "mesh:desktop-run",
          { installDir },
          {
            ...probes({
              workspaces: oneWorkspace,
              hookFileFn: async () => {
                throw new Error("probe exploded");
              },
            }),
            platform: "win32",
            spawnFn: () => ({ pid: 1, on() {}, unref() {} }),
          },
        );
        assert.equal(launched.ok, true, "the launch that succeeded is still reported as a success");
        assert.equal(launched.appPath, path.join(installDir, DESKTOP_APP_EXE));
        assert.equal(only(launched.preflight).status, "fail", "and the broken probe reports itself instead of enveloping the launch");
      });
    },
  },

  // DEFECT (126/06 review): a duplicated row named its workspace twice, and a row naming neither
  // a project root nor a work dir printed "an unnamed root" beside a remedy nobody could type.
  {
    name: "126/06 task00 a duplicated row is one workspace, and a row that names no root at all is reported as unreadable rather than given a remedy that cannot be run",
    async run() {
      const duplicated = only(await runPreflight(probes({
        workspaces: {
          ok: true,
          workspaces: [{ workspaceId: "a", projectRoot: "/ws/twice" }, { workspaceId: "b", projectRoot: "/ws/twice" }],
          skipped: [],
        },
        settingsFn: async () => NOT_REGISTERED,
      })));
      assert.equal(duplicated.status, "fail");
      assert.equal(
        duplicated.message.split("/ws/twice").length - 1,
        1,
        `one workspace is named once, not once per row (got: ${duplicated.message})`,
      );

      const rootless = only(await runPreflight(probes({
        workspaces: { ok: true, workspaces: [{ workspaceId: "ws-rootless" }], skipped: [] },
      })));
      assert.equal(rootless.status, "fail");
      assert.ok(rootless.message.includes("ws-rootless"), `the row is named by its id (got: ${rootless.message})`);
      assert.ok(!rootless.message.includes("an unnamed root"), "not as 'an unnamed root'");
      assert.ok(!rootless.message.includes("run `aof work update` in each"), "and it is not handed a remedy that could not be typed");
    },
  },

  // DEFECT (126/06 review): `resolveNodeWorkspaces` ran TWICE per preflight — 334 rows
  // enumerated twice, `mkdir` + `new DatabaseSync` + `migrateSchema` twice — on a verb whose
  // register row says it writes nothing on any path. The two checks could also see different
  // workspace sets, which nothing prevented.
  {
    name: "126/06 task00 the node's workspaces are resolved ONCE per preflight, and both checks read that one answer",
    async run() {
      let calls = 0;
      const preflight = await runPreflight(probes({
        workspacesFn: async () => {
          calls += 1;
          return { ok: true, workspaces: [{ projectRoot: `/ws/call-${calls}` }], skipped: [] };
        },
        settingsFn: async () => REGISTERED,
      }));

      assert.equal(calls, 1, "one enumeration, not one per check");
      const identity = preflight.find((item) => item.code === "workspace-identity-pinned");
      assert.ok(identity.message.includes("1 registered workspace(s)"), "the identity check read the one answer");
      assert.ok(only(preflight).message.includes("1 registered workspace(s)"), "and so did the heartbeat check — the same one");
    },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// milestone 175 / story 03 — the preflight checks the Mac:
//   tasks/00_the-mac-adds-its-prerequisite-checks.feature
//   tasks/01_the-daemons-claude-is-probed-in-their-environment.feature
//
// They live in the preflight's own suite rather than a file of their own: FF-11904's row for
// this directory gave the preflight ONE file at 126/06 and said the next one is a case on an
// existing suite.
//
// On darwin the preflight appends four checks after the four it has always reported
// (175/ADR-004 §4): the command-line tools and Rust (needed only to BUILD the app), no
// quarantine on the bundle, and the daemons' `claude` asked in the LaunchAgent's own
// environment. That last one is the WSL lesson: launchd hands the app the plist's PATH, not the
// terminal's, so a check run with the terminal's PATH passes while every supervised run dies.
//
// NOTHING HERE REACHES THE REAL MACHINE. The platform is handed in, every darwin probe is asked
// of a fake runner that records the env it was given, and the plist is read through a fake file
// seam — so these rows answer the same on a Mac host as on Windows.
// ─────────────────────────────────────────────────────────────────────────────

const HOME = "/Users/u";
const INSTALL_DIR = "/Users/u/.aof/bin";
const BUNDLE = path.join(INSTALL_DIR, "aof-mesh-desktop.app");
const PLIST = path.join(HOME, "Library", "LaunchAgents", "com.aof.mesh.desktop.plist");
const DARWIN_CHECKS = ["macos-command-line-tools", "rust-toolchain", "app-not-quarantined", "daemon-claude-authenticated"];
const SIGNED_IN = JSON.stringify({ loggedIn: true, authMethod: "claude.ai" });

const plistWith = (PATH) => renderLaunchAgent({ label: "com.aof.mesh.desktop", executable: path.join(BUNDLE, "Contents", "MacOS", "AOF Desktop"), path: PATH });

// A runner that answers by command line and records every call with the env it was handed.
// Unless a row overrides it, every darwin probe answers well: the tools resolve, the bundle
// carries no quarantine (xattr's exit 1), and `claude` is signed in.
function fakeRunner(answers = {}) {
  const calls = [];
  const defaults = {
    "xcode-select -p": { stdout: "/Library/Developer/CommandLineTools\n", stderr: "", code: 0 },
    "cargo --version": { stdout: "cargo 1.82.0\n", stderr: "", code: 0 },
    [`xattr -p com.apple.quarantine ${BUNDLE}`]: { stdout: "", stderr: `xattr: ${BUNDLE}: No such xattr: com.apple.quarantine`, code: 1 },
    "claude auth status": { stdout: SIGNED_IN, stderr: "", code: 0 },
  };
  return {
    calls,
    runner: async (file, args, options) => {
      const line = [file, ...args].join(" ");
      calls.push({ line, env: options?.env });
      const answer = line in answers ? answers[line] : defaults[line];
      const resolved = typeof answer === "function" ? await answer(options) : answer;
      if (resolved === undefined) throw new Error(`the fake runner has no answer for ${line}`);
      return resolved;
    },
  };
}

function fakeFiles(seeded = {}) {
  const disk = new Map(Object.entries(seeded));
  return { disk, seam: { read: async (file) => (disk.has(file) ? disk.get(file) : null) } };
}

// The four checks that are not this story's subject answer green, so a red here is a darwin one.
function darwinProbes({ platform = "darwin", runner = fakeRunner(), files = fakeFiles({ [PLIST]: plistWith("/Users/u/.local/bin:/usr/bin:/bin") }), claudeFn } = {}) {
  return {
    platform,
    runner: runner.runner,
    files: files.seam,
    home: HOME,
    user: "u",
    installDir: INSTALL_DIR,
    env: {},
    nodeId: "fixture-node",
    claudeFn: claudeFn ?? (async () => ({ stdout: SIGNED_IN, stderr: "", code: 0 })),
    buildInfoFn: () => ({ mode: "payload", buildId: "fixture.20261028T000000", installedAt: null }),
    workspacesFn: async () => ({ ok: true, workspaces: [], skipped: [] }),
    workspaceConfigFn: async () => ({ mesh: { workspaceId: "fixture-ws" } }),
    settingsFn: async () => ({}),
    hookFileFn: async () => true,
    bundleHookFn: () => ({ id: "claude-run-heartbeat", event: "PostToolUse" }),
  };
}

const find = (preflight, code) => preflight.find((entry) => entry.code === code);

export const meshDesktopPreflightMacosTests = [
  // ── task 00 · On macOS the preflight adds its prerequisite checks ──

  // Scenario: E1 · darwin reports eight checks in a fixed order
  {
    name: "175/03 task00 E1 · darwin reports eight checks in a fixed order, the last four passing",
    async run() {
      const preflight = await runPreflight(darwinProbes());
      assert.deepEqual(preflight.map((entry) => entry.code), [...PREFLIGHT_CHECKS, ...DARWIN_CHECKS], "the four, then the darwin four");
      assert.deepEqual([...PREFLIGHT_CHECKS_DARWIN], DARWIN_CHECKS, "the darwin list is its own frozen list");
      for (const code of DARWIN_CHECKS) assert.equal(find(preflight, code).status, "pass", `${code}: ${find(preflight, code).message}`);
    },
  },

  // Scenario: E2 · Windows reports the existing four and runs no darwin probe
  {
    name: "175/03 task00 E2 · Windows reports exactly the existing four and the runner is asked for no darwin probe",
    async run() {
      const runner = fakeRunner();
      const preflight = await runPreflight(darwinProbes({ platform: "win32", runner }));
      assert.deepEqual(preflight.map((entry) => entry.code), [...PREFLIGHT_CHECKS]);
      assert.deepEqual(runner.calls, [], "no xcode-select, cargo, xattr or daemon claude was asked");
    },
  },

  // Scenario Outline: a missing build tool fails with the step that installs it
  {
    name: "175/03 task00 E3/E4 · a missing build tool fails, says it is needed only to build the desktop app, and names its remedy",
    async run() {
      const rows = [
        { example: "E3", probe: "cargo --version", answer: { stdout: "", stderr: "", code: -1 }, code: "rust-toolchain", remedy: "rustup" },
        { example: "E4", probe: "xcode-select -p", answer: { stdout: "", stderr: "xcode-select: error: unable to get active developer directory", code: 2 }, code: "macos-command-line-tools", remedy: "xcode-select --install" },
        { example: "--", probe: "cargo --version", answer: { stdout: "", stderr: "error: rustup could not choose a version", code: 101 }, code: "rust-toolchain", remedy: "rustup" },
      ];
      for (const row of rows) {
        const preflight = await runPreflight(darwinProbes({ runner: fakeRunner({ [row.probe]: row.answer }) }));
        const entry = find(preflight, row.code);
        assert.equal(entry.status, "fail", `${row.example}: ${row.code} fails`);
        assert.match(entry.message, /needed only to build the desktop app/, `${row.example}: ${entry.message}`);
        assert.ok(entry.message.includes(row.remedy), `${row.example}: names ${row.remedy} — ${entry.message}`);
      }
    },
  },

  // Scenario: E5 · a quarantine attribute fails the check and names its removal
  {
    name: "175/03 task00 E5 · a quarantine attribute fails app-not-quarantined and names the xattr -dr that clears it",
    async run() {
      const runner = fakeRunner({ [`xattr -p com.apple.quarantine ${BUNDLE}`]: { stdout: "0083;6720d2a1;Safari;\n", stderr: "", code: 0 } });
      const entry = find(await runPreflight(darwinProbes({ runner })), "app-not-quarantined");
      assert.equal(entry.status, "fail");
      assert.ok(entry.message.includes(`xattr -dr com.apple.quarantine ${BUNDLE}`), entry.message);
    },
  },

  // Scenario: E6 · no quarantine attribute passes
  {
    name: "175/03 task00 E6 · xattr's exit 1 for an absent attribute passes app-not-quarantined — and a missing bundle never does",
    async run() {
      const entry = find(await runPreflight(darwinProbes()), "app-not-quarantined");
      assert.equal(entry.status, "pass", entry.message);

      // The same exit 1 for a bundle that is not there is no answer at all, so it is not a pass.
      const missing = fakeRunner({ [`xattr -p com.apple.quarantine ${BUNDLE}`]: { stdout: "", stderr: `xattr: No such file: ${BUNDLE}`, code: 1 } });
      const absent = find(await runPreflight(darwinProbes({ runner: missing })), "app-not-quarantined");
      assert.equal(absent.status, "fail", absent.message);
      assert.ok(absent.message.includes(BUNDLE), "naming where it looked");
    },
  },

  // Scenario: a probe that throws is reported by its code and does not end the preflight
  {
    name: "175/03 task00 a probe that throws is reported by its code and the preflight carries on to the daemon check",
    async run() {
      const runner = fakeRunner({ [`xattr -p com.apple.quarantine ${BUNDLE}`]: () => { throw new Error("spawn EACCES"); } });
      const preflight = await runPreflight(darwinProbes({ runner }));
      assert.equal(find(preflight, "app-not-quarantined").status, "fail");
      const codes = preflight.map((entry) => entry.code);
      assert.ok(codes.indexOf("daemon-claude-authenticated") > codes.indexOf("app-not-quarantined"), "daemon-claude-authenticated is still reported after it");
      assert.equal(find(preflight, "daemon-claude-authenticated").status, "pass");
    },
  },

  // Scenario: the render shows each check's status word
  {
    name: "175/03 task00 the render shows ok, -- and FAIL for pass, skip and fail",
    run() {
      const lines = renderPreflight([
        { code: "a", status: "pass", message: "fine." },
        { code: "b", status: "skip", message: "does not apply." },
        { code: "c", status: "fail", message: "broken." },
      ]);
      assert.deepEqual(lines.map((line) => line.trim().split(/\s+/)[0]), ["ok", "--", "FAIL"]);
    },
  },

  // ── task 01 · The daemons' claude is probed in the daemons' own environment ──

  // Scenario: E7 · a LaunchAgent PATH with no claude fails, though the terminal's claude is signed in
  {
    name: "175/03 task01 E7 · a LaunchAgent PATH with no claude fails daemon-claude-authenticated while claude-authenticated passes",
    async run() {
      const runner = fakeRunner({
        "claude auth status": (options) =>
          options?.env?.PATH === "/usr/bin:/bin" ? { stdout: "", stderr: "", code: -1 } : { stdout: SIGNED_IN, stderr: "", code: 0 },
      });
      const preflight = await runPreflight(darwinProbes({
        runner,
        files: fakeFiles({ [PLIST]: plistWith("/usr/bin:/bin") }),
        // The terminal's claude goes through the same runner, with no env of its own.
        claudeFn: runner.runner,
      }));
      assert.equal(find(preflight, "claude-authenticated").status, "pass", "the terminal's claude is signed in");
      const daemon = find(preflight, "daemon-claude-authenticated");
      assert.equal(daemon.status, "fail");
      assert.match(daemon.message, /`claude` is not on the LaunchAgent's PATH/, daemon.message);
    },
  },

  // Scenario: E8 · a LaunchAgent PATH that holds a signed-in claude passes
  {
    name: "175/03 task01 E8 · a LaunchAgent PATH holding a signed-in claude passes, and the probe's env is exactly launchd's PATH, HOME, USER and LOGNAME",
    async run() {
      const PATH = "/Users/u/.local/bin:/usr/bin:/bin";
      const runner = fakeRunner();
      const preflight = await runPreflight(darwinProbes({ runner, files: fakeFiles({ [PLIST]: plistWith(PATH) }) }));
      const daemon = find(preflight, "daemon-claude-authenticated");
      assert.equal(daemon.status, "pass", daemon.message);
      assert.ok(daemon.message.includes("claude.ai"), daemon.message);
      const probe = runner.calls.find((call) => call.line === "claude auth status");
      assert.deepEqual(probe.env, { PATH, HOME, USER: "u", LOGNAME: "u" }, "launchd's per-user env, nothing of the terminal's; USER finds the keychain sign-in (175/F-09)");
    },
  },

  // Scenario: E9 · no LaunchAgent means there is nothing to probe
  {
    name: "175/03 task01 E9 · no LaunchAgent is a skip naming install --autostart, and no claude is asked with a LaunchAgent env",
    async run() {
      const runner = fakeRunner();
      const preflight = await runPreflight(darwinProbes({ runner, files: fakeFiles() }));
      const daemon = find(preflight, "daemon-claude-authenticated");
      assert.equal(daemon.status, "skip");
      assert.ok(daemon.message.includes("aof mesh desktop install --autostart"), daemon.message);
      assert.equal(runner.calls.filter((call) => call.line === "claude auth status" && call.env != null).length, 0);
      assert.ok(renderPreflight([daemon])[0].trim().startsWith("--"), "rendered --, never ok");
    },
  },

  // Scenario Outline: what the daemons' claude answers decides the check
  {
    name: "175/03 task01 what the daemons' claude answers decides the check — loggedIn is read, never the exit code alone",
    async run() {
      const rows = [
        { stdout: '{"loggedIn": false}', exit: 0, status: "fail" },
        { stdout: "not json", exit: 0, status: "fail" },
        { stdout: '{"loggedIn": true, "authMethod": "claude.ai"}', exit: 1, status: "fail" },
      ];
      for (const row of rows) {
        const runner = fakeRunner({ "claude auth status": { stdout: row.stdout, stderr: "", code: row.exit } });
        const daemon = find(await runPreflight(darwinProbes({ runner })), "daemon-claude-authenticated");
        assert.equal(daemon.status, row.status, `${row.stdout} / exit ${row.exit}: ${daemon.message}`);
      }
    },
  },

  // Scenario: the check writes nothing
  {
    name: "175/03 task01 the daemon check writes nothing — the plist is byte-identical and the seam it is handed has no writer",
    async run() {
      const xml = plistWith("/Users/u/.local/bin:/usr/bin:/bin");
      const files = fakeFiles({ [PLIST]: xml });
      await runPreflight(darwinProbes({ files }));
      assert.equal(files.disk.get(PLIST), xml, "the plist is byte-identical afterwards");
      assert.deepEqual([...files.disk.keys()], [PLIST], "and nothing else appeared");
    },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 209/04 — board-access: the installed aof's own `work board access`, started in each board
// workspace under the daemons' environment. Nothing here reaches a board or the real machine.
// ─────────────────────────────────────────────────────────────────────────────

const probeLine = (platform = "darwin") => `${path.join(INSTALL_DIR, platform === "win32" ? "aof.exe" : "aof")} work board access --json`;
const PROBE = probeLine();
const BOARD_ROSTER = [
  { workspaceId: "orchard", projectRoot: "/p/orchard" },
  { workspaceId: "harbour", projectRoot: "/p/harbour" },
];
const BOARD_CONFIGS = {
  "/p/orchard": { mesh: { workspaceId: "orchard" }, work: { store: { manifest: ".aof/boards/team.yaml" } } },
  "/p/harbour": { mesh: { workspaceId: "harbour" } },
};
const probeAnswer = (value, code = value.ok ? 0 : 1) => ({ stdout: JSON.stringify(value), stderr: "", code });

function boardProbes({ answer, platform = "darwin", roster = BOARD_ROSTER, configs = BOARD_CONFIGS, files } = {}) {
  const runner = fakeRunner({ [probeLine(platform)]: answer ?? probeAnswer({ ok: true, stage: "board", manifest: ".aof/boards/team.yaml" }) });
  return {
    runner,
    options: {
      ...darwinProbes({ platform, runner, ...(files ? { files } : {}) }),
      workspacesFn: async () => ({ ok: true, workspaces: roster, skipped: [] }),
      workspaceConfigFn: async (root) => configs[root] ?? {},
    },
  };
}

meshDesktopPreflightMacosTests.push(
  {
    name: "209/04 E1 · A signed-in terminal does not hide a daemon that cannot sign in",
    async run() {
      const { runner, options } = boardProbes({ answer: probeAnswer({
        ok: false, stage: "sign-in", manifest: ".aof/boards/team.yaml", code: "azure-board-auth", status: 401,
        message: "Azure DevOps sign-in is unavailable. Run az login as the account executing AOF.",
      }) });
      const entry = find(await runPreflight(options), "board-access");
      assert.equal(entry.status, "fail");
      assert.match(entry.message, /orchard/);
      assert.match(entry.message, /sign-in failed in the LaunchAgent's environment \(PATH \/Users\/u\/\.local\/bin:\/usr\/bin:\/bin\)/);
      const probe = runner.calls.find((call) => call.line === PROBE);
      assert.deepEqual(probe.env, { PATH: "/Users/u/.local/bin:/usr/bin:/bin", HOME: HOME, USER: "u", LOGNAME: "u" }, "probed with the daemon's environment, not the terminal's");
    },
  },
  {
    name: "209/04 E2 · A refused board read is reported as board access, not sign-in",
    async run() {
      const { options } = boardProbes({ answer: probeAnswer({
        ok: false, stage: "board", manifest: ".aof/boards/team.yaml", code: "azure-board-http", status: 403, message: "Azure DevOps GET returned HTTP 403.",
      }) });
      const entry = find(await runPreflight(options), "board-access");
      assert.equal(entry.status, "fail");
      assert.match(entry.message, /the board refused the read/);
      assert.match(entry.message, /HTTP 403/);
      assert.doesNotMatch(entry.message, /sign-in|az login/);
    },
  },
  {
    name: "209/04 E3 · A daemon that can sign in and read the board passes",
    async run() {
      const entry = find(await runPreflight(boardProbes().options), "board-access");
      assert.equal(entry.status, "pass");
      assert.match(entry.message, /orchard \(\.aof\/boards\/team\.yaml\)/);
      assert.match(entry.message, /LaunchAgent's environment/);
    },
  },
  {
    name: "209/04 E4 · A file-only node skips the check without probing",
    async run() {
      const { runner, options } = boardProbes({ roster: [BOARD_ROSTER[1]] });
      const entry = find(await runPreflight(options), "board-access");
      assert.equal(entry.status, "skip");
      assert.equal(renderPreflight([entry])[0].startsWith("  --  board-access"), true);
      assert.equal(runner.calls.some((call) => call.line === PROBE), false, "no board probe was started");
    },
  },
  {
    name: "209/04 E5 · Only the board workspace is probed",
    async run() {
      const cwds = [];
      const { runner, options } = boardProbes({ answer: (spawnOptions) => { cwds.push(spawnOptions.cwd); return probeAnswer({ ok: true, stage: "board", manifest: ".aof/boards/team.yaml" }); } });
      const entry = find(await runPreflight(options), "board-access");
      assert.deepEqual(cwds, ["/p/orchard"], "one probe, run in the board workspace's own folder");
      assert.equal(runner.calls.filter((call) => call.line === PROBE).length, 1);
      assert.doesNotMatch(entry.message, /harbour/);
    },
  },
  {
    name: "209/04 · A probe that does not finish is ended at its bound and reported, never awaited forever",
    async run() {
      let handed;
      const { options } = boardProbes({ answer: (spawnOptions) => { handed = spawnOptions.timeout; return { stdout: "", stderr: "", code: null, signal: "SIGTERM" }; } });
      const entry = find(await runPreflight(options), "board-access");
      assert.equal(handed, 60_000);
      assert.equal(entry.status, "fail");
      assert.match(entry.message, /did not finish within 60s/);
    },
  },
  {
    name: "209/04 · No credential appears in the check's output",
    async run() {
      const token = "eyJ0eXAiOiJKV1QifQ.eyJzdWIiOiJ1In0.c2lnbmF0dXJl";
      const { options } = boardProbes({ answer: probeAnswer({
        ok: false, stage: "sign-in", manifest: ".aof/boards/team.yaml", code: "azure-board-auth", message: `request carried Authorization: Bearer ${token}`,
      }) });
      const preflight = await runPreflight(options);
      const text = renderPreflight(preflight).join("\n");
      assert.doesNotMatch(text, new RegExp(token.slice(0, 20)));
      assert.doesNotMatch(text, /Bearer eyJ/);
    },
  },
  ...[
    ["darwin", true, "with the LaunchAgent's PATH, HOME, USER and LOGNAME"],
    ["darwin", false, "not at all, and board-access shows --"],
    ["win32", null, "with the environment mesh desktop run was started in"],
    ["linux", null, "with the environment mesh desktop run was started in"],
  ].map(([platform, registered, environment]) => ({
    name: `209/04 [outline] on ${platform}${registered == null ? "" : registered ? " with a LaunchAgent" : " without a LaunchAgent"} the probe runs ${environment}`,
    async run() {
      const { runner, options } = boardProbes({ platform, ...(registered === false ? { files: fakeFiles() } : {}) });
      const entry = find(await runPreflight(options), "board-access");
      const probe = runner.calls.find((call) => call.line === probeLine(platform));
      if (registered === false) {
        assert.equal(entry.status, "skip");
        assert.equal(probe, undefined);
      } else if (registered === true) {
        assert.deepEqual(Object.keys(probe.env).sort(), ["HOME", "LOGNAME", "PATH", "USER"]);
      } else {
        assert.equal(probe.env, undefined, "the current environment is inherited");
        assert.match(entry.message, /the environment `mesh desktop run` was started from/);
      }
    },
  })),
);

// 219/04 — on a worker, a board only control nodes may reach is named and not probed: its probe
// would report a sign-in failure that is expected. Orchard's definition is real on disk, because
// the check reads its `access` through the same validating read the store uses.
async function controlOnlyOrchard(run) {
  const { mkdtemp, mkdir, realpath, rm, writeFile } = await import("node:fs/promises");
  const os = await import("node:os");
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-219-04-preflight-")));
  try {
    await mkdir(path.join(root, ".aof", "boards"), { recursive: true });
    await writeFile(path.join(root, ".aof", "boards", "team.yaml"), JSON.stringify({
      version: 1, board: { project: "orchard" }, adapter: "./team.mjs", access: "control",
      mappings: { types: { story: "Card" }, states: { story: { "not-started": "Todo" } }, fields: { ref: "ref", title: "title", correlation: "key", membership: "lane" }, relations: { parent: "parent", depends: "after" }, order: "rank" },
      operations: { readItems: "readItems", readChanges: "readChanges", applyChanges: "applyChanges" },
    }));
    const roster = [{ workspaceId: "orchard", projectRoot: root }];
    const configs = { [root]: { mesh: { workspaceId: "orchard" }, work: { store: { manifest: ".aof/boards/team.yaml" } } } };
    return await run({ root, roster, configs });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const asNode = (options, nodeId) => ({ ...options, nodeId, meshConfigFn: async () => ({ mesh: { relay: { controlNode: "control-a" } } }) });

meshDesktopPreflightMacosTests.push(
  {
    name: "219/04 task02 E8 · a worker's preflight names the control-only board and does not probe it",
    async run() {
      await controlOnlyOrchard(async ({ roster, configs }) => {
        const { runner, options } = boardProbes({ roster, configs });
        const entry = find(await runPreflight(asNode(options, "aof-wsl")), "board-access");
        assert.equal(entry.status, "skip", "the row does not fail");
        assert.match(entry.message, /orchard/);
        assert.equal(entry.message, "orchard keeps its tracking on a board only control nodes may reach, so this worker does not probe it.");
        assert.equal(runner.calls.some((call) => call.line === PROBE), false, "no board-access probe was started");
      });
    },
  },
  {
    name: "219/04 task02 E9 · the control node probes the control-only board in the daemon's environment, as in 209/04",
    async run() {
      await controlOnlyOrchard(async ({ root, roster, configs }) => {
        const cwds = [];
        const { options } = boardProbes({ roster, configs, answer: (spawnOptions) => { cwds.push(spawnOptions); return probeAnswer({ ok: true, stage: "board", manifest: ".aof/boards/team.yaml" }); } });
        const entry = find(await runPreflight(asNode(options, "control-a")), "board-access");
        assert.equal(entry.status, "pass");
        assert.deepEqual(cwds.map((spawned) => spawned.cwd), [root]);
        assert.deepEqual(Object.keys(cwds[0].env).sort(), ["HOME", "LOGNAME", "PATH", "USER"], "the daemon's environment");
        assert.doesNotMatch(entry.message, /does not probe/);
      });
    },
  },
);
