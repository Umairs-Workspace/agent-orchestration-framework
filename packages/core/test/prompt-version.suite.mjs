// The prompt version switch (feature/prompt-version-2).
//
// A project's top-level `"version"` selects a generation of the bundle's prompts. These cases hold
// the switch to its three promises, each against the REAL loader and renderer:
//
//   1. backwards compatible — an unset key, `"1"`, and every value the resolver does not know render
//      byte-for-byte what a config with no key renders;
//   2. version 2 changes exactly what its overlay names — the four lifecycle commands' Claude Code
//      and OpenCode texts, plus the guides and helpers it adds — and nothing else;
//   3. nothing a role brief taught is lost — every rule the audit marked "move" is present in the
//      version 2 rendered set (the guides a session is told to read, or the commands).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnCliSync } from "../../../test/support/cli-spawn.mjs";
import { assets } from "./support/assets-services.mjs";
import { fileURLToPath } from "node:url";
import {
  agentModeFromConfig, sessionAgentMode, AGENT_MODE_DEFAULT, AGENT_MODE_DEFAULT_V2,
  resolvePromptVersion, promptVersionFromConfig, isKnownPromptVersion, PROMPT_VERSION_DEFAULT,
} from "@aof/contracts/agent-mode";
import { applyPromptVersion, loadBundle, readDescriptor, renderBundleOutputsWithConfig, PROMPT_OVERLAY_FILE } from "../src/work/bundle.mjs";

const RUNTIMES = ["claude", "codex", "opencode"];
const norm = (value) => String(value).replaceAll("\\", "/");
const flat = (text) => text.replace(/\s+/gu, " ");

// path -> content of everything the bundle renders for `config`, over all three runtimes.
function rendered(config = {}) {
  const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes: RUNTIMES });
  return new Map(outputs.map((output) => [norm(output.path), output.content]));
}

