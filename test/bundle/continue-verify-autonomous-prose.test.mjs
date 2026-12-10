import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { practiceFixtureRoot, spawnCliSync } from "../support/cli-spawn.mjs";
import { SIGN_OFF_FORM as SIGN_OFF_BULLET, unsignedTasks } from "@aof/work/uat-signoff";

const root = fileURLToPath(new URL("../../", import.meta.url));
const paths = {
  claude: phase => `.claude/commands/aof/${phase}.md`,
  opencode: phase => `.opencode/commands/aof/${phase}.md`,
  codex: phase => `.agents/skills/aof-${phase}/${phase === "autonomous" ? "SKILL" : "procedure"}.md`,
};

function read(dir, file) {
  return readFileSync(path.join(dir, file), "utf8").replace(/\s+/gu, " ");
}

function assertBlock(prose, title, checks, file) {
  assert.equal(prose.split(title).length - 1, 1, file);
  assert.doesNotMatch(prose, /<!-- slot:/u, file);
  for (const text of checks) assert.ok(prose.includes(text), `${file} lacks ${text}`);
}

const autonomousProseTests = Object.entries(paths).map(([runtime, file]) => ({
  name: `213/05 ${runtime} renders autonomous build stops, verification and wrapper arguments`,
  run() {
    const dir = practiceFixtureRoot(root, "213-continue-verify", { ui: { designSystem: { enabled: true } } });
    const build = read(dir, file("continue"));
    assertBlock(build, "Autonomous decisions (`--autonomous`)", [
      'aof work find "<ref>"', "changes who settles a question", "apply every ordinary gate",
      "operator profile", "the chat and research", "templates/work/milestone/DECISIONS.md",
      "missing access or a credential", "a contradiction the record cannot settle",
      "an action that cannot be undone", "human `@uat` sign-off", "provide no evidence",
      "contract is unauthored", "story outside the span", "failure-to-progress bound",
      "review-round bound", "`test-fix-stopped` refusal", "current build status",
      "Never widen a span", "name every blocked member and its reason", "ordinary stops below",
    ], file("continue"));

    const verify = read(dir, file("verify"));
    assertBlock(verify, "Autonomous verification (`--autonomous`)", [
      "all automated and agent-run checks", "Record each decision with its evidence", "include its route in the decision entry",
      "an action that cannot be undone", "Report each block with its story at the end",
      "templates/work/milestone/DECISIONS.md", "outstanding `@uat` scenarios",
      "story `in-review` pending human sign-off", "Skip the QA request", "Accept every other story",
      "Keep the milestone open", "naming each story and its scenarios", "broker human acceptance as directed below",
    ], file("verify"));
    if (runtime !== "codex") {
      // 216: the Claude Code gaps, rendered from the shared command source (Codex keeps its own variant).
      for (const [prose, phase] of [[build, "continue"], [verify, "verify"]]) {
        for (const text of ["Never call `AskUserQuestion` except at the end stop, for a question that completely blocks.",
          "Claude Code's auto permission mode", "stops at its first permission prompt", "`--permission-mode auto`",
          "`run $AOF_RUN_ID` in a driven session", "`session $CLAUDE_CODE_SESSION_ID <instant>` in an interactive Claude Code session"]) {
          assert.ok(prose.includes(text), `${file(phase)} lacks ${text}`);
        }
      }
      const wrapper = read(dir, file("autonomous"));
      for (const text of ["`run_in_background: true`, never in the foreground", "10-minute limit", "Do not poll its output",
        "exit notification"]) assert.ok(wrapper.includes(text), `${file("autonomous")} lacks ${text}`);
    }
    if (runtime === "claude") {
      assert.match(verify, /Under `--autonomous`, judge that surface against its binding checklist.*name the canvas as still awaiting approval/u);
    }
    assertBlock(read(dir, file("autonomous")), "Run `aof work loop <range> --level L2 --autonomous`", [
      "insert `--cap N` immediately before `--autonomous`", "`--json` form is a read-only probe",
    ], file("autonomous"));
  },
}));

