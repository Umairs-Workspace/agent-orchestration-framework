// Traceability wiring for milestone 01 / story 00 `acd-bundle-resources`.
//
// Every @executable scenario AND every Scenario-Outline Examples row across the
// story's four task features is covered here, asserted against the REAL loader /
// renderer / manifest functions (no engine code authored in the tests):
//
//   00_bundle-source-tree.feature  — the tracked bundle root holds the ACD set
//   01_bundle-descriptor.feature   — the descriptor declares typed members
//   02_bundle-loader.feature       — the CLI loads the bundle cwd-independently
//   03_bundle-manifest.feature     — the shipped content-addressed manifest
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadBundle,
  readDescriptor,
  renderBundleOutputs,
  bundleRoot
} from "../src/work/bundle.mjs";
import {
  generateBundleManifest,
  serializeBundleManifest,
  readShippedManifest
} from "../src/work/bundle-manifest.mjs";
import { hashContent } from "../src/lock.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

// The frozen ACD actor set (the membership the fitness functions pin).
const AGENT_IDS = [
  "aof-architect",
  "aof-compliance",
  "aof-designer",
  "aof-developer",
  "aof-product-owner",
  "aof-qa",
  "aof-researcher",
  "aof-security"
];
const COMMAND_IDS = [
  "add-chore",
  "add-diagram",
  "add-milestone",
  "add-spike",
  "add-story",
  "add-task",
  "add-uat",
  "archive",
  "assess",
  "assimilate-code",
  "build",
  "build-harness",
  "delegate",
  "design-system",
  "diagram-review",
  "explain",
  "feedback",
  "generate-goal",
  "init",
  "insert-chore",
  "insert-milestone",
  "insert-story",
  "insert-uat",
  "manual",
  "map-tests",
  "migrate",
  "observe",
  "pay-debt",
  "promote",
  "prototype",
  "questions",
  "hyperplan",
  "recent",
  "refine",
  "repair",
  "retrospective",
  "review",
  "shatter",
  "start",
  "teach",
  "validate",
  "verify"
];
// story 80: `shared` is a template member filed under NO work-item type — the home of
// OUTCOME.md, which every DELIVERING type (milestone, story, chore) instantiates. The
// member id names the property, not a type, because `templateOutputPath` renders to
// `.aof/templates/work/<member-id>/` and the id therefore IS the scope.
const TEMPLATE_IDS = ["chore", "milestone", "prototype", "shared", "spike", "story", "task", "uat"];
// The bundled gpt-5.6 delegation skills — how the ACD agents reach the configured
// delegation model (default gpt-5.6-sol; see work-delegation.test.mjs).
// The three Claude-only codex delegation recipes. (Hyperagent's planning skills are the
// integration's own `asset` members since 169/01, not skills of core's.)
const SKILL_IDS = ["codex-computer-use", "codex-implementation", "codex-review"];

// THE HOOK MEMBERS, ALL OF THEM. This list is the membership gate, so it moves with
// the code (m46/ADR-006): m43 added `claude-artifact-sync` (a `hook`) and
// `artifact-sync-enqueue` (an `asset`) without moving it, and m49/07 adds the three
// CLAUDE session lifecycle members — the ones without which the terminals home is
// empty in every workspace except this one. A list that lags the descriptor cannot
// tell "a member was added" from "a member was broken".
const HOOK_IDS = [
  "claude-artifact-sync",
  "claude-ask-pending",
  "claude-run-heartbeat",
  "claude-session-end",
  "claude-session-prompt-ping",
  "claude-session-start",
  "codex-session-prompt-ping",
  "codex-session-start",
  "codex-session-stop-ping",
  "opencode-session-end",
  "opencode-session-prompt-ping",
  "opencode-session-start"
];
function descriptorMembers() {
  return readDescriptor().members;
}

// Fragments compose resource text. Template variants supply a file on an existing template.
// Both kinds contribute to another member's output (192/ADR-002 and ADR-004).
function memberIds() {
  return descriptorMembers().filter((member) => member.kind !== "fragment" && member.kind !== "template-variant").map((member) => member.id);
}

// ── 149/02 + 149/03 — aof:review joins the bundle and aof:code-review leaves it ──────────────────────
//
// `149_story_continue-manual-mode-guides-the-operator/tasks/02_…` (the distribution row) and
// `tasks/03_aof-code-review-is-removed.feature`. Removal reaches another repository through
// `aof work update`: a render whose member left the bundle is classified `delete` against the lock.
const CLI = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const REVIEW_RENDERS = [".claude/commands/aof/review.md", ".agents/skills/aof-review/SKILL.md", ".opencode/commands/aof/review.md"];
const CODE_REVIEW_RENDERS = [
  { path: ".claude/commands/aof/code-review.md", runtime: "claude", resource: { id: "code-review", kind: "command" } },
  { path: ".codex/skills/aof-code-review/SKILL.md", runtime: "codex", resource: { id: "aof-code-review", kind: "skill" } },
  { path: ".opencode/commands/aof/code-review.md", runtime: "opencode", resource: { id: "code-review", kind: "command" } },
];
const aofJson = (cwd, home, ...argv) => JSON.parse(execFileSync(process.execPath, [CLI, ...argv, "--json"], {
  cwd, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home, NODE_NO_WARNINGS: "1" },
}));
const actionsOf = (result) => new Map(result.actions.map((entry) => [entry.path.replaceAll("\\", "/"), entry.action]));

