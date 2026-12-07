import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { practiceFixtureRoot } from "../support/cli-spawn.mjs";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const read = (dir, file) => readFileSync(path.join(dir, file), "utf8").replace(/\s+/gu, " ");
const runtimes = [".claude/commands/aof/refine.md", ".agents/skills/aof-refine/procedure.md", ".opencode/commands/aof/refine.md"];

export const refineAutonomousProseTests = [false, true].map(operatorAware => ({
  name: `213/03 rendered autonomous refine with operatorAware=${operatorAware}`,
  run() {
    const dir = practiceFixtureRoot(repo, `213-refine-${operatorAware}`, {
      examples: { enabled: true, operatorAware }, ui: { designSystem: { enabled: true } },
    });
    const question = operatorAware ? "policy" : "business-rule";
    const entry = read(dir, ".agents/skills/aof-refine/SKILL.md");
    assert.ok(entry.includes(`Without \`--autonomous\`, ${question} questions require actual answers.`));
    assert.match(entry, /With `--autonomous`, decide from evidence and ask only for a blocker/u);
    assert.doesNotMatch(entry, /never autonomous defaults/u);
    for (const file of runtimes) {
      const prose = read(dir, file);
      assert.equal(prose.split("Only five conditions completely block a story").length, 2, file);
      for (const term of ["operator profile", "chat and research", "Settles, Decision,", "Evidence, Why and Taken",
        "action that cannot be undone", "@uat", "by its token", "no `tasks/`", "skip the single end review",
        "decided D<n>", "[decided D<n>]", "example-decision-unanchored", "id, question and option"]) {
        assert.ok(prose.includes(term), file + " lacks " + term);
      }
      assert.equal(prose.includes("Decide only what research leaves open"), operatorAware, file);
      const discovery = prose.slice(prose.indexOf("Discovery comes first"));
      assert.match(discovery, /Under `--autonomous`, decide each .*?without asking a person.*?decided D<n>.*?after doctor passes.*?apply without `--autonomous`.*?The main session asks/u);
      assert.match(prose, /With `--autonomous`, apply the autonomous decision procedure to every story.*?Without `--autonomous`, use the following review/u);
      for (const term of ["other pending tokens in the first ask", "decision candidate for Contract",
        "execution supplies the value", "finish the independent rules and examples in the same story"]) {
        assert.ok(prose.includes(term), file + " lacks " + term);
      }
      // 216: the --all milestone cascade and its hand-back each carry exactly one autonomous line.
      assert.equal(prose.split("skip the single end review").length, 2, file);
      assert.equal(prose.split("id, question and option").length, 2, file);
      for (const gone of ["follow the discovery beat to decide open questions", "use the following end review",
        "list decided questions and blocked stories separately"]) assert.ok(!prose.includes(gone), file + " keeps " + gone);
      assert.doesNotMatch(prose, /<!-- slot:/u);
    }
    // 216: the Claude Code gaps, rendered from the shared command source (Codex keeps its own variant).
    for (const file of [runtimes[0], runtimes[2]]) {
      const prose = read(dir, file);
      for (const term of ["Never call `AskUserQuestion` except at the end stop, for a question that completely blocks.",
        "When `work.agents.productOwner` is `\"agent\"`, tell each `aof-product-owner` you spawn that the run is autonomous",
        "never calls `AskUserQuestion` itself", "Claude Code's auto permission mode", "`--permission-mode auto`",
        "`run $AOF_RUN_ID` in a driven session", "`session $CLAUDE_CODE_SESSION_ID <instant>` in an interactive Claude Code session"]) {
        assert.ok(prose.includes(term), file + " lacks " + term);
      }
    }
    assert.match(read(dir, ".claude/agents/aof-product-owner.md"), /says the run is autonomous.*never call `AskUserQuestion` yourself/u);
    assert.match(read(dir, ".aof/templates/work/milestone/DECISIONS.md"),
      /chat \(session \$CLAUDE_CODE_SESSION_ID <instant>\).*Taken names a real session: run \$AOF_RUN_ID in a driven session, or session \$CLAUDE_CODE_SESSION_ID <instant>/u);
    const refine = read(dir, runtimes[0]);
    for (const term of ["decide step 4 without asking", "surface, state and breakpoint",
      "canvas version and scope", '--approval "decision D<n>"', "binding checklist"]) assert.ok(refine.includes(term), term);
    assert.ok(!read(dir, ".claude/commands/aof/design-system.md").includes("decide step 4 without asking"));
    assert.match(read(dir, ".aof/templates/work/story/EXAMPLES.md"), /decided D<n>.*\[decided D<n>\].*DECISIONS.md/u);
    const hyperagent = read(repo, "packages/integration-hyperagent/assets/skills/aof-refine/SKILL.md");
    for (const term of ["--autonomous", "plan branch's DECISIONS.md", "in the pull request", "only when completely blocked"]) assert.ok(hyperagent.includes(term), term);
  },
}));