// ── 228/01 task 02 — THE VERIFY PROCEDURE AND THE TEMPLATE DESCRIBE THE GATES THE MOVE ENFORCES (228/ADR-002) ──
// Each installation is a real `aof work init` + `aof work update` at the named prompt version, read from disk.
const SIGN_OFF_FORM = "<story ref> task <NN> — <title>: PASS";
const installs = new Map();
function installAt(version) {
  if (installs.has(version)) return installs.get(version);
  const fixture = mkdtempSync(path.join(os.tmpdir(), `aof-228-01-v${version}-`));
  const project = path.join(fixture, "project");
  mkdirSync(project);
  process.once("exit", () => rmSync(fixture, { recursive: true, force: true }));
  const cli = (args) => {
    const result = spawnCliSync(process.execPath, [path.join(root, "packages/core/bin/aof.mjs"), "work", ...args, "--json"], {
      cwd: project, encoding: "utf8", windowsHide: true,
      env: { ...process.env, AOF_GLOBAL_HOME: path.join(fixture, "home"), NODE_NO_WARNINGS: "1" },
    });
    if (result.status !== 0) throw new Error(`aof work ${args.join(" ")} failed: ${result.stderr || result.stdout}`);
  };
  cli(["init", "--runtime", "claude,codex,opencode"]);
  const configPath = path.join(project, ".aof", "aof.config.json");
  let config = {};
  try {
    config = JSON.parse(readFileSync(configPath, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  mkdirSync(path.dirname(configPath), { recursive: true });
  writeFileSync(configPath, `${JSON.stringify({ ...config, version }, null, 2)}\n`);
  cli(["update"]);
  installs.set(version, project);
  return project;
}

const RUNTIME_NAMES = { claude: "Claude Code", codex: "Codex", opencode: "OpenCode" };
const acceptanceGateProseTests = [
  ...Object.entries(paths).flatMap(([runtime, file]) => [1, 2].map((version) => ({
    name: `228/01 task 02 E12 · ${RUNTIME_NAMES[runtime]} at prompt version ${version}: the installed verify procedure names the gates the move runs`,
    run() {
      const verify = read(installAt(version), file("verify"));
      const at = `${RUNTIME_NAMES[runtime]} v${version} ${file("verify")}`;
      assert.match(verify, /move to `?done`?|`aof work status <ref> done`/u, `${at}: names the move to done`);
      assert.ok(verify.includes("`uat-unsigned`"), `${at}: the move refuses a story with an unsigned @uat task, with uat-unsigned`);
      assert.ok(verify.includes("`audit-red`") && /scoped audit/u.test(verify), `${at}: a milestone's move runs its scoped audit and refuses on audit-red`);
      assert.ok(verify.includes(SIGN_OFF_FORM), `${at}: gives the sign-off form`);
      assert.equal(/aof work audit/u.test(verify), false, `${at}: gives no step that runs the audit by hand before the move`);
    },
  }))),
  {
    name: "228/01 task 02 E13 · the installed VERIFICATION template carries the sign-off block",
    run() {
      const template = readFileSync(path.join(installAt(2), ".aof", "templates", "work", "milestone", "VERIFICATION.md"), "utf8");
      assert.match(template, /^## User sign-off$/mu, "it has a ## User sign-off section");
      assert.ok(template.includes(SIGN_OFF_BULLET), "that section shows one bullet in the form the grammar's home exports");
    },
  },
  {
    name: "228/01 task 02 · a sign-off written from the template's form is read as a sign-off",
    run() {
      const template = readFileSync(path.join(installAt(2), ".aof", "templates", "work", "milestone", "VERIFICATION.md"), "utf8");
      const bullet = template.split(/\r?\n/u).find((line) => line.includes(SIGN_OFF_FORM));
      assert.ok(bullet, "the template carries the form");
      const written = bullet.replace("<story ref>", "7/01").replace("<NN>", "01").replace("<title>", "the operator reads the guide").replace("<who>", "operator").replace("<date>", "2026-12-14");
      const doc = template.replace(bullet, written);
      assert.deepEqual(unsignedTasks(doc, "7/01", ["01"]), [], "the story's task 01 is signed");
      assert.deepEqual(unsignedTasks(doc.replace(": PASS**", ": FAIL**"), "7/01", ["01"]), ["01"], "and a FAIL in the same form is not");
    },
  },
];

export const continueVerifyAutonomousTests = [...autonomousProseTests, ...acceptanceGateProseTests];