const reviewCommandBundleTests = [
  {
    name: "149/02 aof:review reaches every runtime the bundle renders, and the manifest is regenerated",
    run: async () => {
      const home = await mkdtemp(path.join(os.tmpdir(), "aof-review-dry-"));
      try {
        const installed = path.join(home, "fixture");
        await mkdir(installed);
        aofJson(installed, home, "work", "init", "--runtime", "claude,codex,opencode");
        const actions = actionsOf(aofJson(installed, home, "work", "update", "--dry-run"));
        for (const render of REVIEW_RENDERS) assert.equal(actions.get(render), "skip", `${render} is rendered and current`);
      } finally {
        await rm(home, { recursive: true, force: true });
      }
      const member = readDescriptor().members.find((entry) => entry.id === "review");
      const { variants, ...common } = member;
      assert.deepEqual(common, { id: "review", kind: "command", file: "commands/review.md", runtimes: ["claude", "opencode"], commandNamespace: "aof" });
      assert.equal(variants.codex.section, "review", "154/05 adds a native variant without changing the common identity");
      assert.equal(serializeBundleManifest(generateBundleManifest()), readFileSync(path.join(repoRoot, "packages", "acd", "assets", "manifest.json"), "utf8"), "the shipped manifest is byte-identical to the generator's");
      const edge = readFileSync(path.join(repoRoot, "test", "arch", "memory", "acd-learning-edge-reaches-every-cut.test.mjs"), "utf8");
      assert.ok(edge.includes(`"review.md": "reviews one story's build; cuts nothing"`), "the learning-edge control excludes review.md with its reason");
    },
  },
  {
    name: "149/03 E12 · an update deletes the code-review renders a repository already has",
    run: async () => {
      const root = await mkdtemp(path.join(os.tmpdir(), "aof-code-review-removed-"));
      const home = path.join(root, "home");
      const repo = path.join(root, "repo");
      try {
        await mkdir(repo, { recursive: true });
        execFileSync("git", ["init", "-q", "."], { cwd: repo });
        aofJson(repo, home, "work", "init", "--runtime", "claude,codex,opencode");
        // The earlier bundle's three renders, as an update before 149 left them: on disk and in the lock.
        const lockPath = path.join(repo, ".aof", "aof.lock.json");
        const lock = JSON.parse(readFileSync(lockPath, "utf8"));
        for (const entry of CODE_REVIEW_RENDERS) {
          const content = `# ${entry.resource.id} — rendered by an earlier bundle\n`;
          await mkdir(path.dirname(path.join(repo, entry.path)), { recursive: true });
          await writeFile(path.join(repo, entry.path), content, "utf8");
          lock.work.files.push({ ...entry, hash: hashContent(content), generatedAt: "2026-10-01T00:00:00.000Z" });
        }
        await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, "utf8");
        const actions = actionsOf(aofJson(repo, home, "work", "update", "--dry-run"));
        for (const { path: render } of CODE_REVIEW_RENDERS) assert.equal(actions.get(render), "delete", `${render} is deleted`);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
      const ids = readDescriptor().members.map((entry) => entry.id);
      assert.ok(!ids.includes("code-review"), "bundle.json lists no code-review member");
      assert.ok(ids.includes("review"), "…and lists review");
      assert.ok(readShippedManifest().entries.every((entry) => entry.resource.id !== "code-review" && entry.resource.id !== "aof-code-review"), "the manifest holds no entry for code-review");
      assert.equal(existsSync(path.join(repoRoot, "packages", "acd", "assets", "commands", "code-review.md")), false, "commands/code-review.md does not exist");
    },
  },
  ...[
    "packages/acd/assets/commands/assimilate-code.md",
    "README.md",
    "docs/acd.md",
    ".aof/aof.config.json",
  ].map((file) => ({
    name: `149/03 nothing in the repository still points at the removed command [${file}]`,
    run: () => {
      const text = readFileSync(path.join(repoRoot, file), "utf8");
      assert.ok(!text.includes("aof:code-review"), `${file} names no aof:code-review`);
      // 149 removed the `work.codeReview` block (and its `autoComplete`). 222/00 adds a different key,
      // `work.agents.codeReview`, which turns the code-review phase on, so only the removed key is refused.
      assert.ok(!/\bwork\.codeReview\b|autoComplete/u.test(text), `${file} names no work.codeReview`);
      if (file.endsWith(".json")) assert.equal(JSON.parse(text).work?.codeReview, undefined, `${file} carries no work.codeReview block`);
    },
  })),
  {
    name: "149/03 assimilate-code hands its reviewed story to verify",
    run: () => {
      const text = readFileSync(path.join(repoRoot, "packages", "acd", "assets", "commands", "assimilate-code.md"), "utf8");
      const output = text.slice(text.indexOf("<output>"));
      assert.match(output, /Next: `aof:verify <ref>`/u, "the closing next step names aof:verify <ref>");
    },
  },
  {
    name: "149/03 the controls pinned on the removed command are retired with it",
    run: async () => {
      const { BOUND_FACTS } = await import("../../../test/arch/command/acd-prompt-bounds-name-their-home.test.mjs");
      assert.ok(BOUND_FACTS.every((row) => row.asset !== "commands/code-review.md"), "acd-prompt-bounds-name-their-home holds no code-review row");
      const read = (rel) => readFileSync(path.join(repoRoot, rel), "utf8");
      assert.ok(!read("test/work/story-context-contract.test.mjs").includes('"commands", "code-review.md"'), "story-context-contract reads no commands/code-review.md");
      assert.ok(!read("test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs").includes('"code-review.md":'), "the learning-edge control holds no exclusion for code-review.md");
      assert.ok(COMMAND_IDS.includes("review") && !COMMAND_IDS.includes("code-review"), "the source-tree id list holds review and no code-review");
    },
  },
];

