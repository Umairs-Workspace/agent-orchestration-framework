import { bundleFixtureRoot, installedBundlePath, readBundleProse } from "../support/cli-spawn.mjs";
import { defaultApplication as _aofApplication } from "aof/default-application";
// Milestone 53 / story 04 — executable evidence for the autonomous prompt hand-off.
// The human soak in task 01 is deliberately absent: it is @uat and belongs to verify.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadBundle, readDescriptor, renderBundleOutputs } from "../../packages/core/src/work/bundle.mjs";
import {
  generateBundleManifest,
  manifestPath,
  readShippedManifest,
  serializeBundleManifest,
} from "../../packages/core/src/work/bundle-manifest.mjs";
import { hashContent } from "../../packages/core/src/lock.mjs";
import { executeApplyActions, planApplyActions } from "../../packages/core/src/render-plan.mjs";
import { markedRegion } from "../support/source-slice.mjs";
import { codexSection } from "../arch/command/acd-continue-builds-only.test.mjs";
import { assignmentDirectiveCommand } from "@aof/mesh/assignment-directive";
import { LOOP_BOUND_VALUE_RESOLVERS } from "@aof/contracts/loop-bounds";
const readRuns = _aofApplication.execution.runs.readRuns;

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const cliPath = fileURLToPath(new URL("../../packages/core/bin/aof.mjs", import.meta.url));
const promptPath = path.join(repoRoot, "packages", "acd", "assets", "commands", "autonomous.md");
const renderedPath = ".claude/commands/aof/autonomous.md";
const mappedSkillPath = ".agents/skills/aof-autonomous/SKILL.md";
const autonomousPreStoryHashes = new Map([
  [renderedPath, "sha256:7e54cc8968803780629bb321877a872b6aa40f498e0b4df16547989940c8316b"],
  [mappedSkillPath, "sha256:63ed9dc4565106057cd3ae490461628ca5b910f3263c0f4a4cfa9a4b8e51e0fd"],
]);
// The 94-entry residue's content address. RE-CAPTURED 2026-08-20 at milestone 53's
// gate: closing VERIFICATION F-18 stamped the nine `.aof/controls/*.md` records with the
// `# aof-generated:` line ADR-005 requires of a rendered asset, which moves nine hashes
// INSIDE this residue. The claim this constant protects is unchanged and still true —
// 53/04's own diff moved exactly the two named autonomous addresses and no third — but
// the constant is a snapshot of the rest of the tree, so any later legitimate change to
// any other member necessarily invalidates it. Re-capture it with the diff that moves
// the tree, and say which change moved it, or the next reader debugs the wrong story.
// Previous value (pre-F-18): sha256:b3b614299963a0d8d8916adb3762bb34cbd4d67a2bcbb404c8b835e58ac3f6af
const preStoryManifestResidueHash = "sha256:5e90cb38b3e02e763808b7268493d9c834c65cff0f9dad5ef46a0d168ae35d52";
// The sibling phase commands 53/04 must not have disturbed. Held as IDS, not as frozen
// addresses — see the loop that reads them for why the addresses had to go.
const phaseIds = ["build", "refine", "verify"];
const commandIdsBeforeStory = [
  // `add-diagram` ADDED AT 151, in the descriptor's own order (after `add-chore`): the
  // `/aof:add-diagram` wrapper over `aof diagram plan|export <ref> <ADR-NNN>`, refine's diagram step
  // run after the fact.
  "add-chore", "add-diagram", "add-milestone", "add-spike", "add-story", "add-task", "add-uat",
  // `explain` ADDED AT 150, WITH the diff that lands it, in the descriptor's own order (after
  // `delegate`): the read-only `/aof:explain` command, composed of the existing read verbs.
  // `code-review` REMOVED AT 149, with the diff that deletes it: its review half is `aof:review`,
  // and its shipping half went with `--ship` and `work.codeReview.autoComplete`.
  // `diagram-review` ADDED AT PR #13, WITH the diff that lands it, in the descriptor's own order (after
  // `delegate`): the `/aof:diagram-review` session the board's Excalidraw editor starts for one request.
  // `assess` ADDED AT 229/01, in the descriptor's own order (before `assimilate-code`): `/aof:assess`,
  // the judgement half over `aof work assess` and the plan's drawing, which replaces `loop-diagram`.
  "assess", "assimilate-code", "autonomous", "build", "delegate", "diagram-review", "explain", "feedback",
  // `loop-diagram` ADDED AT 145 and REMOVED AT 229/01: `/aof:assess` draws an item's plan, its build
  // waves inside it (229/ADR-002 §5).
  // `manual` ADDED AT 179/00 (after `insert-uat`, the descriptor's own order): 149's guide moved
  // out of `build` into the `/aof:manual` command of its own (179/ADR-001).
  // `map-tests` ADDED AT 190/04 (after `manual`, the descriptor's own order): `/aof:map-tests`
  // declares a project's `work.test` layout and proves it by replay (190/ADR-008 §3).
  "init", "insert-chore", "insert-milestone", "insert-story", "insert-uat", "manual", "map-tests", "migrate",
  // `pay-debt` ADDED AT 119/03, and late: the command shipped with the tech-debt ledger work and
  // this list — the control that says the pre-existing member set is COMPLETE and undisturbed —
  // was not updated with it, so the leg has been red on this branch since. It surfaced here
  // because 119/03 is the run that had to get the whole tree green, not because 119 touched it.
  // `promote` ADDED AT 127/02, WITH the diff that lands it — the one verb that mints a number
  // (127/ADR-003 §1) ships `packages/acd/assets/commands/promote.md` as a `/aof:promote` wrapper, so the
  // pre-existing member set this leg calls COMPLETE grew by one. Recorded here the same way
  // `pay-debt` had to be, and for the same reason the residue pins above were retired: a literal
  // census only tells the truth if the diff that moves the tree moves it too.
  // `archive` ADDED AT 127/03, in the descriptor's own order (after `promote`), at the milestone door:
  // `packages/acd/assets/commands/archive.md` is the `/aof:archive` wrapper over the one move verb (127/ADR-004),
  // and it landed outside the story's declared write set — the same species as `promote`, repaired
  // at `aof:verify 127`.
  // `repair` ADDED AT 147 (after `refine`, the descriptor's own order): the `/aof:repair` session a
  // loop hands a lane halt to. `review` ADDED AT 149 (after `retrospective`): `/aof:review` reviews
  // the operator's own build. `questions` ADDED AT 163 (after `archive`, the descriptor's own
  // order): the `/aof:questions` wrapper over `aof work questions`, the read side of `work:answer`.
  // `prototype` ADDED AT 168/01 (after `promote`, the descriptor's own order): the `/aof:prototype`
  // wrapper over `aof work prototype`, built inline in the operator's session.
  "observe", "pay-debt", "promote", "prototype", "archive", "questions", "recent", "refine", "repair", "retrospective", "review", "shatter", "validate", "verify",
  // `hyperplan` ADDED AT 169/01, after core's members: it is the Hyperagent integration's command,
  // and the descriptor appends each integration's fragment after core's own (169/ADR-004).
  "hyperplan",
  // `teach` ADDED AT 179/02, after the integrations': it is @aof/learning's command, and the
  // descriptor appends each practice's fragment after the integrations' (179/ADR-004 §4).
  "teach",
  // `design-system` ADDED AT 198/01, after `teach`: it is @aof/design-system's command, a
  // practice's fragment like `teach`'s, appended in the same practice order (179/ADR-004 §4).
  "design-system",
];
const delegatedCommandRows = [
  ["c01", "/aof:autonomous 03", "aof work loop 03 --level L2 --autonomous"],
  ["c02", "/aof:autonomous 03-05", "aof work loop 03-05 --level L2 --autonomous"],
  ["c03", "/aof:autonomous 03 --max-attempts 5", "aof work loop 03 --level L2 --cap 5 --autonomous"],
  ["c04", "/aof:autonomous 03 --solo", "aof work loop 03 --level L2 --autonomous"],
  // c05 and c06 carried `--ship`, removed at 149; c06 keeps its two surviving flags together.
  ["c06", "/aof:autonomous 03 --solo --max-attempts 5", "aof work loop 03 --level L2 --cap 5 --autonomous"],
];
const CHILD_ROWS = ["b01", "b02", "b03", "b04"];
const REPORT_ROWS = ["h01", "h02", "h03"];