// What `aof project validate` reports for a config, through the real validator.
async function diagnosticsFor(config) {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-prompt-version-"));
  try {
    await mkdir(path.join(targetDir, ".aof"), { recursive: true });
    await writeFile(path.join(targetDir, ".aof", "aof.config.json"), `${JSON.stringify(config, null, 2)}\n`, "utf8");
    return await assets.configInspect.validateConfig(targetDir);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}
const codes = (diagnostics, severity) => diagnostics.filter((entry) => entry.severity === severity).map((entry) => entry.code);

const V1 = rendered({});
const V2 = rendered({ version: "2" });

const LIFECYCLE = ["build", "refine", "verify", "review"];
const ROLE_AGENTS = ["aof-architect", "aof-compliance", "aof-designer", "aof-developer", "aof-product-owner", "aof-qa", "aof-researcher", "aof-security"];
const HELPERS = ["aof-helper-light", "aof-helper-standard", "aof-judge"];
const GUIDES = [
  "delegation", "reporting-bar", "build", "structural-review", "behavioural-review", "contract", "design",
  "framing", "research", "security", "compliance", "build-milestone", "finding-triage", "design-conformance",
];

const guide = (name) => V2.get(`.aof/guides/${name}.md`);
const claudeCommand = (id) => V2.get(`.claude/commands/aof/${id}.md`);

// Every rule the audit marked "move": it lived only in a role brief, which a solo session never
// read. `where` is the version 2 file a session is told to read for it; `needle` is matched with
// whitespace collapsed, so a re-wrap of the guide does not fail the case.
const MOVED_RULES = [
  // --- the developer brief
  ["build", "**The plan is ADVISORY. The task `.feature` scenarios are the contract.**"],
  ["build", "**A plan you find wrong is reported and the build continues**"],
  ["build", "**Find the code through the graph before you grep.**"],
  ["build", "`aof graph impact <file> [<file> …]` — the DETERMINISTIC one."],
  ["build", "never treat `present: false` for a file as \"nothing depends on it\""],
  ["build", "**Prefer the Grep tool over `grep`/`rg` through Bash.**"],
  ["build", "**Reuse before you re-derive.**"],
  ["build", "Stay within your story; don't reach into another story's tasks"],
  ["build", "Commit atomically; surface deviations."],
  ["build", "An existing file you must edit belongs in both `files:` and `reads:`"],
  // --- the architect brief
  ["structural-review", "A structural assertion (\"no provider conditionals\", \"the blob is opaque\") is a FITNESS FUNCTION, not a Gherkin scenario."],
  ["structural-review", "durable principles belong in the project architecture reference"],
  ["structural-review", "**is the codebase this lands in still sound, and does this diff make it better or worse?**"],
  ["structural-review", "**Before you judge, ask what debt already lives here:** `aof work debt <the files under review>`"],
  ["structural-review", "**Route on COST, not on scope**, and the default is to fix it now"],
  ["structural-review", "**Ledger it in `TECH_DEBT.md`**"],
  ["structural-review", "**Recurring shapes get a ratchet.**"],
  ["structural-review", "**A ledger entry is four things and NOTHING else — 12 lines, hard:**"],
  ["structural-review", "Run `aof graph impact <the files under review or in the diff>`"],
  ["structural-review", "Supersede, never edit."],
  // --- the QA brief
  ["behavioural-review", "**Stay black-box.**"],
  ["behavioural-review", "the lane is on when **`work.tags.domains`** contains **`\"a11y\"`**"],
  ["behavioural-review", "reference the conformance level from **`work.ui.a11y`**"],
  ["behavioural-review", "**The `toHaveScreenshot` visual-regression locks the approved baseline**"],
  ["behavioural-review", "A bug becomes a SCENARIO tagged `@bug`"],
  ["behavioural-review", "A `@uat` item migrates down to `@manual` or `@executable` once it no longer needs a human"],
  ["contract", "**A `.feature` is a CONTRACT, not a document — keep it near the template's size.**"],
  ["contract", "a task feature past 150 is a signal you are writing prose, and one past 300 is a defect in its own right"],
  ["contract", "**Cite by reference (`ADR-008`, `DESIGN §S4.1`), never by quotation**"],
  ["contract", "**Author features with `Write`/`Edit` — NEVER a script you wrote to edit them.**"],
  ["contract", "boundaries, error codes, malformed inputs"],
  // --- the designer brief
  ["design", "**The verdict is one of exactly three** terminal values"],
  ["design", "**Judge region-by-region**"],
  ["design", "**the region it occurs in**, **the expected-vs-observed**, and **a concrete fix**"],
  ["design", "**INCONCLUSIVE is mandatory when there is no baseline.**"],
  ["design", "Capture INTENT and RATIONALE (why a radio, not a dropdown), not pixel specs"],
  ["design", "UI BEHAVIOUR (\"the form offers Telnyx\") is a task-feature outcome, NOT design."],
  ["design", "A design-gap finding resolves as a DESIGN.md rule plus (usually) a `@uat` visual-review scenario"],
  // --- the product owner brief
  ["framing", "SPEC answers objective + scope ONLY."],
  ["framing", "A story's \"so that\" must be a REAL, challengeable benefit."],
  ["framing", "Stories must be **independent** so they run in parallel"],
  // --- the researcher brief
  ["research", "Report FACTS with sources (URLs, `file:line`). For each finding, state the CONSTRAINT it imposes."],
  ["research", "The installed dependency's own types are ground truth over published docs"],
  // --- the security and compliance briefs
  ["security", "auth, secrets, tenant isolation, untrusted input, crypto"],
  ["security", "`SECURITY.md` is the threat model that *points at* those controls"],
  ["security", "encoded as arch-tests under `test/arch`"],
  ["compliance", "PII, payments, tenant data crossing a boundary"],
  ["compliance", "`COMPLIANCE.md` is a map, not a copy of any implementation"],
  // --- the reporting bar five briefs each carried
  ["reporting-bar", "Report a finding only when you are **more than 80% confident it is real**."],
  ["reporting-bar", "A clean review is a valid review"],
  ["reporting-bar", "You can state a concrete failure mode as input → state → outcome."],
  ["reporting-bar", "**Important** (real, non-blocking defect), or **Nit** (style/preference). Report at most five Nits"],
  ["reporting-bar", "**A deviation from the story's build plan is not a finding.**"],
  ["reporting-bar", "Do not flag framework/harness error handling already performed upstream"],
  ["reporting-bar", "**Report findings UNNUMBERED**"],
  // --- cross-assistant delegation, which only the developer and researcher briefs stated
  ["delegation", "It is GATED by the operator toggle `work.agents.delegation` (default **off**)."],
  ["delegation", "through the **codex-implementation** skill"],
  ["delegation", "through the **codex-computer-use** skill"],
];

// What version 2 `build` relocated to a guide: each sentence is in the version 1 command, and
// must be in the guide the version 2 command points at.
const RELOCATED = [
  ["build-milestone", "**The whole milestone — every story, never one slice.**"],
  ["build-milestone", "**Never ask it unscoped**"],
  ["build-milestone", "**Do not recompute or widen `wave`.**"],
  ["build-milestone", "**Still do not infer concurrency from prose.**"],
  ["build-milestone", "**Scope every walk to the span, never to the milestone.**"],
  ["build-milestone", "**Mint no MILESTONE run. Do not move the MILESTONE's status, and never accept it.**"],
  ["finding-triage", "Put each surviving finding to these **five ordered questions** and take the first answer"],
  ["finding-triage", "**The loop creates NO item.**"],
  ["finding-triage", "**Allocate no finding id and print no `@finding-<id>` tag.**"],
  ["design-conformance", "**Renderability precondition — evaluated BEFORE any render is attempted"],
  ["design-conformance", "**Playwright stays off the dependency list.**"],
  ["design-conformance", "the `390` / `768` / `1280` default"],
];

export const promptVersionTests = [
  ...RUNTIMES.map(runtime => ({
    name: `230/07 E1–E3, E5, E7–E8 · ${runtime} keeps one owner across milestone, direct and driven builds`,
    run() {
      const build = flat(V2.get(runtime === "codex" ? ".agents/skills/aof-build/procedure.md" : `.${runtime}/commands/aof/build.md`));
      const walk = flat(guide("build-milestone"));
      const delegation = flat(guide("delegation"));
      const route = [build, walk, delegation, flat(guide("build"))];
      if (runtime === "codex") {
        const skill = V2.get(".agents/skills/aof-build/SKILL.md");
        assert.match(skill, /procedure\.md/u);
        assert.match(skill, /workflow-contract-v2\.md/u);
        const contract = flat(V2.get(".codex/aof/workflows/workflow-contract-v2.md"));
        assert.match(contract, /One member keeps one build owner in the assigned checkout/u);
        assert.match(contract, /may delegate independent parts under `\.aof\/guides\/delegation\.md` without dispatching the story/u);
        assert.match(build, /interactive lenses here and label them \*\*inline self-review\*\*/u);
        assert.match(contract, /independent review by opening a fresh Codex session for its captured change/u);
        route.push(flat(skill), contract);
      }
      for (const name of ["build", "build-milestone", "delegation"]) {
        assert.ok(build.includes(`.aof/guides/${name}.md`), `${runtime} loads ${name}`);
      }
      // A prohibition anywhere along the installed route can undo permission in another guide.
      for (const text of route) {
        assert.doesNotMatch(text, /never start a helper for a wave of one|dispatch no worktree, start no helper/iu);
        assert.doesNotMatch(text, /exactly one member runs inline|one member or solo runs inline|for each selected member, `aof work dispatch/iu);
        assert.doesNotMatch(text, /helpers that write code in parallel never share a tree|you may hand the build, or an independent part/iu);
      }
      for (const instruction of [
        "In orchestrated mode you may delegate independent parts of this story",
        "even on a direct build or a wave of one",
        "`work.agents.mode` governs, and `--solo` or `--orchestrated` overrides it",
        "`work.loop.agents.build.mode` when set, else `work.agents.mode`, else the default",
        "In solo mode start no helper",
        "the shell settles its own run",
        "This session integrates the work and runs the tests below itself before ticking any task",
        "Explain why you delegated or worked inline",
        "tier and assignment of each helper that actually ran",
        "Implementation help never counts as independent review",
      ]) assert.ok(build.includes(instruction), `${runtime} build: ${instruction}`);
      assert.match(walk, /One member stays in the current checkout\.\*\* Keep one story run\./u);
      assert.match(walk, /Do not dispatch a worktree, start another builder for the story or write a dispatch record/u);
      assert.match(walk, /may use helpers for independent work within that story under `delegation\.md`/u);
      assert.match(walk, /Leave held stories untouched until the next wave/u);
      assert.match(walk, /Re-run `aof work next <NN> --through-review --json` after the selected wave closes/u);
      assert.match(walk, /EMPTY `wave` dispatches nothing and starts nothing/u);
      assert.match(walk, /Report the held members as held/u);
      assert.match(walk, /take up to `bound` members of `wave` — \*\*and never more than three/u);
      assert.match(walk, /two or more members MAY be dispatched/u);
      assert.match(walk, /5\. \*\*Only for parallel story dispatch/u);
      assert.match(walk, /`AOF_RUN_ID` set, the loop owns story scheduling, worktree allocation and run settlement/u);
      assert.match(walk, /Work in the assigned checkout\. The effective mode still governs helpers within that story/u);
      assert.match(delegation, /helper can write tests against a settled interface while you implement it in separate files/u);
      assert.match(delegation, /delegate a broad read-only search for callers within the story's declared context/u);
      assert.match(delegation, /same criteria for direct, milestone and loop builds/u);
      assert.match(delegation, /`AOF_RUN_ID` is set, the loop owns story scheduling, worktree allocation and run settlement/u);
      assert.match(delegation, /Stay in the assigned checkout\. An orchestrated session may still use helpers inside its story/u);
    },
  })),
  { name: "230/07 E4–E5 · apply mode, remaining capacity and independence before each assignment", run() {
    const config = { version: "2", work: { agents: { mode: "orchestrated" }, loop: { agents: { build: { mode: "solo" } } } } };
    assert.equal(agentModeFromConfig({ config }), "orchestrated");
    assert.equal(sessionAgentMode({ config }, "build"), "solo");
    const delegation = flat(guide("delegation"));
    assert.match(delegation, /In solo mode start no helpers, even for read-only searches/u);
    assert.match(delegation, /`bound` from `aof work dispatch --list --json` and subtract all active helpers, including searches/u);
    assert.match(delegation, /At capacity, wait for a slot or work inline/u);
    assert.match(delegation, /unresolved return type, keep that work inline until the decision is settled/u);
    assert.match(delegation, /story's `files:` in the current checkout, including your own share\. Serialise edits to the same file/u);
    assert.match(delegation, /Keep small changes such as a spelling fix inline/u);
  } },
  { name: "230/07 E6 · a task name or model pin is no evidence of a Codex launch", run() {
    const delegation = flat(guide("delegation"));
    assert.match(delegation, /only task names, work inline\. Explain that named profiles are unavailable and claim no helper launch/u);
    assert.match(delegation, /a model pin in TOML does not prove which model ran/u);
    assert.match(delegation, /launch record that identifies the selected profile and model/u);
  } },
  { name: "230/07 E7 · the owner verifies work and stops on a failed rerun", run() {
    const delegation = flat(guide("delegation"));
    assert.match(delegation, /every `aof work status` move,.+?are written here, never by a helper/u);
    assert.match(delegation, /This session integrates the work and re-runs the tests itself/u);
    assert.match(delegation, /If a check fails, leave the task unchecked and stop before review until it passes/u);
  } },
  { name: "230/04 F-02 and 230/06 E10 · a second update leaves the marked decision workflow and handoff unchanged", async run() {
    for (const runtime of ["claude", "codex"]) {
      const root = await mkdtemp(path.join(os.tmpdir(), "aof-decision-handoff-"));
      const cwd = path.join(root, "project");
      const cli = fileURLToPath(new URL("../bin/aof.mjs", import.meta.url));
      const run = (...args) => {
        const result = spawnCliSync(process.execPath, [cli, "work", ...args, "--json"], {
          cwd, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: path.join(root, "home") },
        });
        assert.equal(result.status, 0, result.stderr || result.stdout);
        return JSON.parse(result.stdout);
      };
      try {
        await mkdir(cwd);
        run("init", "--runtime", runtime);
        const workflow = `.${runtime}/aof/workflows/decision-review.md`;
        const installed = await readFile(path.join(cwd, workflow), "utf8");
        assert.match(installed, /^<!-- aof-generated: bundle -->$/mu);
        assert.equal(installed.match(/aof-generated:/gu).length, 1);
        const config = path.join(cwd, ".aof/aof.config.json");
        const initial = JSON.parse(await readFile(config, "utf8").catch(error => {
          if (error.code === "ENOENT") return "{}";
          throw error;
        }));
        for (const version of ["1", "2"]) {
          await writeFile(config, JSON.stringify({ ...initial, version }));
          run("update");
          const files = rendered({ ...initial, version });
          assert.equal(await readFile(path.join(cwd, workflow), "utf8"), installed);
          const second = run("update").summary;
          assert.equal(second.created + second.updated + second.deleted + second["drift-warning"], 0);
          assert.equal(await readFile(path.join(cwd, workflow), "utf8"), installed);
          for (const command of ["build", "refine"]) {
            const file = runtime === "codex" ? ".agents/skills/aof-" + command + "/procedure.md" : ".claude/commands/aof/" + command + ".md";
            assert.equal(await readFile(path.join(cwd, file), "utf8"), files.get(file));
          }
        }
      } finally { await rm(root, { recursive: true, force: true }); }
    }
  } },
  { name: "230/06 E10 · both installed prompt versions agree on checkpoints, purpose and answers", run() {
    for (const version of ["1", "2"]) {
      const files = rendered({ version });
      const again = rendered({ version });
      for (const command of ["refine", "build", "verify"]) {
        for (const key of [".agents/skills/aof-" + command + "/procedure.md", ".claude/commands/aof/" + command + ".md"]) {
          const body = files.get(key);
          assert.equal(again.get(key), body);
          assert.match(body, /Stage:\*\* refine.*Stage:\*\* build.*Stage:\*\* verify/su);
          assert.ok(body.includes("aof work drive decision-review <owner>"));
          if (command === "verify") continue;
          assert.ok(body.includes("--skip-decision-review") && body.includes("aof work answer"));
          if (command === "build") assert.ok(body.includes(`--brief '{"phase":"build"}'`));
          else assert.ok(body.includes("--checkpoint") && body.includes("aof work resume"));
        }
      }
    }
  } },
  { name: "230/04 E1 · both installed prompt generations carry the standalone decision lens", run() {
    for (const version of ["1", "2"]) {
      const outputs = rendered({ version });
      for (const runtime of ["claude", "codex"]) {
        const lens = flat(outputs.get("." + runtime + "/aof/workflows/decision-review.md"));
        for (const term of ["purpose", "history", "library", "second client", "special cases", "owns each dependency",
          "above 80 percent", "decision ID", "consumer or owner", "concrete consequence", "uncertain question", "clean review"]) {
          assert.ok(lens.includes(term), term);
        }
        assert.doesNotMatch(lens, /guides\/|reporting-bar\.md/u);
      }
    }
  } },
  {
    name: "prompt-version: only 2 and \"2\" resolve to version 2; unset and every other value resolve to version 1",
    run: () => {
      assert.equal(PROMPT_VERSION_DEFAULT, 1);
      for (const value of [2, "2"]) assert.equal(resolvePromptVersion(value), 2, `${JSON.stringify(value)} is version 2`);
      for (const value of [undefined, null, 1, "1", "", "v2", " 2", "2 ", 2.5, "3", 3, true, {}, []]) {
        assert.equal(resolvePromptVersion(value), 1, `${JSON.stringify(value)} is version 1`);
      }
      assert.equal(promptVersionFromConfig({ version: "2" }), 2);
      for (const config of [undefined, null, {}, [], "2", { work: { version: "2" } }]) {
        assert.equal(promptVersionFromConfig(config), 1, `${JSON.stringify(config)} selects version 1`);
      }
      for (const value of [undefined, 1, "1", 2, "2"]) assert.equal(isKnownPromptVersion(value), true);
      for (const value of ["v2", 3, "", null]) assert.equal(isKnownPromptVersion(value), false);
    },
  },
  {
    name: "prompt-version: version 1 hands back the very descriptor it was given, so no reader of the default is touched",
    run: () => {
      const descriptor = readDescriptor();
      assert.equal(applyPromptVersion(descriptor, {}), descriptor);
      assert.equal(applyPromptVersion(descriptor, { version: "1" }), descriptor);
      assert.equal(applyPromptVersion(descriptor, { version: "v2" }), descriptor);
      assert.equal(applyPromptVersion(descriptor), descriptor);
    },
  },
  {
    name: "prompt-version: an unset key, \"1\" and an unknown value all render byte-for-byte the same set",
    run: () => {
      for (const config of [{ version: "1" }, { version: 1 }, { version: "v2" }, { version: null }, { name: "x" }]) {
        const other = rendered(config);
        assert.deepEqual([...other.keys()], [...V1.keys()], `${JSON.stringify(config)} renders the same paths`);
        for (const [path, content] of V1) assert.equal(other.get(path), content, `${path} is unchanged under ${JSON.stringify(config)}`);
      }
    },
  },
  {
    name: "227/00 the installed Codex procedures preserve their guides, gate ownership and review routing",
    run() {
      const procedure = command => V2.get(`.agents/skills/aof-${command}/procedure.md`);
      const contract = V2.get(".codex/aof/workflows/workflow-contract-v2.md");
      for (const [cmd, guides] of Object.entries({
        refine: ["framing", "research", "security", "compliance", "contract"],
        build: ["build", "build-milestone", "reporting-bar"],
        review: ["structural-review", "behavioural-review", "reporting-bar"],
        verify: ["design-conformance", "design"],
      })) {
        for (const name of guides) {
          assert.ok(procedure(cmd).includes(`${name}.md`), `${cmd} points to ${name}`);
          assert.ok(V2.has(`.aof/guides/${name}.md`));
        }
      }
      for (const needle of ["--solo", "zero helpers", "question token", "recorded answer", "independent", "fresh Codex session"]) assert.ok(contract.includes(needle), needle);
      for (const needle of ["<gate_ladder>", "AOF_LOOP_CODE_REVIEW=1", "in-progress", "inline self-review"]) assert.ok(procedure("build").includes(needle), needle);
      for (const needle of [".agents/skills/aof-build/procedure.md", "inline self-review", "AOF_REVIEW_RESULT", "changeId", "reviewRunId"]) assert.ok(procedure("review").includes(needle), needle);
      for (const needle of ["@executable", "@manual", "@uat", "code-review-missing", "--skip-code-review", "inline self-review"]) assert.ok(procedure("verify").includes(needle), needle);
      assert.doesNotMatch(procedure("review"), /\.codex\/skills|aof-judge|aof-qa/u);
    },
  },
  {
    name: "227/00 switching an installed Codex project to version 2 and back preserves its managed bytes and operator files",
    async run() {
      const root = await mkdtemp(path.join(os.tmpdir(), "aof-codex-switch-"));
      const cwd = path.join(root, "project");
      const cli = fileURLToPath(new URL("../bin/aof.mjs", import.meta.url));
      const config = path.join(cwd, ".aof/aof.config.json");
      const run = (...args) => {
        const result = spawnCliSync(process.execPath, [cli, "work", ...args, "--json"], {
          cwd, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: path.join(root, "home") },
        });
        assert.equal(result.status, 0, result.stderr || result.stdout);
      };
      const snapshot = async () => {
        const files = new Map();
        for (const dir of [".agents/skills", ".codex/agents", ".codex/aof/workflows", ".aof/guides"]) {
          const entries = await readdir(path.join(cwd, dir), { recursive: true, withFileTypes: true }).catch(error => {
            if (error.code === "ENOENT") return [];
            throw error;
          });
          for (const entry of entries.filter(entry => entry.isFile())) {
            const file = path.join(entry.parentPath, entry.name);
            files.set(norm(path.relative(cwd, file)), await readFile(file, "utf8"));
          }
        }
        return files;
      };
      try {
        await mkdir(cwd);
        run("init", "--runtime", "codex");
        await writeFile(path.join(cwd, ".agents/skills/aof-review/operator-note.md"), "operator note");
        const legacy = await snapshot();
        const initial = JSON.parse(await readFile(config, "utf8").catch(error => {
          if (error.code === "ENOENT") return "{}";
          throw error;
        }));
        await writeFile(config, JSON.stringify({ ...initial, version: 2 }));
        run("update");
        const current = await snapshot();
        assert.match(current.get(".codex/aof/workflows/decision-review.md"), /second client/u);
        const changed = [...legacy].filter(([file, text]) => current.get(file) !== text).map(([file]) => file);
        assert.deepEqual(changed.sort(), LIFECYCLE.flatMap(cmd => ["SKILL.md", "procedure.md"].map(file => `.agents/skills/aof-${cmd}/${file}`)).sort());
        assert.ok(current.get(".codex/aof/workflows/workflow-contract-v2.md").includes("inline self-review"));
        await writeFile(config, JSON.stringify({ ...initial, version: "1" }));
        run("update");
        assert.deepEqual(await snapshot(), legacy);
      } finally { await rm(root, { recursive: true, force: true }); }
    },
  },
  {
    name: "prompt-version: version 2 removes nothing, and changes only the four lifecycle commands on all three runtimes",
    run: () => {
      for (const path of V1.keys()) assert.ok(V2.has(path), `${path} is still rendered at version 2`);
      const changed = [...V1.keys()].filter((path) => V2.get(path) !== V1.get(path)).sort();
      const expected = LIFECYCLE.flatMap((id) => [`.claude/commands/aof/${id}.md`, `.opencode/commands/aof/${id}.md`, `.agents/skills/aof-${id}/SKILL.md`, `.agents/skills/aof-${id}/procedure.md`]).sort();
      assert.deepEqual(changed, expected);
      // The role agents stay installed until every command that names one has a version 2 text.
      for (const role of ROLE_AGENTS) assert.equal(V2.get(`.claude/agents/${role}.md`), V1.get(`.claude/agents/${role}.md`), `${role} is unchanged`);
    },
  },
  {
    name: "prompt-version: version 2 adds exactly the guides and the three tier helpers, on every runtime",
    run: () => {
      const added = [...V2.keys()].filter((path) => !V1.has(path)).sort();
      const expected = [
        ".codex/aof/workflows/workflow-contract-v2.md",
        ...GUIDES.map((name) => `.aof/guides/${name}.md`),
        ...HELPERS.flatMap((id) => [`.claude/agents/${id}.md`, `.opencode/agents/${id}.md`, ...(id === "aof-judge" ? [] : [`.codex/agents/${id}.toml`])]),
      ].sort();
      assert.deepEqual(added, expected);
    },
  },
  {
    name: "prompt-version: the judge is read-only on every runtime, and the build helpers are not",
    run: () => {
      assert.ok(!V2.has(".codex/agents/aof-judge.toml"), "do not ship a judge where its tool boundary is not rendered");
      assert.match(V2.get(".claude/agents/aof-judge.md"), /^tools: Read, Grep, Glob$/mu);
      assert.match(V2.get(".claude/agents/aof-helper-standard.md"), /^tools: Read, Grep, Glob, Bash, Edit, Write$/mu);
      const opencode = V2.get(".opencode/agents/aof-judge.md");
      assert.match(opencode, /"\*": deny/u);
      for (const tool of ["bash", "edit", "write"]) assert.doesNotMatch(opencode, new RegExp(`^\\s+${tool}: allow$`, "mu"), `the OpenCode judge is not allowed ${tool}`);
      for (const tool of ["read", "grep", "glob"]) assert.match(opencode, new RegExp(`^\\s+${tool}: allow$`, "mu"));
    },
  },
  {
    name: "prompt-version: a tier helper takes its model from work.agents.models, keyed by its name",
    run: () => {
      assert.match(V2.get(".claude/agents/aof-helper-light.md"), /^model: haiku$/mu);
      assert.match(V2.get(".claude/agents/aof-helper-standard.md"), /^model: sonnet$/mu);
      assert.match(V2.get(".claude/agents/aof-judge.md"), /^model: inherit$/mu);
      const pinned = rendered({ version: "2", work: { agents: { models: { "aof-helper-light": "sonnet", "aof-judge": "opus" } } } });
      assert.match(pinned.get(".claude/agents/aof-helper-light.md"), /^model: sonnet$/mu);
      assert.match(pinned.get(".claude/agents/aof-judge.md"), /^model: opus$/mu);
      assert.match(pinned.get(".claude/agents/aof-helper-standard.md"), /^model: sonnet$/mu);
    },
  },
  {
    name: "prompt-version: every rule the role briefs alone carried is in the guide version 2 points a session at",
    run: () => {
      const missing = MOVED_RULES.filter(([where, needle]) => !flat(guide(where) ?? "").includes(flat(needle)));
      assert.deepEqual(missing, [], "each moved rule is present in its guide");
    },
  },
  {
    name: "prompt-version: what version 2 continue relocated is in the version 1 command and in the guide it now names",
    run: () => {
      const v1 = flat(V1.get(".claude/commands/aof/build.md"));
      const v2 = claudeCommand("build");
      for (const [where, needle] of RELOCATED) {
        assert.ok(v1.includes(flat(needle)), `version 1 continue states: ${needle}`);
        assert.ok(flat(guide(where)).includes(flat(needle)), `${where}.md states: ${needle}`);
        assert.ok(v2.includes(`.aof/guides/${where}.md`), `version 2 continue points at ${where}.md`);
      }
    },
  },
  {
    name: "prompt-version: every guide a version 2 command or guide names is installed, and every installed guide is named",
    run: () => {
      const texts = [...LIFECYCLE.map(claudeCommand), ...GUIDES.map(guide), ...HELPERS.map((id) => V2.get(`.claude/agents/${id}.md`))];
      const named = new Set(texts.flatMap((text) => [...text.matchAll(/\.aof\/guides\/([a-z-]+)\.md/gu)].map((match) => match[1])));
      for (const name of named) assert.ok(GUIDES.includes(name), `.aof/guides/${name}.md is named and must be installed`);
      // A guide beside another is named by its bare file name ("`build.md`, beside this file").
      const bare = new Set(texts.flatMap((text) => [...text.matchAll(/`([a-z-]+)\.md`/gu)].map((match) => match[1])));
      for (const name of GUIDES) assert.ok(named.has(name) || bare.has(name), `${name}.md is named by a command, a guide or a helper`);
    },
  },
  {
    name: "prompt-version: the version 2 lifecycle commands start no role agent and leave no slot marker behind",
    run: () => {
      for (const id of LIFECYCLE) {
        for (const runtime of ["claude", "opencode"]) {
          const text = V2.get(`.${runtime}/commands/aof/${id}.md`);
          for (const role of ROLE_AGENTS) assert.ok(!text.includes(role), `${runtime} ${id} names no ${role}`);
          assert.ok(!text.includes("<!-- slot:"), `${runtime} ${id} carries no slot marker`);
          assert.ok(!text.includes("play every role"), `${runtime} ${id} no longer tells a solo session to play every role`);
        }
      }
      for (const name of GUIDES) for (const role of ROLE_AGENTS) assert.ok(!guide(name).includes(role), `${name}.md names no ${role}`);
    },
  },
  {
    name: "prompt-version: version 2 states the delegation rules once, and the commands that delegate point at them",
    run: () => {
      const delegation = flat(guide("delegation"));
      for (const needle of [
        "**Only this session writes the record.**",
        "**Within a story, parallel writers must own disjoint files.**",
        "**Hand over a path and an anchor, never an inlined file.**",
        "**A helper's report is a claim, not evidence.**",
        "**A helper that judges does not also fix.**",
        "**A session the loop drives never fans out across stories.**",
        "**Pick the lowest tier that fits the work.**",
        "**Judging never goes below this session's own model.**",
        "**Escalate once.**",
      ]) assert.ok(delegation.includes(needle), `delegation.md states ${needle}`);
      for (const id of LIFECYCLE) assert.ok(claudeCommand(id).includes(".aof/guides/delegation.md"), `${id} points at delegation.md`);
      for (const id of ["build", "refine", "review"]) {
        assert.match(flat(claudeCommand(id)), /`orchestrated`|resolves to orchestrated/u, `${id} names the orchestrated default`);
      }
    },
  },
  {
    name: "prompt-version: refine asks the security and compliance questions outright, and continue reviews with those lenses",
    run: () => {
      const refine = flat(claudeCommand("refine"));
      assert.ok(refine.includes("**Ask the two conditional questions here, every time"), "refine asks them at Decide");
      assert.ok(refine.includes(".aof/guides/security.md") && refine.includes(".aof/guides/compliance.md"));
      assert.ok(refine.includes("the absence of the document IS the decision"));
      const review = flat(claudeCommand("build"));
      assert.ok(review.includes("when the item's milestone carries a `SECURITY.md` or a `COMPLIANCE.md`"));
      assert.ok(review.includes("**Every lens reports against `.aof/guides/reporting-bar.md`**"));
    },
  },
  {
    name: "prompt-version: a typed milestone continue runs at most three stories at once and names the loop for more",
    run: () => {
      const walk = flat(guide("build-milestone"));
      assert.ok(walk.includes("**and never more than three at once in one session, whatever the bound says**"));
      assert.ok(walk.includes("**Never run more than three stories at once from one session**"));
      assert.ok(walk.includes("`aof work loop <NN>`") && walk.includes("`aof:build <NN>/<MM-PP>`"));
      assert.ok(walk.includes("**A session the loop drives never fans out across stories.**"));
    },
  },
  {
    name: "prompt-version: the gates, bounds and regions version 1 continue names survive in version 2",
    run: () => {
      const v2 = claudeCommand("build");
      for (const region of ["<gate_ladder>", "<build_terminator>", "<review_rounds>", "<delta_review>", "<stall_detection>", "<read_depth>", "<progress_tracking>", "<review_lanes>", "<finding_triage>"]) {
        assert.ok(v2.includes(region), `version 2 continue keeps ${region}`);
      }
      for (const needle of [
        "`aof work validate <ref>`", "`aof work doctor <ref>`", "`work.loop.buildNoProgressRounds`", "`work.loop.reviewRounds`",
        "`aof work run-start <ref> --brief '{\"phase\":\"build\"}' --json`", "`aof work run-complete <ref> --outcome done`", "`aof work status <ref> in-review`",
        "`aof memory record-recall <ref> --input <observation file>`", "Never run `aof test --all` in story work",
      ]) assert.ok(v2.includes(needle), `version 2 continue keeps ${needle}`);
    },
  },
  {
    // 225/00 finding 1: the version 2 texts were written before 222 merged, and lost its code review.
    // The version 1 pins (bundle-runtime-variants 222/01, story-context-contract E9) read only version 1.
    name: "prompt-version: version 2 verify, review and continue keep milestone 222's code review on all three runtimes",
    run: () => {
      for (const runtime of [".claude", ".opencode"]) {
        const text = (id) => flat(V2.get(`${runtime}/commands/aof/${id}.md`));
        const verify = text("verify");
        // OpenCode renders no argument line; Codex's comes from this text and is held by the case above.
        if (runtime === ".claude") assert.match(V2.get(".claude/commands/aof/verify.md"), /^argument-hint: "[^"\n]*\[--skip-code-review <reason>\]/mu, "claude verify takes the skip flag");
        for (const needle of ["`code-review-missing`", "`code-review-skip-scope`", "`aof work status <story> done --skip-code-review \"<reason>\"`",
          "**Never pass `--skip-code-review` yourself**"]) assert.ok(verify.includes(needle), `${runtime} verify: ${needle}`);
        const review = text("review");
        for (const obligation of [/<loop_owned>/u, /## REVIEW PASS/u, /\$AOF_REVIEW_RESULT/u, /Move no status/u, /Edit nothing/u,
          /never starts `aof:build`/u, /locked-contract-violation/u, /"reviewRunId"/u,
          /`aof work status <ref> in-review --reviewed clean` \(`--reviewed findings` when Important findings or Nits were reported\)/u,
        ]) assert.match(review, obligation, `${runtime} review: ${obligation}`);
        assert.ok(text("build").includes("the session carries `AOF_LOOP_CODE_REVIEW=1`), leave the story `in-progress`"),
          `${runtime} continue leaves the status move to a loop with code review on`);
      }
    },
  },
  {
    name: "prompt-version: the default agent mode is solo at version 1 and orchestrated at version 2; an explicit mode always wins",
    run: () => {
      assert.equal(AGENT_MODE_DEFAULT, "solo");
      assert.equal(AGENT_MODE_DEFAULT_V2, "orchestrated");
      assert.equal(agentModeFromConfig({ config: {} }), "solo");
      assert.equal(agentModeFromConfig({ config: { version: "1" } }), "solo");
      assert.equal(agentModeFromConfig({ config: { version: "2" } }), "orchestrated");
      assert.equal(agentModeFromConfig({ config: { version: "2", work: { agents: { mode: "solo" } } } }), "solo");
      assert.equal(agentModeFromConfig({ config: { work: { agents: { mode: "orchestrated" } } } }), "orchestrated");
      assert.equal(agentModeFromConfig({ config: { version: "2", work: { agents: { mode: "nonsense" } } } }), "orchestrated");
      assert.equal(agentModeFromConfig(undefined), "solo");
      // A loop-driven phase follows its own key first, then the same chain.
      assert.equal(sessionAgentMode({ config: { version: "2" } }, "build"), "orchestrated");
      assert.equal(sessionAgentMode({ config: { version: "2", work: { loop: { agents: { build: { mode: "solo" } } } } } }, "build"), "solo");
      assert.equal(sessionAgentMode({ config: {} }, "refine"), "solo");
      assert.equal(sessionAgentMode({ config: { version: "2" } }, "verify"), null);
    },
  },
  {
    name: "prompt-version: validate accepts the known spellings and reports any other value, which would render as version 1",
    run: async () => {
      for (const version of ["1", "2", 1, 2]) {
        assert.ok(!codes(await diagnosticsFor({ name: "p", resources: [], version }), "error").includes("unknown-prompt-version"), `${JSON.stringify(version)} is accepted`);
      }
      assert.ok(!codes(await diagnosticsFor({ name: "p", resources: [] }), "error").includes("unknown-prompt-version"), "an unset key is accepted");
      for (const version of ["v2", 3, "", null, true]) {
        const diagnostics = await diagnosticsFor({ name: "p", resources: [], version });
        const found = diagnostics.find((entry) => entry.code === "unknown-prompt-version");
        assert.ok(found, `${JSON.stringify(version)} is reported`);
        assert.equal(found.severity, "error");
        assert.equal(found.path, "version");
      }
    },
  },
  {
    name: "prompt-version: a tier helper is a valid model-map key at version 2 and an unknown role at version 1",
    run: async () => {
      const models = { "aof-helper-light": "haiku", "aof-judge": "opus" };
      const v2 = await diagnosticsFor({ name: "p", resources: [], version: "2", work: { agents: { models } } });
      assert.ok(!codes(v2, "error").includes("model-map-unknown-role"), "version 2 knows the helpers");
      // Version 2's default mode is orchestrated, so the map is not reported inert.
      assert.ok(!codes(v2, "info").includes("model-map-inert-under-solo"));
      const v1 = await diagnosticsFor({ name: "p", resources: [], work: { agents: { models } } });
      assert.equal(codes(v1, "error").filter((code) => code === "model-map-unknown-role").length, 2, "version 1 has no such role");
      // The version held for one validation does not leak into the next.
      const after = await diagnosticsFor({ name: "p", resources: [], work: { agents: { models: { "aof-architect": "opus" } } } });
      assert.ok(codes(after, "info").includes("model-map-inert-under-solo"), "a later version 1 config is still solo by default");
      const solo = await diagnosticsFor({ name: "p", resources: [], version: "2", work: { agents: { mode: "solo", models } } });
      assert.ok(codes(solo, "info").includes("model-map-inert-under-solo"), "an explicit solo at version 2 is still reported inert");
    },
  },
  {
    name: "prompt-version: an overlay that cannot mean what it says is refused at load, by name",
    run: () => {
      const descriptor = readDescriptor();
      const refused = (overlay, pattern) => assert.throws(
        () => applyPromptVersion(descriptor, { version: "2" }, { readOverlay: () => overlay }),
        (error) => error.message.includes(PROMPT_OVERLAY_FILE) && pattern.test(error.message),
      );
      refused({ remove: ["command:no-such"] }, /remove names "command:no-such", which no bundle member declares/u);
      refused({ replace: [{ id: "no-such", kind: "command" }] }, /replace names "command:no-such"/u);
      refused({ add: [{ id: "build", kind: "command" }] }, /add names "command:build", which is already declared/u);
      refused({ remove: ["command:build"], replace: [{ id: "build", kind: "command" }] }, /"command:build" is named more than once/u);
      // An empty overlay is version 1's members under version 2's name; it is not a refusal.
      const same = applyPromptVersion(descriptor, { version: 2 }, { readOverlay: () => ({}) });
      assert.deepEqual(same.members, descriptor.members);
      assert.equal(same.promptVersion, 2);
      // remove drops the member, replace keeps its position, add appends.
      const edited = applyPromptVersion(descriptor, { version: 2 }, { readOverlay: () => ({
        remove: ["agent:aof-researcher"],
        replace: [{ id: "build", kind: "command", file: "x.md" }],
        add: [{ id: "extra", kind: "asset", file: "x", target: "x" }],
      }) });
      assert.ok(!edited.members.some((member) => member.id === "aof-researcher"));
      const before = descriptor.members.filter((member) => member.id !== "aof-researcher").findIndex((member) => member.kind === "command" && member.id === "build");
      assert.equal(edited.members[before].file, "x.md");
      assert.equal(edited.members.at(-1).id, "extra");
      assert.equal(descriptor.members.some((member) => member.id === "aof-researcher"), true, "the base descriptor is not mutated");
    },
  },
  {
    name: "prompt-version: the shipped overlay replaces and adds only; it removes no member yet",
    run: () => {
      const overlay = JSON.parse(readFileSync(fileURLToPath(new URL(`../../acd/assets/${PROMPT_OVERLAY_FILE}`, import.meta.url)), "utf8"));
      assert.deepEqual(overlay.remove, []);
      assert.deepEqual(overlay.replace.map((member) => `${member.kind}:${member.id}`), LIFECYCLE.map((id) => `command:${id}`));
      for (const member of overlay.replace) assert.equal(member.file, `v2/commands/${member.id}.md`);
      for (const member of [...overlay.replace, ...overlay.add]) assert.ok(String(member.file).startsWith("v2/"), `${member.id} reads from v2/`);
    },
  },
  ...narrowedKeyTests(),
];

// 225/05 — `agent-key-narrowed`: at version 2 validate names what a role-steering key lost and what it
// still reaches. The command lists asserted by name are the ones the example map read from today's
// render; E9 is what holds the derivation to the render itself.
function narrowedKeyTests() {
  const PO = "work.agents.productOwner";
  const narrowed = (diagnostics, at) => diagnostics.filter((entry) => entry.code === "agent-key-narrowed" && (at === undefined || entry.path === at));
  const one = (diagnostics, at) => {
    const found = narrowed(diagnostics, at);
    assert.equal(found.length, 1, `one agent-key-narrowed warning at ${at}`);
    assert.equal(found[0].severity, "warning");
    return found[0];
  };
  const project = (fields, agents) => ({ name: "p", resources: [], ...fields, work: { agents } });
  const v2 = (agents, runtimes = ["claude"]) => project({ version: "2", runtimes }, agents);
  // A path's value, set as nested keys: work.agents.models.aof-qa -> { models: { "aof-qa": value } }.
  const agentsAt = (keyPath, value) => {
    const parts = keyPath.split(".").slice(2);
    return parts.reduceRight((inner, part) => ({ [part]: inner }), value);
  };
  const says = (entry, lost, still) => {
    assert.deepEqual(entry.lost, lost);
    assert.deepEqual(entry.still, still);
    for (const id of [...lost, ...still]) assert.ok(entry.message.includes(id), `the message names ${id}: ${entry.message}`);
  };
  const STILL_READ_PO = ["add-milestone", "add-story", "insert-milestone", "insert-story", "shatter"];

  // An independent scan: which command or skill, by its rendered path, names `needle`.
  const reachByPath = (config, runtimes, needle) => {
    const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes });
    const ids = new Set();
    for (const output of outputs) {
      const at = norm(output.path).match(/^\.(?:claude|opencode)\/(?:commands\/(?:[^/]+\/)?([^/]+)\.md|skills\/([^/]+)\/)/u);
      if (at && output.content.includes(needle)) ids.add(at[1] ?? at[2]);
    }
    return ids;
  };

  return [
    {
      name: "225/05 E1/E3: productOwner at version 2 is reported whatever its value: refine lost it, five commands still read it",
      run: async () => {
        for (const value of ["agent", "inline"]) {
          const entry = one(await diagnosticsFor(v2({ productOwner: value })), PO);
          says(entry, ["refine"], STILL_READ_PO);
          assert.match(entry.message, /refine no longer reads work\.agents\.productOwner/u);
          assert.match(entry.message, /still read by add-milestone, add-story, insert-milestone, insert-story and shatter/u);
        }
      },
    },
    {
      name: "225/05 E2/E4: productOwner is not reported at version 1, and solo does not silence it at version 2",
      run: async () => {
        assert.deepEqual(narrowed(await diagnosticsFor(project({ runtimes: ["claude"] }, { productOwner: "agent" }))), []);
        says(one(await diagnosticsFor(v2({ mode: "solo", productOwner: "agent" })), PO), ["refine"], STILL_READ_PO);
      },
    },
    {
      name: "225/05 E5-E8: a role-keyed model or effort entry names the commands that lost it and the ones it still reaches",
      run: async () => {
        says(one(await diagnosticsFor(v2({ models: { "aof-architect": "opus" } })), "work.agents.models.aof-architect"),
          ["build", "refine"], ["assimilate-code", "migrate"]);
        says(one(await diagnosticsFor(v2({ effort: { "aof-qa": "high" } })), "work.agents.effort.aof-qa"),
          ["build", "refine", "verify"], ["assimilate-code"]);
        const designer = one(await diagnosticsFor(v2({ models: { "aof-designer": "sonnet" } })), "work.agents.models.aof-designer");
        says(designer, ["build", "refine", "verify"], []);
        assert.match(designer.message, /build, refine and verify no longer name aof-designer/u);
        assert.match(designer.message, /now reaches no installed command/u);
        const security = one(await diagnosticsFor(v2({ models: { "aof-security": "opus" } })), "work.agents.models.aof-security");
        says(security, [], []);
        assert.match(security.message, /reaches no installed command/u);
      },
    },
    {
      name: "225/05: each role-keyed map at version 2 is reported at its own path",
      run: async () => {
        for (const [runtimes, keyPath, value] of [
          [["claude"], "work.agents.models.aof-researcher", "opus"],
          [["claude"], "work.agents.effort.aof-developer", "high"],
          [["opencode"], "work.agents.models.aof-product-owner", "opus"],
          [["claude", "codex"], "work.agents.runtimes.claude.models.aof-qa", "opus"],
          [["claude", "codex"], "work.agents.runtimes.claude.effort.aof-designer", "high"],
        ]) one(await diagnosticsFor(v2(agentsAt(keyPath, value), runtimes)), keyPath);
      },
    },
    {
      name: "225/05 E9: every command a warning names is read from the rendered text at version 1 and version 2",
      run: async () => {
        const runtimes = ["claude", "opencode"];
        const config = v2({ productOwner: "agent", models: Object.fromEntries(ROLE_AGENTS.map((role) => [role, "opus"])) }, runtimes);
        const warnings = narrowed(await diagnosticsFor(config));
        const v1Config = { ...config };
        delete v1Config.version;
        for (const [keyPath, needle] of [[PO, PO], ...ROLE_AGENTS.map((role) => [`work.agents.models.${role}`, role])]) {
          const after = reachByPath(config, runtimes, needle);
          const before = reachByPath(v1Config, runtimes, needle);
          const lost = [...before].filter((id) => !after.has(id)).sort();
          const entry = warnings.find((warning) => warning.path === keyPath);
          // Today every role key is narrowed on these runtimes; a key that is not must not be warned about.
          if (lost.length === 0 && after.size > 0) { assert.equal(entry, undefined, `${keyPath} was not narrowed`); continue; }
          assert.ok(entry, `${keyPath} is reported`);
          assert.deepEqual(entry.still, [...after].sort(), `${keyPath}: still reached is exactly what the version 2 render names`);
          assert.deepEqual(entry.lost, lost, `${keyPath}: lost is exactly what version 1 names and version 2 does not`);
        }
      },
    },
    {
      name: "225/05 E13: a narrowed key leaves the config valid",
      run: async () => {
        for (const [keyPath, value] of [
          [PO, "agent"], [PO, "inline"], ["work.agents.models.aof-architect", "opus"], ["work.agents.effort.aof-qa", "high"],
          ["work.agents.models.aof-designer", "sonnet"], ["work.agents.models.aof-security", "opus"],
        ]) {
          const diagnostics = await diagnosticsFor(v2(agentsAt(keyPath, value)));
          one(diagnostics, keyPath);
          assert.deepEqual(codes(diagnostics, "error"), [], `${keyPath} reports no error`);
        }
      },
    },
    {
      name: "227/00 native Codex role reach follows the versioned lifecycle while helpers and solo retain their own diagnostics",
      run: async () => {
        assert.deepEqual(narrowed(await diagnosticsFor(v2({ models: { "aof-helper-standard": "sonnet", "aof-judge": "opus" } }))), []);
        const codex = await diagnosticsFor(v2({ runtimes: { codex: { models: { "aof-architect": "gpt-5.6" } } } }, ["claude", "codex"]));
        says(one(codex, "work.agents.runtimes.codex.models.aof-architect"), ["build", "refine"], ["assimilate-code", "migrate"]);
        const solo = await diagnosticsFor(v2({ mode: "solo", models: { "aof-architect": "opus" } }));
        assert.ok(codes(solo, "info").includes("model-map-inert-under-solo"));
        assert.deepEqual(narrowed(solo, "work.agents.models.aof-architect"), []);
      },
    },
    {
      name: "225/05: version 1 reports nothing new for any role-steering key",
      run: async () => {
        for (const [runtimes, keyPath, value] of [
          [["claude"], PO, "agent"],
          [["claude"], "work.agents.models.aof-designer", "sonnet"],
          [["claude"], "work.agents.models.aof-security", "opus"],
          [["claude"], "work.agents.effort.aof-qa", "high"],
          [["claude", "codex"], "work.agents.runtimes.codex.models.aof-architect", "gpt-5.6"],
        ]) assert.deepEqual(narrowed(await diagnosticsFor(project({ runtimes }, agentsAt(keyPath, value)))), [], `${keyPath} at version 1`);
      },
    },
    {
      name: "225/05: a key named by no role is left to the unknown-role error",
      run: async () => {
        const diagnostics = await diagnosticsFor(v2({ models: { "aof-archtect": "opus" } }));
        assert.ok(diagnostics.some((entry) => entry.code === "model-map-unknown-role" && entry.path === "work.agents.models.aof-archtect"));
        assert.deepEqual(narrowed(diagnostics, "work.agents.models.aof-archtect"), []);
      },
    },
  ];
}