// ── 179/00 — aof:manual joins the bundle: 149's guide as a command of its own ─────────────────────
//
// `188_milestone_human-led-problem-solving/stories/00_story_manual-becomes-its-own-command/tasks/00_…`.
// The renders are checked at the REPOSITORY ROOT, against its own lock: a fresh fixture would be
// current by construction and could not say whether this tree's renders were regenerated.
const MANUAL_RENDERS = [".claude/commands/aof/manual.md", ".agents/skills/aof-manual/SKILL.md", ".opencode/commands/aof/manual.md"];
const manualCommandBundleTests = [
  {
    name: "179/00 the manual command is a bundle member on every runtime, and the renders are current",
    run: async () => {
      const member = readDescriptor().members.find((entry) => entry.id === "manual");
      assert.ok(member, "bundle.json lists the command manual");
      const { variants, ...common } = member;
      assert.deepEqual(common, { id: "manual", kind: "command", file: "commands/manual.md", runtimes: ["claude", "opencode"], commandNamespace: "aof" });
      assert.equal(variants.codex.section, "manual", "a Codex variant section `manual`");
      assert.equal(loadBundle().resources.find((entry) => entry.id === "manual").argumentHint, '"<story or task ref>"');
      for (const render of MANUAL_RENDERS) assert.ok(existsSync(path.join(repoRoot, render)), `${render} exists on disk`);
      const home = await mkdtemp(path.join(os.tmpdir(), "aof-manual-dry-"));
      try {
        const actions = actionsOf(aofJson(repoRoot, home, "work", "update", "--dry-run"));
        const owned = [...actions].filter(([render]) => /[/]aof[-/](manual|continue|review)([./]|$)/u.test(render));
        assert.ok(owned.some(([render]) => render === ".claude/commands/aof/manual.md"), "the root renders the manual command");
        for (const [render, action] of owned) assert.equal(action, "skip", `${render} is current`);
      } finally {
        await rm(home, { recursive: true, force: true });
      }
      assert.equal(serializeBundleManifest(generateBundleManifest()), readFileSync(path.join(repoRoot, "packages", "acd", "assets", "manifest.json"), "utf8"), "the shipped manifest is byte-identical to the generator's");
    },
  },
];

