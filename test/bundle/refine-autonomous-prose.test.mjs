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
    for (const file of runtimes) {
      const prose = read(dir, file);
      assert.equal(prose.split("Only five conditions completely block a story").length, 2, file);
      for (const term of ["operator profile", "chat and research", "Settles, Decision,", "Evidence, Why and Taken",
        "action that cannot be undone", "@uat", "by its token", "no `tasks/`", "skip the single end review",
        "decided D<n>", "[decided D<n>]", "example-decision-unanchored", "id, question and option"]) {
        assert.ok(prose.includes(term), file + " lacks " + term);
      }
      assert.equal(prose.includes("Decide only what research leaves open"), operatorAware, file);
      assert.doesNotMatch(prose, /<!-- slot:/u);
    }
    const refine = read(dir, runtimes[0]);
    for (const term of ["decide step 4 without asking", "surface, state and breakpoint",
      "canvas version and scope", '--approval "decision D<n>"', "binding checklist"]) assert.ok(refine.includes(term), term);
    assert.ok(!read(dir, ".claude/commands/aof/design-system.md").includes("decide step 4 without asking"));
    assert.match(read(dir, ".aof/templates/work/story/EXAMPLES.md"), /decided D<n>.*\[decided D<n>\].*DECISIONS.md/u);
    const hyperagent = read(repo, "packages/integration-hyperagent/assets/skills/aof-refine/SKILL.md");
    for (const term of ["--autonomous", "plan branch's DECISIONS.md", "in the pull request", "only when completely blocked"]) assert.ok(hyperagent.includes(term), term);
  },
}));