function bundleFacts() {
  const bundle = loadBundle();
  const member = bundle.resources.find((entry) => entry.id === "autonomous");
  const rendered = renderBundleOutputs(bundle, { runtimes: ["claude"] })
    .find((entry) => entry.resource.id === "autonomous");
  assert.ok(member && rendered, "the loaded and rendered autonomous members exist");
  return { bundle, member, rendered };
}

function flattened(value) {
  return String(value).replace(/<!--[^]*?-->/g, " ").replace(/\s+/g, " ").trim();
}

function spawnCli(cwd, globalHome, ...argv) {
  const result = spawnSync(process.execPath, [cliPath, ...argv, "--json"], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, AOF_GLOBAL_HOME: globalHome, NODE_NO_WARNINGS: "1" },
  });
  assert.equal(result.status, 0, `${argv.join(" ")} exits zero: ${result.error?.stack ?? result.stderr ?? "no child diagnostics"}`);
  return JSON.parse(result.stdout);
}

async function directiveFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-autonomous-prompt-"));
  const globalHome = path.join(root, "global-home");
  const milestone = path.join(root, "wiki", "work", "03_milestone_fixture");
  const story = path.join(milestone, "stories", "01_story_fixture");
  await mkdir(path.join(root, ".aof"), { recursive: true });
  await mkdir(path.join(story, "tasks"), { recursive: true });
  await writeFile(
    path.join(root, ".aof", "aof.config.json"),
    `${JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" }, runtimes: ["claude"] }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    path.join(milestone, "SPEC.md"),
    "---\ntype: milestone\nnumber: 03\nslug: fixture\nstatus: not-started\n---\n# 03\n",
    "utf8",
  );
  await writeFile(
    path.join(story, "STORY.md"),
    "---\ntype: story\nnumber: 01\nslug: fixture\nparent: 03\nstatus: not-started\n---\n# 03/01\n",
    "utf8",
  );
  return { root, globalHome };
}

function delegatedCommand(invocation, template) {
  const args = invocation.split(/\s+/u).slice(1);
  const range = args[0];
  const capAt = args.indexOf("--max-attempts");
  const command = template.replace("<range>", range);
  return capAt < 0 ? command : command.replace("--autonomous", `--cap ${args[capAt + 1]} --autonomous`);
}

async function snapshotTree(root) {
  const files = [];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(absolute);
      else files.push([path.relative(root, absolute).replaceAll("\\", "/"), (await readFile(absolute)).toString("base64")]);
    }
  }
  await walk(root);
  return files.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

async function executable(file, content) {
  await writeFile(file, content, "utf8");
  if (process.platform !== "win32") await chmod(file, 0o755);
}

async function launcherFixture(kind) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-autonomous-launch-"));
  const projectRoot = path.join(root, "project");
  const workDir = path.join(projectRoot, "wiki", "work");
  const shimDir = path.join(root, "bin");
  const globalHome = path.join(root, "global-home");
  const providerLog = path.join(root, "provider.log");
  const claudeHome = path.join(root, "claude-home");
  await mkdir(path.join(projectRoot, ".aof"), { recursive: true });
  await mkdir(shimDir, { recursive: true });
  await writeFile(path.join(projectRoot, ".aof", "aof.config.json"), `${JSON.stringify({
    name: "fixture",
    work: {
      dir: "./wiki/work",
      agents: { mode: "solo" },
      // 131/03 (ADR-001): a session that prints NEEDS_INPUT now WAITS for an answer, bounded by
      // `scheduleToCloseMs` counted from the ask, where it used to halt at once. The story fixture's
      // provider asks and nobody answers, so an unbounded wait here is this suite's 60s hang guard
      // firing on the behaviour, not a hang. A 1 ms bound parks it at the wait's first check.
      loop: { maxAttempts: 1, ...(kind === "story" ? { scheduleToCloseMs: 1 } : {}) },
    },
    memory: { backend: "none" },
    runtimes: ["claude", "codex"],
  }, null, 2)}\n`);

  let storyDir = null;
  let milestoneFile = null;
  if (kind === "uat") {
    const uatDir = path.join(workDir, "04_uat_fixture");
    await mkdir(uatDir, { recursive: true });
    await writeFile(path.join(uatDir, "SESSION.md"), "---\ntype: uat\nnumber: 4\nslug: fixture\ntitle: Fixture\nstatus: not-started\ndepends: []\ncreated: 2026-08-17\nupdated: 2026-08-17\nschema: 1\naofVersion: 0.1.0\n---\n# Fixture\n");
  } else {
    const milestoneDir = path.join(workDir, "03_milestone_fixture");
    storyDir = path.join(milestoneDir, "stories", "01_story_fixture");
    milestoneFile = path.join(milestoneDir, "SPEC.md");
    await mkdir(path.join(storyDir, "tasks"), { recursive: true });
    await writeFile(milestoneFile, `---\ntype: milestone\nnumber: 3\nslug: fixture\ntitle: Fixture\nstatus: in-progress\ndepends: []\ncreated: 2026-08-17\nupdated: 2026-08-17\nschema: 1\naofVersion: 0.1.0\n---\n# Fixture\n`);
    await writeFile(path.join(storyDir, "STORY.md"), `---\ntype: story\nnumber: 1\nslug: fixture\ntitle: Fixture\nparent: 3\nstatus: ${kind === "milestone-verify" ? "done" : kind === "deferred-signoff" ? "in-review" : "in-progress"}\ndepends: []\ncreated: 2026-08-17\nupdated: 2026-08-17\nschema: 1\naofVersion: 0.1.0\n---\n# Fixture\n`);
    const tag = kind === "deferred-signoff" ? "@uat" : "@executable";
    await writeFile(path.join(storyDir, "tasks", "00_fixture.feature"), tag + "\nFeature: Fixture\n  Scenario: fixture\n    Given a fixture\n    When it runs\n    Then it passes\n");
  }

  const providerModule = path.join(shimDir, "provider.mjs");
  await writeFile(providerModule, `import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.setRawMode?.(true);
process.stdin.resume();
process.stdout.write("provider-ready\\r\\n");
// A PASTE-AWARE receiver, which is what this stands in for. aof wraps the directive in
// bracketed paste (70/06) because that is the only way a multi-line brief crosses ConPTY
// as ONE input; \`claude\` opts into the mode itself at startup and consumes the markers as
// protocol (measured: the live transcript holds the directive with no ESC byte in it).
// This shim must model the same contract, or it asserts on bytes no real TUI ever sees.
const ESC = String.fromCharCode(27);
// …and, like \`claude\`, it ANNOUNCES the mode and then DRAWS its input box: \`❯\` at column 0 between
// two full-width rules, the cursor on the \`❯\` row. A real launch reads that box off the screen
// (138/ADR-002 §1) and, with no screen model, falls back to paste-ON-then-drawn (cf10030). A shim
// that draws a bare \`> \` satisfies only the fallback, so the screen gate waits out its 60 s cap and
// nothing is typed (m138/F-18).
const RULE = "─".repeat(80);
process.stdout.write(ESC + "[?2004h" + ESC + "[2J" + ESC + "[1;1H" + RULE + ESC + "[2;1H❯ " + ESC + "[3;1H" + RULE + ESC + "[2;3H");
const stripPaste = (s) => s.split(ESC + "[200~").join("").split(ESC + "[201~").join("");
process.stdin.on("data", (chunk) => {
  input += chunk;
  if (!/[\\r\\n]/u.test(input)) return;
  const command = stripPaste(input).replace(/[\\r\\n].*$/su, "").trim();
  appendFileSync(process.env.AOF_TEST_PROVIDER_LOG, command + "\\n");
  if (process.env.AOF_TEST_STATUS_FILE && command === process.env.AOF_TEST_STATUS_TRIGGER) {
    const file = process.env.AOF_TEST_STATUS_FILE;
    writeFileSync(file, readFileSync(file, "utf8").replace(/^status: .*$/mu, "status: done"));
  }
  if (process.env.AOF_TEST_DEFERRED_SIGNOFF === "1") {
    const prompt = process.argv[process.argv.indexOf("--append-system-prompt") + 1] ?? "";
    const outcome = prompt.includes("When sign-off alone remains, the verify directive is complete") ? "AOF_DIRECTIVE_COMPLETE" : "NEEDS_INPUT";
    process.stdout.write(outcome + "\\r\\n", () => process.exit(0));
    return;
  }
  if (process.env.AOF_TEST_NEEDS_INPUT === "1") {
    process.stdout.write("NEEDS_INPUT\\r\\n", () => process.exit(0));
    return;
  }
  process.exit(0);
});
`);
  if (process.platform === "win32") {
    await writeFile(path.join(shimDir, "aof.cmd"), `@echo off\r\n"${process.execPath}" "${cliPath}" %*\r\n`);
    await writeFile(path.join(shimDir, "claude.cmd"), `@echo off\r\n"${process.execPath}" "${providerModule}"\r\n`);
  } else {
    await executable(path.join(shimDir, "aof"), `#!/bin/sh\nexec "${process.execPath}" "${cliPath}" "$@"\n`);
    await executable(path.join(shimDir, "claude"), `#!/bin/sh\nexec "${process.execPath}" "${providerModule}"\n`);
  }
  const env = {
    ...process.env,
    AOF_GLOBAL_HOME: globalHome,
    AOF_TEST_PROVIDER_LOG: providerLog,
    ...(kind === "deferred-signoff" ? { AOF_TEST_DEFERRED_SIGNOFF: "1" } : {}),
    CLAUDE_CONFIG_DIR: claudeHome,
    NODE_NO_WARNINGS: "1",
    PATH: `${shimDir}${path.delimiter}${process.env.PATH ?? ""}`,
    ...(kind === "story" ? { AOF_TEST_NEEDS_INPUT: "1" } : {}),
    ...(kind === "milestone-verify" ? {
      AOF_TEST_STATUS_FILE: milestoneFile,
      AOF_TEST_STATUS_TRIGGER: "/aof:verify 03 --autonomous",
    } : {}),
  };
  return {
    root,
    projectRoot,
    storyDir,
    providerLog,
    env,
    cleanup: () => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }),
  };
}