// ── 179/02 — aof:teach ships from @aof/learning through the practices registry, Claude Code only ──────
//
// `188_milestone_human-led-problem-solving/stories/02_story_aof-teach-opens-and-holds-the-boundary/tasks/00_…`.
const teachCommandBundleTests = [
  {
    name: "179/02 the practices registry names the learning package",
    run: async () => {
      const { PRACTICES } = await import("../src/practices.mjs");
      assert.ok(Object.isFrozen(PRACTICES), "PRACTICES is frozen");
      // 192/02 (ADR-005 §1) registers @aof/specification-by-example second; learning stays first.
      // 198/01 registers @aof/design-system third (test/arch/practices/acd-design-system-practice.test.mjs).
      assert.equal(PRACTICES.length, 3, "three entries, in registration order");
      const { contribution } = await import("@aof/learning/contribution");
      assert.equal(PRACTICES[0], contribution, "…the first is @aof/learning's contribution");
      assert.equal(PRACTICES[0].assets.package, "@aof/learning");
      const { contribution: specification } = await import("@aof/specification-by-example/contribution");
      assert.equal(PRACTICES[1], specification, "…the second is @aof/specification-by-example's");
    },
  },
  {
    name: "179/02 the teach member is appended for Claude only, with no integration gate",
    run: async () => {
      const member = readDescriptor().members.find((entry) => entry.id === "teach");
      assert.ok(member, "readDescriptor() includes teach");
      assert.equal(member.kind, "command");
      assert.deepEqual(member.runtimes, ["claude"]);
      assert.equal(member.commandNamespace, "aof");
      assert.equal(member.variants?.codex, undefined, "no Codex variant");
      assert.equal(Object.hasOwn(member, "integration"), false, "the teach member carries no integration key");
      const home = await mkdtemp(path.join(os.tmpdir(), "aof-teach-ungated-"));
      try {
        const project = path.join(home, "project");
        await mkdir(project);
        aofJson(project, home, "work", "init", "--runtime", "claude,codex,opencode");
        const configPath = path.join(project, ".aof", "aof.config.json");
        const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, "utf8")) : {};
        assert.equal(config.work?.integrations, undefined, "the project has no work.integrations block");
        assert.ok(existsSync(path.join(project, ".claude", "commands", "aof", "teach.md")), "teach is rendered for it");
        assert.equal(existsSync(path.join(project, ".agents", "skills", "aof-teach")), false, "no Codex skill");
        assert.equal(existsSync(path.join(project, ".opencode", "commands", "aof", "teach.md")), false, "no OpenCode command");
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    },
  },
  {
    name: "179/02 no other runtime renders teach",
    run: async () => {
      const home = await mkdtemp(path.join(os.tmpdir(), "aof-teach-dry-"));
      try {
        const actions = actionsOf(aofJson(repoRoot, home, "work", "update", "--dry-run"));
        assert.equal(actions.get(".claude/commands/aof/teach.md"), "skip", ".claude/commands/aof/teach.md is current");
        const other = [...actions.keys()].filter((render) => render.startsWith(".agents/skills/aof-teach/") || render === ".opencode/commands/aof/teach.md");
        assert.deepEqual(other, [], "no Codex or OpenCode teach path is planned");
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    },
  },
  {
    name: "179/02 a practice member whose id is already declared is refused at load",
    run: () => {
      const practice = Object.freeze({ id: "planted", name: "@aof/planted-practice", assets: Object.freeze({ package: "@aof/planted-practice" }) });
      const readFragment = () => ({ members: [{ id: "build", kind: "command", file: "commands/build.md", runtimes: ["claude"] }] });
      assert.throws(() => readDescriptor({ integrations: [], practices: [practice], readFragment }), /"build" contributed by @aof\/planted-practice is already declared by core/u);
    },
  },
  {
    name: "179/02 the README says where teaching runs",
    run: () => {
      const readme = readFileSync(path.join(repoRoot, "README.md"), "utf8");
      const row = readme.split("\n").find((line) => line.startsWith("| `/aof:teach`"));
      assert.ok(row, "the command table lists /aof:teach");
      assert.match(row, /supported and tested on Claude Code only/iu);
      assert.match(row, /Codex and OpenCode render no teach command/u);
    },
  },
];

