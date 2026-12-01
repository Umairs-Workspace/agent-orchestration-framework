import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { practiceFixtureRoot } from "../support/cli-spawn.mjs";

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

export const continueVerifyAutonomousTests = Object.entries(paths).map(([runtime, file]) => ({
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