function runSourceLocalAof(fixture, ...args) {
  const result = spawnSync("aof", args, {
    cwd: fixture.projectRoot,
    encoding: "utf8",
    env: fixture.env,
    shell: process.platform === "win32",
    // The autonomous fixture walks through verify and plan re-entry. Allow the real
    // CLI and provider processes to finish even on a slow runner, with a finite hang guard.
    timeout: 240_000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `source-local aof ${args.join(" ")} exits zero: ${result.error?.stack ?? result.stderr}`);
  return result;
}

async function providerCalls(file) {
  try {
    return (await readFile(file, "utf8")).split(/\r?\n/u).filter(Boolean);
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

export const autonomousShellOutPromptTests = [
  {
    name: "autonomous-shell-out/body: one shell command owns the drive and all five loop responsibilities are explicitly refused here",
    run: () => {
      const { member } = bundleFacts();
      const text = flattened(`${member.description} ${member.body}`);
      assert.match(text, /Run `aof work loop <range> --level L2 --autonomous`/);
      assert.doesNotMatch(text, /aof work loop <range> --level L2 --json/);
      assert.match(text, /The `--json` form is a read-only probe and never launches work; do not add it to this command\./);
      assert.match(text, /Do not re-implement the loop, the phase mapping, the gate, the retry or the stop conditions; they are the shell's\./);
      // 229/05 (ADR-006): the resume form is `aof work resume <range>`, a verb of its own beside the one `aof work loop` drive.
      assert.equal((text.match(/aof work loop/g) ?? []).length, 1, "the family appears only as the drive form");
      assert.equal((text.match(/aof work resume <range>/g) ?? []).length, 1, "the resume form is the work-resume verb");
      assert.doesNotMatch(text, /aof work (?:next|run-start|run-complete|run-retry|validate|refine|build|verify)\b/);
      assert.doesNotMatch(text, /\/aof:(?:refine|build|verify|loop|drive-)/);
      const commandFamilies = [...text.matchAll(/`(aof(?: work)?[^`]+|aof:[^`]+)`/g)]
        .map((match) => match[1])
        .filter((value) => value.startsWith("aof work") || value.startsWith("aof:"));
      assert.deepEqual(
        [...new Set(commandFamilies.map((value) => value.startsWith("aof work loop") ? "aof work loop" : value))].sort(),
        ["aof work loop", "aof work resume <range>"],
        "the shell is the only command family, plus its resume verb (229/05) — aof:code-review left it at 149",
      );
    },
  },
  {
    name: "autonomous-shell-out/arguments: c01-c04 and c06 delegate the exact no-json command and only max-attempts adds cap",
    run: () => {
      const prose = flattened(bundleFacts().member.body);
      const template = /Run `(aof work loop [^`]+)`/u.exec(prose)?.[1];
      assert.ok(template, "the prompt supplies the command to expand");
      assert.match(prose, /insert `--cap N` immediately before `--autonomous`/u);
      const exercised = new Set();
      for (const [row, invocation, expected] of delegatedCommandRows) {
        const actual = delegatedCommand(invocation, template);
        assert.equal(actual, expected, `${row}: exact delegated command`);
        assert.equal(actual.includes("--json"), false, `${row}: human launcher, never the probe`);
        exercised.add(row);
      }
      assert.deepEqual([...exercised], delegatedCommandRows.map(([row]) => row));
    },
  },
  {
    name: "autonomous-shell-out/black-box: b01-b04 and h01-h03 prove source-local human drive, halt, accepted milestone and inert JSON probe",
    run: async () => {
      const childRows = new Set();
      const reportRows = new Set();

      const drive = await launcherFixture("story");
      try {
        const result = runSourceLocalAof(drive, "work", "loop", "03", "--level", "L2", "--autonomous");
        const calls = await providerCalls(drive.providerLog);
        const runs = await readRuns({ ref: "03/01", dir: drive.storyDir });
        assert.ok(calls.length >= 1, "b01: the real provider path received a phase directive");
        assert.ok(runs.length >= 1, "b01: the real run store minted a run for 03/01");
        assert.match(result.stdout, /Driven 03\/01 — (?:refine|build|verify) \((?:done|failed|needs-input)\)\./u);
        childRows.add("b01");
        reportRows.add("h01");
      } finally { await drive.cleanup(); }

      const halt = await launcherFixture("uat");
      try {
        const before = await snapshotTree(halt.projectRoot);
        const result = runSourceLocalAof(halt, "work", "loop", "04", "--level", "L2", "--autonomous");
        assert.deepEqual(await providerCalls(halt.providerLog), [], "b02: a uat halt calls no provider");
        assert.deepEqual(await snapshotTree(halt.projectRoot), before, "b02: the halt mints no run and rewrites nothing");
        assert.match(result.stdout, /halted on uat-gate at 04/u);
        assert.match(result.stdout, /parked=\[\{"ref":"04","itemType":"uat","uat":0\}\]/u);
        assert.match(result.stdout, /aof work resume 04/u);
        assert.doesNotMatch(result.stdout, /^\s*\{/u, "b02: stdout is the human report, not JSON");
        childRows.add("b02");
        reportRows.add("h03");
      } finally { await halt.cleanup(); }

      const deferred = await launcherFixture("deferred-signoff");
      try {
        const result = runSourceLocalAof(deferred, "work", "loop", "03", "--level", "L2", "--autonomous");
        assert.deepEqual(await providerCalls(deferred.providerLog), ["/aof:verify 03/01 --autonomous"]);
        assert.match(result.stdout, /halted on uat-gate at 03\/01/u);
        assert.match(result.stdout, /"itemType":"story","uat":1/u);
        assert.doesNotMatch(result.stdout, /aof work answer/u);
        const runs = await readRuns({ ref: "03/01", dir: deferred.storyDir });
        assert.equal(runs.length, 1);
        assert.equal(runs[0].state, "done");
        assert.equal(runs[0].asks.length, 0);
      } finally { await deferred.cleanup(); }

      const probe = await launcherFixture("story");
      try {
        const before = await snapshotTree(probe.projectRoot);
        const result = runSourceLocalAof(probe, "work", "loop", "03", "--level", "L2", "--autonomous", "--json");
        const document = JSON.parse(result.stdout);
        assert.deepEqual(document.driven, []);
        assert.equal(document.act.act, "drive");
        assert.deepEqual(await providerCalls(probe.providerLog), [], "b03: JSON calls no provider");
        assert.deepEqual(await snapshotTree(probe.projectRoot), before, "b03: JSON is byte-inert");
        childRows.add("b03");
      } finally { await probe.cleanup(); }

      const completed = await launcherFixture("milestone-verify");
      try {
        const result = runSourceLocalAof(completed, "work", "loop", "03", "--level", "L2", "--autonomous");
        const calls = await providerCalls(completed.providerLog);
        const runs = await readRuns({ ref: "03", dir: path.dirname(path.dirname(completed.storyDir)) });
        assert.deepEqual(calls, ["/aof:verify 03 --autonomous"], "b04: exactly one real verify provider call");
        assert.equal(runs.length, 1, "b04: one completed verify run is recorded on the milestone");
        assert.equal(runs[0].state, "done");
        assert.match(result.stdout, /Driven 03 — verify \(done\)\./u);
        assert.match(result.stdout, /Accepted milestone 03\./u);
        childRows.add("b04");
        reportRows.add("h02");
      } finally { await completed.cleanup(); }

      assert.deepEqual([...childRows].sort(), [...CHILD_ROWS].sort());
      assert.deepEqual([...reportRows].sort(), [...REPORT_ROWS].sort());
    },
  },
  {
    name: "autonomous-shell-out/body: reports driven items and halt fields verbatim, with no prose phase map, run ledger, stop list, or reader-owned progress",
    run: () => {
      const { member } = bundleFacts();
      const text = flattened(member.body);
      for (const phrase of [
        "Report the items the shell says it drove",
        "the shell's stop id",
        "the ref where it halted",
        "the exact resume command it printed",
        "first item still needing a human",
        "quote its output rather than calculating a second account",
      ]) assert.ok(text.includes(phrase), `report contract retains: ${phrase}`);
      for (const removed of [
        "Loop until", "aof work next", "aof work run-start", "run-retry", "maxAttempts",
        "heartbeatStaleMs", "retry-parked", "dependency-blocked", "session-needs-input",
        "unmapped-item-type", "go back", "repeat an earlier", "spike", "chore",
        "self-triggering", "duplicate-run",
      ]) assert.ok(!text.includes(removed), `old loop-shell token is absent: ${removed}`);
      assert.doesNotMatch(text, /milestone with no stories|story whose tasks|story with tasks|uat session \(ready\)/i);
      assert.match(text, /Do not infer a phase, retry, gate result, stop reason, or progress position independently/);
    },
  },
  {
    name: "autonomous-shell-out/survivors: range, solo and max-attempts keep their admitted effects while prompt-owned config names the loop surface and its twins (149 E13: no --ship)",
    run: () => {
      const { member } = bundleFacts();
      assert.equal(
        member.argumentHint,
        '"<range — NN-MM or NN> [--max-attempts N] [--solo]"',
        "149 E13: the advertised argument contract lost --ship and nothing else",
      );
      const text = flattened(member.body);
      for (const value of ["NN-MM", "single `NN`", "--max-attempts N", "--solo"]) {
        assert.ok(text.includes(value), `argument effect is stated: ${value}`);
      }
      assert.match(text, /--max-attempts N.*forward `N` to the shell as `--cap N`/);
      assert.match(text, /work\.agents\.mode/);
      assert.match(text, /governs only the roles this session plays itself/);
      assert.match(text, /does not reach the sessions the shell drives/);
      for (const gone of ["--ship", "aof:code-review", "work.codeReview.autoComplete"]) assert.ok(!text.includes(gone), `149 E13: the body names no ${gone}`);
      const configKeys = [...text.matchAll(/work\.[A-Za-z.]+/g)].map((match) => match[0]);
      assert.deepEqual([...new Set(configKeys)].sort(), ["work.agents", "work.agents.mode", "work.dispatch.concurrency", "work.loop.agents.build.mode", "work.loop.agents.refine.mode", "work.loop.concurrency", "work.loop.dispatch.concurrency"], "129/07: the loop's three keys and their two workspace twins join the mode; 149 removed work.codeReview.autoComplete");
    },
  },
  {
    name: "autonomous-shell-out/door: identity, namespace, invocation and complete pre-existing command-member set are unchanged; no rival loop or drive door exists",
    run: () => {
      const descriptor = readDescriptor();
      const autonomous = descriptor.members.find((entry) => entry.id === "autonomous");
      const { variants, ...commonAutonomous } = autonomous;
      assert.ok(variants.codex, "154/05 supplies the native variant separately");
      assert.deepEqual(commonAutonomous, {
        id: "autonomous",
        kind: "command",
        file: "commands/autonomous.md",
        runtimes: ["claude", "opencode"],
        commandNamespace: "aof",
      });
      const commands = descriptor.members.filter((entry) => entry.kind === "command").map((entry) => entry.id);
      assert.deepEqual(commands, commandIdsBeforeStory);
      assert.ok(!commands.includes("loop"));
      assert.ok(!commands.some((id) => id.startsWith("drive-")));
      const { rendered } = bundleFacts();
      assert.equal(rendered.path.replaceAll("\\", "/"), renderedPath);
      assert.match(rendered.content, /^aof-invocation: \/aof:autonomous$/m);
    },
  },
  {
    name: "autonomous-shell-out/distribution: derived manifest carries both autonomous runtime addresses and a clean render writes the edited body",
    run: async () => {
      const { member, rendered } = bundleFacts();
      const shippedBytes = readFileSync(manifestPath(), "utf8");
      assert.equal(serializeBundleManifest(generateBundleManifest()), shippedBytes, "the shipped manifest is regenerated, never hand-maintained");
      const shipped = readShippedManifest();
      const runtimeRenders = renderBundleOutputs(loadBundle(), { runtimes: ["claude", "codex"] })
        .filter((item) => item.resource.id === "autonomous" || item.resource.id === "aof-autonomous");
      assert.deepEqual(
        runtimeRenders.map((item) => item.path.replaceAll("\\", "/")).sort(),
        [...autonomousPreStoryHashes.keys(), ".agents/skills/aof-autonomous/agents/openai.yaml"].sort(),
        "one authored command produces the two primary renders and the native invocation policy",
      );
      for (const runtimeRender of runtimeRenders) {
        const runtimePath = runtimeRender.path.replaceAll("\\", "/");
        const entry = shipped.entries.find((item) => item.path === runtimePath);
        assert.ok(entry, `manifest carries the autonomous render at ${runtimePath}`);
        assert.equal(entry.hash, hashContent(runtimeRender.content), `${runtimePath} has a true content address`);
        assert.notEqual(entry.hash, autonomousPreStoryHashes.get(runtimePath), `${runtimePath} moved from its pre-story address`);
      }
      // THE SIBLING PHASES ARE CHECKED FOR SOUNDNESS, NOT FROZEN. This loop compared
      // `build`/`refine`/`verify` against addresses captured before 53/04 — a claim
      // about THAT story's diff ("it touched no sibling phase"), which is permanently
      // true and no longer measurable: `continue.md` has legitimately changed since, so
      // the pin reported a correct edit as a defect. Measured: it was red at `HEAD`
      // before this branch, `5e09633b` against a pinned `b2a34c2b`.
      //
      // What is durable is that each sibling's manifest entry is a TRUE CONTENT ADDRESS
      // of the member it names — which is what a reader of this manifest relies on, and
      // which no later edit can quietly break.
      for (const id of phaseIds) {
        const entry = shipped.entries.find((item) => item.resource.id === id);
        assert.ok(entry, `the manifest carries the ${id} phase command`);
        const rendered = renderBundleOutputs(loadBundle(), { runtimes: ["claude"], targetDir: repoRoot })
          .find((item) => item.resource.id === id && item.path.replaceAll("\\", "/").endsWith(`/aof/${id}.md`));
        assert.ok(rendered, `the ${id} phase command renders`);
        assert.equal(entry.hash, hashContent(rendered.content), `${id}'s manifest address is a true content address of its render`);
      }

      const target = await mkdtemp(path.join(os.tmpdir(), "aof-autonomous-render-"));
      try {
        const cleanRender = renderBundleOutputs(loadBundle(), { runtimes: ["claude"], targetDir: target })
          .find((item) => item.resource.id === "autonomous");
        const actions = await planApplyActions([cleanRender], null, { targetDir: target });
        assert.deepEqual(actions.map((item) => item.action), ["create"]);
        await executeApplyActions(actions);
        assert.equal(await readFile(cleanRender.absolutePath, "utf8"), cleanRender.content);
        assert.equal(cleanRender.body, member.body, "the rendered member's body is the edited source body");
      } finally {
        await rm(target, { recursive: true, force: true });
      }
    },
  },
  {
    name: "autonomous-shell-out/distribution: exactly the named Claude and Codex content-addresses move, and no third",
    run: () => {
      const entries = readShippedManifest().entries;
      // THE TWO WHOLE-TREE PINS ARE RETIRED, and this test's own comment predicted why:
      // the residue constant "is a snapshot of the rest of the tree, so any later
      // legitimate change to any other member necessarily invalidates it", with each
      // future author asked to re-capture it. Nobody did — the same instrument, and the
      // same outcome, as the bundle census literal that was told to move five times and
      // moved by its causing diff zero times. A 96-entry membership count and a hash of
      // "everything except my two files" are claims about 53/04's diff, permanently true
      // and unmeasurable from today's tree.
      //
      // Retired rather than re-captured, because re-capturing buys one more release of
      // the same false confidence. What they were reaching for — that the manifest is
      // sound for every member — IS measured, per member and content-derived, by
      // `bundle/manifest: each entry hash equals hashContent of the re-rendered member`
      // and `arch/ADR-002`'s membership equality against the rendered set. Those cannot
      // go stale, because they DERIVE the expectation instead of storing it.
      //
      // What stays here is the claim this story can still make: its two named renders
      // exist, and both moved off their pre-story addresses.
      assert.ok(entries.length > 0, "non-vacuity: the shipped manifest was read");
      const current = entries.filter((entry) => autonomousPreStoryHashes.has(entry.path));
      assert.equal(current.length, autonomousPreStoryHashes.size, "neither named runtime output was deleted");
      const moved = current
        .filter((entry) => entry.hash !== autonomousPreStoryHashes.get(entry.path))
        .map((entry) => entry.path)
        .sort();
      assert.deepEqual(
        moved,
        [...autonomousPreStoryHashes.keys()].sort(),
        "exactly the Claude command and mapped Codex skill moved from their recorded pre-story addresses",
      );
    },
  },
  {
    name: "autonomous-shell-out/directive: spawned CLI keeps milestone continue on autonomous, story continue and refine/verify single-phase, and unresolved refs degrading safely",
    run: async () => {
      const fixture = await directiveFixture();
      try {
        assert.equal(spawnCli(fixture.root, fixture.globalHome, "work", "build", "03").command, "/aof:autonomous 03");
        assert.equal(spawnCli(fixture.root, fixture.globalHome, "work", "build", "03/01").command, "/aof:build 03/01");
        assert.equal(spawnCli(fixture.root, fixture.globalHome, "work", "refine", "03").command, "/aof:refine 03");
        assert.equal(spawnCli(fixture.root, fixture.globalHome, "work", "verify", "03").command, "/aof:verify 03");
        assert.equal(spawnCli(fixture.root, fixture.globalHome, "work", "build", "99").command, "/aof:build 99");
      } finally {
        await rm(fixture.root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "autonomous-shell-out/wiring: every story-04 executable case is present in the assembled runner",
    run: async () => {
      const { tests } = await import("../../scripts/test.mjs");
      const registered = new Set(tests.map((test) => test.name));
      for (const test of autonomousShellOutPromptTests) {
        assert.ok(registered.has(test.name), `registered: ${test.name}`);
      }
    },
  },
  // ── 129/07 task 02 — the prompts carry the surface ───────────────────────────
  //
  // `…/07_story_the-loop-settings-are-self-contained/tasks/02_the-drive-carries-the-phase-mode.feature`
  // — the prompt-side rows (the drive's rows are in `drive-command-phase-drivers`). The row's
  // "falling back to `work.agents.mode`" clause was superseded by 140/00, itself superseded by 155/01.
  ...["refine", "build"].map((prompt) => ({
    name: `129/07 task02 ${prompt}.md parses --orchestrated as --solo's twin and names its loop key`,
    run: () => {
      const bundle = loadBundle();
      const member = bundle.resources.find((entry) => entry.id === prompt);
      assert.ok(member, `${prompt} is a bundle member`);
      assert.match(member.argumentHint, /--solo \| --orchestrated/u, "the argument hint names both, as one choice");
      const text = flattened(member.body);
      // continue.md carries two <config> blocks; the execution-mode paragraph is read off the whole body.
      const config = text;
      assert.match(config, /`--orchestrated` OVERRIDES a solo config to orchestrated for this run/u);
      assert.match(config, /The two together are contradictory: STOP before any role runs/u);
      assert.match(config, new RegExp(`work\\.loop\\.agents\\.${prompt}\\.mode`, "u"), "the loop key the drive composes the flag from is named");
      assert.match(config, /packages\/contracts\/src\/loop-bounds\.mjs/u, "…and its home");
      for (const runtime of ["claude", "codex", "opencode"]) {
        const rendered = renderBundleOutputs(bundle, { runtimes: [runtime] }).find((entry) => entry.resource.id === prompt || entry.resource.id === `aof-${prompt}`);
        assert.ok(rendered, `${prompt} renders for ${runtime}`);
        const onDisk = readBundleProse(rendered.path, repoRoot);
        assert.ok(onDisk.includes("--orchestrated"), `${rendered.path} on disk carries --orchestrated`);
        assert.ok(onDisk.includes(`work.loop.agents.${prompt}.mode`), `${rendered.path} on disk names the key`);
      }
    },
  })),
  {
    name: "129/07 task02 the autonomous prompt names the three keys and their fallbacks beside the mode, states no cardinal for them, and its key set is the seven (149 removed work.codeReview.autoComplete)",
    run: async () => {
      const { member } = bundleFacts();
      const text = flattened(member.body);
      const paragraphs = String(member.body).replace(/<!--[^]*?-->/g, " ").split(/\n\s*\n/u).map((p) => p.replace(/\s+/g, " ").trim());
      const paragraph = paragraphs.filter((p) => p.includes("work.loop.concurrency"));
      assert.equal(paragraph.length, 1, "exactly one paragraph names the mode");
      for (const key of ["work.loop.dispatch.concurrency", "work.loop.agents.refine.mode", "work.loop.agents.build.mode", "work.dispatch.concurrency", "work.agents.mode"]) {
        assert.ok(paragraph[0].includes(key), `the paragraph names ${key}`);
      }
      assert.match(paragraph[0], /falls back to its workspace twin/u);
      const { sentences, statedValues, unitOf } = await import("../arch/command/acd-prompt-bounds-name-their-home.test.mjs");
      for (const sentence of sentences(paragraph[0])) {
        for (const key of ["work.loop.dispatch.concurrency", "work.loop.agents.refine.mode", "work.loop.agents.build.mode"]) {
          if (sentence.includes(key)) assert.deepEqual(statedValues(sentence, unitOf(key)), [], `no cardinal is stated for ${key}: ${sentence}`);
        }
      }
      assert.equal((text.match(/aof work loop/g) ?? []).length, 1, "the drive form is unchanged (229/05: the resume form is now `aof work resume`)");
      const configKeys = [...text.matchAll(/work\.[A-Za-z.]+/g)].map((match) => match[0]);
      assert.deepEqual([...new Set(configKeys)].sort(), [
        "work.agents", "work.agents.mode", "work.dispatch.concurrency",
        "work.loop.agents.build.mode", "work.loop.agents.refine.mode", "work.loop.concurrency", "work.loop.dispatch.concurrency",
      ]);
    },
  },
  // ── 155/01 — every hand-run command defaults to solo, and says what the loop composes ──
  //
  // `155_story_one-agent-mode-setting/tasks/01_every-prompt-defaults-to-solo.feature`, superseding
  // 140/00's "each prompt states its own default" and 140/01's "the loop does not fall back to
  // `work.agents.mode`". 140/00's QA-agent case below still holds and keeps its name.
  {
    name: "155/01 E5 an unset work.agents.mode runs a hand-typed continue solo",
    run: () => {
      const config = configBlocksOf("build");
      assert.match(config, /An unset `work\.agents\.mode` resolves to solo\b/u, "the one default");
      assert.match(config, /`work\.agents\.mode: "orchestrated"` resolves to orchestrated\b/u, "the set value still governs");
      assert.doesNotMatch(config, /An unset `work\.agents\.mode` resolves to orchestrated/iu, "the old default is gone");
    },
  },
  ...[
    ["E6", "review"],
    ["E6", "assimilate-code"],
    ["", "migrate"],
    ["", "refine"],
    ["", "autonomous"],
  ].map(([example, prompt]) => ({
    name: `155/01 ${example ? `${example} ` : ""}every other role-spawning command defaults to solo [${prompt}.md]`,
    run: () => {
      const body = flattened(loadBundle().resources.find((entry) => entry.id === prompt).body);
      assert.match(body, /an unset `work\.agents\.mode` resolves to solo\b/iu, `${prompt}: the unset default is solo`);
      assert.doesNotMatch(body, /an unset `work\.agents\.mode` resolves to orchestrated/iu, `${prompt}: unset is never orchestrated`);
      assert.doesNotMatch(body, /any (?:other )?value(?: other than `"solo"`)? → orchestrated/u, `${prompt}: an unrecognised value is never orchestrated`);
    },
  })),
  {
    name: "155/01 E7 a flag still overrides the configured mode for one run",
    run: () => {
      const config = configBlocksOf("build");
      assert.match(config, /`--orchestrated` OVERRIDES a solo config to orchestrated for this run/u);
      assert.match(config, /`--solo` OVERRIDES an orchestrated config to solo for this run/u);
      assert.match(config, /The two together are contradictory: STOP before any role runs/u);
    },
  },
  {
    name: "155/01 E8 the mesh worker's directive stays flagless",
    run: () => {
      assert.equal(assignmentDirectiveCommand("build", "12/03"), "/aof:build 12/03");
    },
  },
  {
    name: "155/01 E11 verify reads no mode and keeps spawning its roles",
    run: () => {
      const member = loadBundle().resources.find((entry) => entry.id === "verify");
      const body = flattened(member.body);
      assert.doesNotMatch(body, /work\.agents\.mode/u, "verify names no work.agents.mode");
      assert.doesNotMatch(body, /--solo|--orchestrated/u, "nor a mode flag");
      assert.equal(String(member.argumentHint).replace(/^"|"$/gu, ""), "<item ref> [--url <baseUrl>] [--autonomous] [--skip-code-review <reason>] [--skip-step <step> --skip-reason <why>] [--thinking <level>]", "verify takes the autonomous decision flag, 222/03's one-story code-review skip, and 229/03's plan step skip");
    },
  },
  ...["refine", "build"].map((prompt) => ({
    name: `155/01 ${prompt}.md names the loop's chain and the default's home`,
    run: () => {
      const config = configBlocksOf(prompt);
      assert.match(config, new RegExp(`The loop composes a flag on every ${prompt} it drives: \`work\\.loop\\.agents\\.${prompt}\\.mode\` (?:\\([^)]*\\) )?when set, else \`work\\.agents\\.mode\`, else \`solo\``, "u"));
      assert.match(config, /the one built-in default, whose home is `packages\/contracts\/src\/agent-mode\.mjs`/u);
      assert.doesNotMatch(config, new RegExp(`A loop-driven ${prompt} therefore never reads \`work\\.agents\\.mode\``, "u"));
    },
  })),
  {
    name: "155/01 the autonomous prompt names the chain beside the loop's other keys",
    run: async () => {
      const { bundle, member } = bundleFacts();
      const loopParagraph = (body) => String(body).replace(/<!--[^]*?-->/g, " ").split(/\n\s*\n/u).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => p.includes("work.loop.concurrency"));
      const modes = /`work\.loop\.agents\.refine\.mode` and `work\.loop\.agents\.build\.mode` \([^)]*\) override `work\.agents\.mode` when set, and when unset fall back to `work\.agents\.mode`, then to `solo`/u;
      const bound = /`work\.loop\.dispatch\.concurrency` — [^—]*— which falls back to its workspace twin `work\.dispatch\.concurrency` when unset/u;
      const [paragraph, ...more] = loopParagraph(member.body);
      assert.equal(more.length, 0, "exactly one paragraph names the mode");
      assert.match(paragraph, modes);
      assert.match(paragraph, bound);
      assert.doesNotMatch(paragraph, /do not fall back to `work\.agents\.mode`/u);
      for (const key of [...paragraph.matchAll(/`(work\.loop\.[A-Za-z.]+)`/gu)].map((match) => match[1])) {
        assert.ok(Object.hasOwn(LOOP_BOUND_VALUE_RESOLVERS, key), `${key} resolves through LOOP_BOUND_VALUE_RESOLVERS`);
      }
      const { sentences, statedValues, unitOf } = await import("../arch/command/acd-prompt-bounds-name-their-home.test.mjs");
      const keys = ["work.loop.dispatch.concurrency", "work.loop.agents.refine.mode", "work.loop.agents.build.mode"];
      for (const sentence of sentences(paragraph)) {
        for (const key of keys.filter((k) => sentence.includes(k))) assert.deepEqual(statedValues(sentence, unitOf(key)), [], `no value is stated for ${key}: ${sentence}`);
      }
      const renders = renderBundleOutputs(bundle, { runtimes: ["claude", "codex", "opencode"] }).filter((entry) => (entry.resource.id === "autonomous" || entry.resource.id === "aof-autonomous") && entry.resource.artifact !== "associated-file");
      assert.equal(renders.length, 3, "three rendered files");
      for (const render of renders) {
        const [onDisk] = loopParagraph(readFileSync(installedBundlePath(render.path, repoRoot), "utf8"));
        assert.match(onDisk ?? "", modes, `${render.path} carries the chain`);
        assert.match(onDisk ?? "", bound, `${render.path} carries the lane bound's fallback`);
      }
    },
  },
  {
    name: "155/01 the schema describes one default and the chain",
    run: () => {
      const schema = JSON.parse(readFileSync(path.join(repoRoot, "schemas", "aof.schema.json"), "utf8"));
      const work = schema.$defs.work.properties;
      const description = work.agents.properties.mode.description;
      assert.match(description, /An unset key resolves to solo for every command that reads a mode/u);
      assert.match(description, /A loop-driven session uses work\.loop\.agents\.<phase>\.mode when set and this key otherwise/u);
      for (const phase of ["refine", "build"]) {
        const loopKey = work.loop.properties.agents.properties[phase].properties.mode.description;
        assert.match(loopKey, /An unset key, or any value that is not a mode, falls back to work\.agents\.mode, then to solo/u, `work.loop.agents.${phase}.mode`);
      }
    },
  },
  {
    name: "155/01 the renders, the manifest and the lock agree with the source",
    run: () => {
      const dry = spawnSync(process.execPath, [cliPath, "work", "update", "--dry-run", "--json"], { cwd: bundleFixtureRoot(repoRoot), encoding: "utf8", env: { ...process.env, NODE_NO_WARNINGS: "1" } });
      assert.equal(dry.status, 0, dry.stderr);
      const { summary } = JSON.parse(dry.stdout);
      assert.deepEqual({ created: summary.created, updated: summary.updated, deleted: summary.deleted, drift: summary["drift-warning"] }, { created: 0, updated: 0, deleted: 0, drift: 0 });
      const bundle = loadBundle();
      // The default is a version 1 statement, so it is read from the version 1 project the dry run above checked
      // (`aof work init` with no version), never from this repository, which renders version 2 since aa69257b.
      const fixture = bundleFixtureRoot(repoRoot);
      const fixtureProse = (rel) => {
        const text = readFileSync(path.join(fixture, rel), "utf8");
        return /^\.agents\/skills\/.*\/SKILL\.md$/u.test(rel) && text.includes("Read procedure.md")
          ? `${text}\n${readFileSync(path.join(fixture, path.posix.dirname(rel), "procedure.md"), "utf8")}`
          : text;
      };
      for (const prompt of ["refine", "build", "review", "assimilate-code", "migrate", "autonomous"]) {
        const renders = renderBundleOutputs(bundle, { runtimes: ["claude", "codex", "opencode"] }).filter((entry) => (entry.resource.id === prompt || entry.resource.id === `aof-${prompt}`) && entry.resource.artifact !== "associated-file" && entry.resource.kind !== "asset");
        assert.equal(renders.length, 3, `${prompt}: one render per runtime`);
        for (const render of renders) {
          const onDisk = flattened(fixtureProse(render.path.replaceAll("\\", "/")));
          assert.match(onDisk, /an unset `work\.agents\.mode` resolves to solo\b/iu, `${render.path} states the unset default`);
        }
      }
      assert.equal(serializeBundleManifest(generateBundleManifest()), readFileSync(manifestPath(), "utf8"), "the shipped manifest is regenerated");
    },
  },
  {
    name: "140/00 an orchestrated refine gives each story one QA agent",
    run: () => {
      const body = flattened(loadBundle().resources.find((entry) => entry.id === "refine").body);
      const start = body.indexOf("**story — Contract (Three Amigos):**");
      assert.ok(start >= 0, "the story Contract step is found");
      const step = body.slice(start, body.indexOf("**Gate check (before authoring):**", start));
      assert.match(step, /Under orchestrated mode, one `aof-qa` writes the Examples tables for all of the story's tasks/u);
      assert.match(step, /The QA pass is never split into one agent per task/u);
    },
  },
  // ── 179/00 — manual is its own command, and continue builds only ──────────────
  //
  // `188_milestone_human-led-problem-solving/stories/00_story_manual-becomes-its-own-command/tasks/`
  // 00 (E1, E2, E6 and the rule outline), 01 (the prompt rows E4, E5) and 02 (E7–E9). These rows
  // SUPERSEDE 149/00's E1–E4, its rule outline, its `<output>` row and its argument hint, and
  // 149/01's E5–E6 (179/ARCHITECTURE ADR-001 §5): the guide those rows read off continue's
  // `<manual_mode>` region now lives in `commands/manual.md`, and the 149 `.feature` files stay as
  // delivered. Read off `<process>`, `<hand_off>` and `<output>` of the manual command, flattened.
  {
    name: "179/00 E1 · the manual command prints 149's guide and builds nothing",
    run: () => {
      const manual = manualBody();
      assert.match(manual, /No `aof-developer` is spawned, and no file outside the item's own folder is written/u);
      assert.match(manual, /Every manual run reads the instructions and runs the chosen suites once, before the guide/u);
      const parts = [
        "the scenarios still red, by name",
        "the user story",
        "each task file with its scenario names, read from `aof work tasks <ref> --json`",
        "every `reads:` entry and every `files:` entry, each with one line on why it matters",
        "the test files among `files:`, and the command `aof test <suite>… --reason \"<why these suites>\"`",
        "the build plan's mechanism and known traps, when the story has a `PLAN.md`",
        "an order to take the tasks in, with the reason for it",
      ];
      const guide = manual.slice(manual.indexOf("Print the guide"));
      const at = parts.map((part) => guide.indexOf(part));
      parts.forEach((part, i) => assert.ok(at[i] >= 0, `the guide names: ${part}`));
      assert.deepEqual([...at].sort((a, b) => a - b), at, "the parts are named in 149/00 E2's order");
      const mint = manual.indexOf("Mint the run with `aof work run-start <ref> --json` before the guide is printed");
      const close = manual.indexOf("Close the run with `aof work run-complete <ref> --outcome done` after the guide is printed");
      assert.ok(mint >= 0 && manual.indexOf("Print the guide") > mint && close > manual.indexOf("Print the guide"), "mint, then the guide, then the close");
      const output = flattened(markedRegion(manualSource(), "<output>", "</output>") ?? "");
      assert.match(output, /\*\*guided: `<ref>` is yours to build\*\* — [^-]*Next: `aof:review <ref>`, once the operator's build is green — never `aof:verify`/u);
    },
  },
  {
    name: "179/00 E2 · continue carries no operator-led mode, and its argument hint names no --manual",
    run: () => {
      for (const [where, text] of continuePrompts()) {
        assert.ok(!text.includes("<manual_mode>"), `${where} holds no <manual_mode> region`);
        assert.ok(!text.includes("guided: `<ref>` is yours to build"), `${where} lists no guided: outcome`);
      }
      const member = loadBundle().resources.find((entry) => entry.id === "build");
      assert.equal(member.argumentHint, '"<item ref, or a NN/MM-PP story span> [--solo | --orchestrated] [--autonomous] [--thinking <level>]"');
    },
  },
  {
    name: "179/00 E6 · continue names --manual nowhere, and names no aof:manual",
    run: () => {
      for (const [where, text] of continuePrompts()) {
        assert.ok(!text.includes("--manual"), `${where} contains no --manual`);
        assert.ok(!text.includes("aof:manual") && !text.includes("$aof-manual"), `${where} names no aof:manual`);
      }
    },
  },
  ...[
    [/A story whose `reads:` is absent, or whose tasks are thin or untagged, halts and sends the operator to `aof:refine <ref>`/u, "an unrefined story halts to aof:refine"],
    [/Read the story exactly as build's story lane step 1 reads it, and no wider/u, "the read is build's step 1, no wider"],
    [/No gate ladder is walked and no reviewer is spawned/u, "no gate ladder and no reviewer"],
    [/The guide is printed in the terminal only\*\*, and no guide file is written to the story folder/u, "the guide is terminal-only"],
    [/When every scenario is green the guide says so, and names `aof:review <ref>` as the next step/u, "a green story names aof:review"],
    [/The session writes no status move of its own/u, "no status move of its own"],
  ].map(([rule, label]) => ({
    name: `179/00 the manual command holds each rule 149's region held [${label}]`,
    run: () => assert.match(manualBody(), rule),
  })),
  {
    name: "179/00 E4 · a manual session on a milestone is refused at the door and names the ready stories",
    run: () => {
      const manual = manualBody();
      assert.match(manual, /Enter through the build door — this command's first act\.\*\* Run `aof work build <ref> --manual --json`/u);
      const door = manual.indexOf("aof work build <ref> --manual --json");
      for (const later of ["aof work run-start <ref> --json", "aof test <suite>… --reason \"<why these suites>\"", "Print the guide"]) {
        assert.ok(manual.indexOf(later) > door, `the door comes before ${later}`);
      }
      assert.match(manual, /A `build-manual-not-a-story` refusal for a milestone or a `NN\/MM-PP` span runs `aof work next <ref> --json` and names the ready stories it answers, to take one at a time/u);
      assert.match(manual, /Nothing is minted after a door refusal\*\*/u);
    },
  },
  {
    name: "179/00 E5 · a READY agent lineage is reported, never resumed",
    run: () => {
      const manual = manualBody();
      assert.match(manual, /This session does not walk the re-entry sweep and never runs\s+`aof work run-retry`/u);
      assert.match(manual, /A `duplicate-run` refusal from `aof work run-start <ref> --json` means another run on this story is still open[^.]*\. Report it and the session stops/u);
      assert.match(manual, /a resumed session is not a manual session until `aof:manual <ref>` is invoked again/u);
    },
  },
  {
    name: "179/00 E7 · a manual hand-off appends an entry to the milestone's STATE and names continue",
    run: () => {
      const handOff = flattened(markedRegion(manualSource(), "<hand_off>", "</hand_off>") ?? "");
      assert.ok(handOff !== "", "manual.md: NOT FOUND — the <hand_off> region could not be cut");
      assert.match(handOff, /When the human asks, in any turn, to hand the story to an agent, the session appends a hand-off entry under `## Notes & decisions in flight` in the item's `STATE\.md`/u);
      assert.match(handOff, /The entry opens `- <date> — Hand-off <ref> from manual:`, then lists the `files:` the human changed, their commits since the run was minted, and the scenarios green and red/u);
      assert.match(handOff, /the STATE is the parent milestone's for a nested story, and the story's own for a standalone one/u);
      assert.match(handOff, /The session then names `aof:build <ref>` and does not run it/u);
    },
  },
  {
    name: "179/00 E8 · continue's story lane reads the hand-off entry and builds from the human's code",
    run: () => {
      for (const [where, text] of continuePrompts().filter(([where]) => !where.endsWith("#build"))) {
        const at = text.indexOf("1. Read exactly the story's `reads:` set");
        assert.ok(at >= 0, `${where}: NOT FOUND — the story lane's step 1 could not be cut`);
        const step = flattened(text.slice(at, text.indexOf("2. **Mint its run", at)));
        assert.match(step, /Any `Hand-off <ref>` entry in the item's `STATE\.md` is read, and only that entry/u, `${where}: the entry, and only it, is read`);
        assert.match(step, /the build treats the files the entry names as the human's starting point/u, `${where}: the human's files are the starting point`);
        assert.match(step, /the build's report names every human-written line it changed, and why/u, `${where}: every changed human line is reported`);
      }
    },
  },
  {
    name: "179/00 E9 · a standalone task's hand-off is reported in the terminal only",
    run: () => {
      const handOff = flattened(markedRegion(manualSource(), "<hand_off>", "</hand_off>") ?? "");
      assert.match(handOff, /A standalone task has no `STATE\.md`, so its hand-off is reported in the terminal and nothing is written/u);
    },
  },
];

// The manual command's source, and its `<process>` + `<hand_off>` regions flattened (179/00).
function manualSource() {
  const member = loadBundle().resources.find((entry) => entry.id === "manual");
  assert.ok(member, "manual is a bundle member");
  return String(member.body);
}

function manualBody() {
  const source = manualSource();
  const process = markedRegion(source, "<process>", "</process>");
  assert.ok(process != null, "manual.md: NOT FOUND — the <process> region could not be cut");
  return flattened(process);
}

// The build prompt and its two Codex sections, raw — each must carry no operator-led mode (179/00).
function continuePrompts() {
  const member = loadBundle().resources.find((entry) => entry.id === "build");
  assert.ok(member, "continue is a bundle member");
  const codex = readFileSync(path.join(repoRoot, "packages", "acd", "assets", "variants", "codex", "workflow.md"), "utf8");
  const sections = ["build", "procedure-build"].map((section) => {
    const body = codexSection(codex, section);
    assert.ok(body != null, `workflow.md: NOT FOUND — the Codex \`${section}\` section could not be cut`);
    return [`variants/codex/workflow.md#${section}`, body];
  });
  return [["commands/build.md", String(member.body)], ...sections];
}

// The `<config>` blocks of a bundled prompt, flattened — build.md carries two.
function configBlocksOf(prompt) {
  const member = loadBundle().resources.find((entry) => entry.id === prompt);
  assert.ok(member, `${prompt} is a bundle member`);
  const blocks = [...String(member.body).matchAll(/<config>([^]*?)<\/config>/gu)].map((match) => match[1]);
  assert.ok(blocks.length > 0, `${prompt}: a <config> block`);
  return flattened(blocks.join("\n"));
}