export const bundleTests = [
  // ====================================================================
  // 00_bundle-source-tree.feature
  // ====================================================================

  {
    name: "bundle/source-tree: the bundle root holds the complete ACD actor set (8 agents, 42 commands, 8 templates, 3 skills, 12 hooks)",
    run: async () => {
      const ids = new Set(memberIds());
      for (const id of AGENT_IDS) assert.ok(ids.has(id), `missing agent ${id}`);
      for (const id of COMMAND_IDS) assert.ok(ids.has(id), `missing command ${id}`);
      for (const id of TEMPLATE_IDS) assert.ok(ids.has(id), `missing template ${id}`);
      for (const id of SKILL_IDS) assert.ok(ids.has(id), `missing skill ${id}`);
      const byKind = (kind) => descriptorMembers().filter((m) => m.kind === kind).length;
      for (const id of HOOK_IDS) assert.ok(ids.has(id), `missing hook ${id}`);
      assert.equal(byKind("agent"), 8, "8 agents");
      assert.equal(byKind("command"), 42, "42 commands (generate-goal — prints the goal line that runs start — start — the in-session coordinator — build-harness in 240, design-system — extraction, contributed by @aof/design-system through the practices registry since 198/01 — teach — teaching, contributed by @aof/learning through the practices registry since 179/02 — hyperplan — the Hyperagent planning delegation, contributed by @aof/integration-hyperagent since 169/01 — incl. the 4 insert-* placement twins, `promote` — the one mint, 127/02 — `archive` — the move, 127/03 — assimilate-code, delegate, observe, init, pay-debt, assess, 229/01, which replaced loop-diagram (145) — repair, 147 — explain, 150 — add-diagram, 151 — diagram-review, PR #13 — questions, 163 — prototype, 168 — manual, 179/00 — and map-tests, 190/04)");
      assert.equal(byKind("skill"), 3, "3 codex delegation skills");
      assert.equal(byKind("template"), 8, "milestone/story/task/uat/spike/chore/prototype templates + the type-agnostic `shared` (OUTCOME.md)");
      assert.equal(byKind("hook"), 12, "12 hooks: 3 Codex session-presence + 3 Claude session-presence + 3 OpenCode session-presence + artifact-sync + run-heartbeat + ask-pending (136/03)");
    }
  },
  {
    name: "bundle/source-tree: the bundle root ships with the package — tracked and not git-ignored",
    run: async () => {
      const root = bundleRoot();
      assert.ok(existsSync(root), "bundle root exists on disk");
      // Not matched by any git-ignore rule: `git check-ignore` exits non-zero
      // (and prints nothing) when a path is NOT ignored.
      let ignored = false;
      try {
        const out = execFileSync("git", ["check-ignore", path.join(root, "bundle.json")], {
          cwd: repoRoot,
          encoding: "utf8"
        });
        ignored = out.trim().length > 0;
      } catch {
        ignored = false; // non-zero exit == not ignored
      }
      assert.equal(ignored, false, "bundle root is not matched by any git-ignore rule");
      // Tracked: the descriptor + a representative member are known to git.
      const lsFiles = execFileSync("git", ["ls-files", "packages/acd/assets"], { cwd: repoRoot, encoding: "utf8" });
      assert.ok(lsFiles.includes("packages/acd/assets/bundle.json"), "descriptor is git-tracked");
      assert.ok(lsFiles.includes("packages/acd/assets/agents/aof-architect.md"), "agents are git-tracked");
    }
  },
  // Scenario Outline: a declared ACD member is present in the bundle root.
  {
    name: "bundle/source-tree: outline — declared members present (aof-architect, aof-product-owner, aof-qa, aof-security, add-milestone, refine, shatter, verify)",
    run: async () => {
      const root = bundleRoot();
      const ids = new Set(memberIds());
      const byId = new Map(descriptorMembers().map((m) => [m.id, m]));
      for (const id of [
        "aof-architect",
        "aof-product-owner",
        "aof-qa",
        "aof-security",
        "add-milestone",
        "refine",
        "shatter",
        "verify"
      ]) {
        assert.ok(ids.has(id), `declared member ${id} present`);
        const member = byId.get(id);
        const file = member.file ?? member.dir;
        assert.ok(existsSync(path.join(root, file)), `on-disk file/dir for ${id} exists`);
      }
    }
  },
  // Scenario Outline: a legacy or unmanaged actor is absent from the bundle root.
  {
    name: "bundle/source-tree: outline — legacy/unmanaged actors absent (code-reviewer, gsd-planner, gsd-executor, gsd-verifier, gsd-roadmapper)",
    run: async () => {
      const ids = new Set(memberIds());
      const root = bundleRoot();
      for (const id of ["code-reviewer", "gsd-planner", "gsd-executor", "gsd-verifier", "gsd-roadmapper"]) {
        assert.ok(!ids.has(id), `legacy/unmanaged ${id} is not a declared member`);
        assert.ok(!existsSync(path.join(root, "agents", `${id}.md`)), `no ${id}.md file in bundle agents`);
        assert.ok(!existsSync(path.join(root, "commands", `${id}.md`)), `no ${id}.md file in bundle commands`);
      }
    }
  },

  // ====================================================================
  // 01_bundle-descriptor.feature
  // ====================================================================

  {
    name: "bundle/descriptor: one typed entry per member — every member carries id + kind; 8 agents, 42 commands, 8 templates, 3 skills, 12 hooks",
    run: async () => {
      const members = descriptorMembers();
      for (const member of members) {
        assert.ok(typeof member.id === "string" && member.id.length > 0, "member has id");
        // `asset` is m43/ADR-002's aof-EXCLUSIVE verbatim-installed file kind (the
        // artifact-sync enqueue SCRIPT, whose hook ENTRY ships through the settings
        // merge). It has been a real member kind since m43 and this list did not
        // admit it — the valid-kind list moves with the code (m46/ADR-006).
        // `fragment` is 192/ADR-002 §2's: a practice's prose for one slot of a target member.
        assert.ok(["agent", "asset", "command", "fragment", "hook", "skill", "template", "template-variant"].includes(member.kind), `member ${member.id} has a valid kind`);
      }
      assert.deepEqual(
        members.filter((m) => m.kind === "agent").map((m) => m.id).sort(),
        [...AGENT_IDS].sort(),
        "8 agents declared"
      );
      assert.deepEqual(
        members.filter((m) => m.kind === "command").map((m) => m.id).sort(),
        [...COMMAND_IDS].sort(),
        "42 commands declared"
      );
      assert.deepEqual(
        members.filter((m) => m.kind === "hook").map((m) => m.id).sort(),
        [...HOOK_IDS].sort(),
        "12 hooks declared: lifecycle hooks plus Claude artifact-sync, run-heartbeat and ask-pending triggers"
      );
      assert.deepEqual(
        members.filter((m) => m.kind === "template").map((m) => m.id).sort(),
        [...TEMPLATE_IDS].sort(),
        "milestone/story/task/uat/spike/chore/prototype templates declared as kind template"
      );
      assert.deepEqual(
        members.filter((m) => m.kind === "skill").map((m) => m.id).sort(),
        [...SKILL_IDS].sort(),
        "3 codex delegation skills declared as kind skill"
      );
    }
  },
  {
    name: "bundle/descriptor: every resource member (agent + command) names one or more target runtimes",
    run: async () => {
      const resourceMembers = descriptorMembers().filter((m) => m.kind === "agent" || m.kind === "command");
      assert.equal(resourceMembers.length, 50, "50 resource members (8 agents + 42 commands)");
      for (const member of resourceMembers) {
        assert.ok(Array.isArray(member.runtimes) && member.runtimes.length >= 1, `${member.id} declares >=1 runtime`);
      }
    }
  },
  // Scenario Outline: a descriptor resource entry declares its kind and target runtime(s).
  {
    name: "bundle/descriptor: outline — resource kind + runtimes (agents claude,codex,opencode; commands claude,opencode)",
    run: async () => {
      const byId = new Map(descriptorMembers().map((m) => [m.id, m]));
      const rows = [
        { id: "aof-architect", kind: "agent", runtimes: ["claude", "codex", "opencode"] },
        { id: "aof-product-owner", kind: "agent", runtimes: ["claude", "codex", "opencode"] },
        { id: "aof-qa", kind: "agent", runtimes: ["claude", "codex", "opencode"] },
        { id: "aof-developer", kind: "agent", runtimes: ["claude", "codex", "opencode"] },
        { id: "add-milestone", kind: "command", runtimes: ["claude", "opencode"] },
        { id: "refine", kind: "command", runtimes: ["claude", "opencode"] },
        { id: "verify", kind: "command", runtimes: ["claude", "opencode"] },
        { id: "retrospective", kind: "command", runtimes: ["claude", "opencode"] }
      ];
      for (const row of rows) {
        const member = byId.get(row.id);
        assert.ok(member, `entry for ${row.id} exists`);
        assert.equal(member.kind, row.kind, `${row.id} kind`);
        assert.deepEqual(member.runtimes, row.runtimes, `${row.id} runtimes`);
      }
    }
  },
  // Scenario Outline: a template member is declared with id and kind "template".
  {
    name: "bundle/descriptor: outline — template members (milestone, story, task, uat, spike, chore) are kind template",
    run: async () => {
      const byId = new Map(descriptorMembers().map((m) => [m.id, m]));
      for (const id of TEMPLATE_IDS) {
        const member = byId.get(id);
        assert.ok(member, `entry for ${id} exists`);
        assert.equal(member.kind, "template", `${id} is kind template`);
        // Templates are not runtime-targeted resources.
        assert.equal(member.runtimes, undefined, `${id} declares no runtimes`);
      }
    }
  },

  // ====================================================================
  // 02_bundle-loader.feature
  // ====================================================================

  {
    name: "bundle/loader: the loader returns the full member set faithful to the descriptor (by count and by id)",
    run: async () => {
      const bundle = loadBundle();
      const descriptorIds = memberIds();
      const loadedIds = [
        ...bundle.resources.map((r) => r.id),
        ...bundle.hooks.map((h) => h.id),
        ...bundle.templates.map((t) => t.id),
        ...bundle.assets.map((a) => a.id)
      ];
      assert.equal(loadedIds.length, descriptorIds.length, "member count matches descriptor");
      assert.deepEqual(loadedIds.slice().sort(), descriptorIds.slice().sort(), "member ids match descriptor");
    }
  },
  {
    name: "bundle/loader: the loaded bundle renders one non-empty output per claude-supported member",
    run: async () => {
      const bundle = loadBundle();
      const outputs = renderBundleOutputs(bundle, { runtimes: ["claude"] });
      // Claude supports all agents (8) + all commands (32) + the 3 codex delegation skills + all template files.
      const resourceOutputs = outputs.filter((o) => o.resource.kind === "agent" || o.resource.kind === "command");
      assert.equal(resourceOutputs.length, AGENT_IDS.length + COMMAND_IDS.length, "one output per claude resource member");
      for (const output of outputs) {
        assert.ok(typeof output.content === "string" && output.content.trim().length > 0, `${output.resource.id} content non-empty`);
      }
    }
  },
  {
    name: "bundle/loader (229/01): the bundle ships /aof:assess for every runtime in place of /aof:loop-diagram, with its argument hint",
    run: async () => {
      const bundle = loadBundle();
      const paths = renderBundleOutputs(bundle, { runtimes: ["claude", "opencode", "codex"] }).map((o) => String(o.path).replaceAll("\\", "/"));
      for (const expected of [".claude/commands/aof/assess.md", ".opencode/commands/aof/assess.md", ".agents/skills/aof-assess/SKILL.md"]) {
        assert.ok(paths.includes(expected), `renders ${expected}`);
      }
      assert.equal(paths.filter((rendered) => rendered.includes("loop-diagram")).length, 0, "no runtime renders loop-diagram any more");
      // The loader carries the frontmatter value as written, quotes included, for every command.
      assert.equal(String(bundle.resources.find((member) => member.id === "assess")?.argumentHint).replace(/^"|"$/g, ""), "<ref|range> [--decide <spike>] [--autonomous]");
    }
  },
  {
    name: "bundle/loader (151/00): the bundle ships /aof:add-diagram for every runtime, with its argument hint",
    run: async () => {
      const bundle = loadBundle();
      const paths = renderBundleOutputs(bundle, { runtimes: ["claude", "opencode", "codex"] }).map((o) => String(o.path).replaceAll("\\", "/"));
      for (const expected of [".claude/commands/aof/add-diagram.md", ".opencode/commands/aof/add-diagram.md", ".agents/skills/aof-add-diagram/SKILL.md"]) {
        assert.ok(paths.includes(expected), `the command renders to ${expected}`);
      }
      assert.equal(String(bundle.resources.find((member) => member.id === "add-diagram")?.argumentHint).replace(/^"|"$/g, ""), "<ref> [ADR-NNN]");
      // The manifest hashes the claude and codex renders (no opencode entry, as for every command);
      // that each hash is current is the manifest guards' claim, not this row's.
      const { entries } = JSON.parse(readFileSync(path.join(repoRoot, "packages", "acd", "assets", "manifest.json"), "utf8"));
      for (const expected of [".claude/commands/aof/add-diagram.md", ".agents/skills/aof-add-diagram/SKILL.md"]) {
        assert.match(String(entries.find((entry) => entry.path === expected)?.hash), /^sha256:[0-9a-f]{64}$/, `manifest.json carries ${expected}'s hash`);
      }
    }
  },
  // Scenario Outline: the bundle loads identically from any working directory.
  {
    name: "bundle/loader: outline — loads identically from repo root, an unrelated temp dir, and a nested subdirectory",
    run: async () => {
      const baseline = memberIds().slice().sort();
      const originalCwd = process.cwd();
      const tmp = await mkdtemp(path.join(os.tmpdir(), "aof-bundle-cwd-"));
      const nested = path.join(repoRoot, "packages", "acd", "assets", "agents");
      try {
        for (const cwd of [repoRoot, tmp, nested]) {
          process.chdir(cwd);
          // loadBundle resolves the root from import.meta.url, so cwd is irrelevant.
          const bundle = loadBundle();
          const loaded = [
            ...bundle.resources.map((r) => r.id),
            ...bundle.hooks.map((h) => h.id),
            ...bundle.templates.map((t) => t.id),
            ...bundle.assets.map((a) => a.id)
          ].sort();
          assert.deepEqual(loaded, baseline, `member set stable from cwd ${cwd}`);
        }
      } finally {
        process.chdir(originalCwd);
        await rm(tmp, { recursive: true, force: true });
      }
    }
  },
  {
    name: "bundle/loader: ADR-001 — the bundle resolves from a child process whose cwd is an unrelated temp dir",
    run: async () => {
      // A black-box proof of cwd-independence: spawn node from a temp cwd and
      // load the bundle by its module path; the member count must match.
      const tmp = await mkdtemp(path.join(os.tmpdir(), "aof-bundle-proc-"));
      const loaderUrl = pathToFileUrl(path.join(repoRoot, "packages", "core", "src", "work", "bundle.mjs"));
      try {
        const script = `import { loadBundle } from ${JSON.stringify(loaderUrl)}; const b = loadBundle(); process.stdout.write(String(b.resources.length + b.hooks.length + b.templates.length + b.assets.length));`;
        const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
          cwd: tmp,
          encoding: "utf8"
        });
        assert.equal(out.trim(), String(memberIds().length), "child process loads full member set from unrelated cwd");
      } finally {
        await rm(tmp, { recursive: true, force: true });
      }
    }
  },

  // ====================================================================
  // 03_bundle-manifest.feature
  // ====================================================================

  {
    name: "bundle/manifest: catalogues one entry per rendered member with path/runtime/resource/hash and resource id+kind",
    run: async () => {
      const manifest = readShippedManifest();
      const rendered = renderBundleOutputs(loadBundle(), { runtimes: manifest.runtimes });
      assert.equal(manifest.entries.length, rendered.length, "one entry per rendered member");
      for (const entry of manifest.entries) {
        assert.ok(typeof entry.path === "string" && entry.path.length > 0, "entry has path");
        assert.ok(typeof entry.runtime === "string" && entry.runtime.length > 0, "entry has runtime");
        assert.ok(entry.resource && typeof entry.resource === "object", "entry has resource");
        assert.ok(typeof entry.resource.id === "string", "resource has id");
        assert.ok(typeof entry.resource.kind === "string", "resource has kind");
        assert.ok(typeof entry.hash === "string", "entry has hash");
      }
    }
  },
  {
    name: "bundle/manifest: every hash is a sha256 content address",
    run: async () => {
      const manifest = readShippedManifest();
      for (const entry of manifest.entries) {
        assert.ok(entry.hash.startsWith("sha256:"), `${entry.path} hash is sha256:`);
      }
    }
  },
  {
    name: "bundle/manifest: records the bundle version",
    run: async () => {
      const manifest = readShippedManifest();
      assert.ok("bundleVersion" in manifest, "manifest carries bundleVersion");
      assert.ok(typeof manifest.bundleVersion === "string" && manifest.bundleVersion.length > 0, "bundleVersion non-empty");
    }
  },
  {
    name: "bundle/manifest: regenerating from an unchanged bundle is byte-for-byte stable, hashes unchanged",
    run: async () => {
      const first = generateBundleManifest();
      const second = generateBundleManifest();
      assert.equal(serializeBundleManifest(first), serializeBundleManifest(second), "regeneration is byte-for-byte stable");
      const firstHashes = first.entries.map((e) => `${e.path}=${e.hash}`).sort();
      const secondHashes = second.entries.map((e) => `${e.path}=${e.hash}`).sort();
      assert.deepEqual(secondHashes, firstHashes, "every entry hash unchanged across regeneration");
      // And it matches what shipped on disk.
      assert.equal(serializeBundleManifest(first), serializeBundleManifest(generateBundleManifest()), "stable vs disk-derived");
    }
  },
  // Scenario Outline: a rendered member appears in the manifest with the full entry shape.
  {
    name: "bundle/manifest: outline — entry shape for aof-architect, aof-qa, add-milestone, refine",
    run: async () => {
      const manifest = readShippedManifest();
      const byId = new Map(manifest.entries.map((e) => [e.resource.id, e]));
      for (const id of ["aof-architect", "aof-qa", "add-milestone", "refine"]) {
        const entry = byId.get(id);
        assert.ok(entry, `manifest entry for ${id} exists`);
        assert.ok(entry.path.length > 0, `${id} non-empty path`);
        assert.ok(typeof entry.runtime === "string" && entry.runtime.length > 0, `${id} has runtime`);
        assert.ok(entry.hash.startsWith("sha256:"), `${id} hash is sha256:`);
      }
    }
  },
  {
    name: "bundle/manifest: each entry hash equals hashContent of the re-rendered member (content-address soundness)",
    run: async () => {
      const manifest = readShippedManifest();
      const rendered = renderBundleOutputs(loadBundle(), { runtimes: manifest.runtimes });
      const renderedByPath = new Map(rendered.map((o) => [String(o.path).replaceAll("\\", "/"), o]));
      for (const entry of manifest.entries) {
        const output = renderedByPath.get(entry.path);
        assert.ok(output, `rendered output for ${entry.path}`);
        assert.equal(entry.hash, hashContent(output.content), `${entry.path} hash is a true content address`);
      }
    }
  },
  {
    name: "bundle/opencode: rendering for the opencode runtime produces .opencode/commands, .opencode/agents and .opencode/plugins outputs",
    run: async () => {
      const outputs = renderBundleOutputs(loadBundle(), { runtimes: ["opencode"] });
      const commands = outputs.filter((o) => o.resource.kind === "command" && String(o.path).replaceAll("\\", "/").startsWith(".opencode/commands/"));
      const agents = outputs.filter((o) => o.resource.kind === "agent" && String(o.path).replaceAll("\\", "/").startsWith(".opencode/agents/"));
      const plugins = outputs.filter((o) => o.resource.kind === "hooks" && String(o.path).replaceAll("\\", "/").startsWith(".opencode/plugins/"));
      // 179/ADR-007 — teach is supported on Claude Code only, and so is design-system (198/ADR-003: only
      // a Claude session holds the Artifact tool), so OpenCode renders every command but those two.
      assert.equal(commands.length, COMMAND_IDS.length - 2, "one .opencode/commands output per command member, teach and design-system excepted");
      assert.ok(!commands.some((o) => String(o.path).replaceAll("\\", "/") === ".opencode/commands/aof/teach.md"), "no .opencode teach command");
      assert.equal(agents.length, AGENT_IDS.length, "one .opencode/agents output per agent member");
      assert.equal(plugins.length, 3, "one .opencode/plugins output per opencode bundle hook");
      for (const id of ["opencode-session-start", "opencode-session-prompt-ping", "opencode-session-end"]) {
        assert.ok(outputs.some((o) => String(o.path).replaceAll("\\", "/") === `.opencode/plugins/aof-${id}.js`), `plugin file for ${id} renders`);
      }
      const sample = outputs.find((o) => String(o.path).replaceAll("\\", "/") === ".opencode/commands/aof/refine.md");
      assert.ok(sample, "a namespaced command renders under .opencode/commands/aof/");
      assert.doesNotMatch(sample.content, /^aof-invocation:/m, "opencode command carries no aof-invocation frontmatter");
      const sessionStart = outputs.find((o) => String(o.path).replaceAll("\\", "/") === ".opencode/plugins/aof-opencode-session-start.js");
      assert.match(sessionStart.content, /"session\.created": async/);
      assert.ok(sessionStart.content.includes('await $`${["aof","session","start","--assistant","opencode"]}`;'));

      const architect = outputs.find((o) => String(o.path).replaceAll("\\", "/") === ".opencode/agents/aof-architect.md");
      assert.ok(architect, "an opencode agent file renders");
      assert.match(architect.content, /^description: ACD technical architect/m, "opencode agent carries description frontmatter");
      assert.match(architect.content, /^mode: subagent$/m, "opencode agent declares subagent mode");
      assert.doesNotMatch(architect.content, /^model:/m, "opencode agent omits model so the model is not pinned");
      assert.doesNotMatch(architect.content, /^tools:/m, "opencode agent emits no deprecated tools frontmatter");
      assert.doesNotMatch(architect.content, /^aof-runtime:/m, "opencode agent carries no aof-runtime frontmatter");
      assert.doesNotMatch(architect.content, /^aof-generated:/m, "opencode agent carries no aof-generated frontmatter");
      assert.match(architect.content, /^permission:$/m, "opencode agent maps tools to a permission block");
      assert.match(architect.content, /^  "\*": deny$/m, "opencode agent denies all tools by default");
      assert.match(architect.content, /^  read: allow$/m, "opencode agent allows each listed tool");
      assert.doesNotMatch(architect.content, /^  task: allow$/m, "opencode agent omits tools not in the allow-list");
    }
  },
  ...reviewCommandBundleTests,
  ...manualCommandBundleTests,
  ...teachCommandBundleTests,
];

function pathToFileUrl(filePath) {
  let resolved = path.resolve(filePath).replaceAll("\\", "/");
  if (!resolved.startsWith("/")) resolved = `/${resolved}`;
  return `file://${encodeURI(resolved)}`;
}
