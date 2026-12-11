import { defaultApplication as _aofApplication } from "aof/default-application";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { applyConfig } from "../../packages/core/src/adapters.mjs";
const resolveConfig = _aofApplication.assets.dsl.resolveConfig;
// m43 / ADR-002 — the door the claude runtime's hooks/settings take now that the
// whole-file render is closed for the co-authored file.
import { applyClaudeSettingsMerge, claudeSettingsPatch } from "../../packages/core/src/claude-settings.mjs";
// story 141 task 03 — the operator's session default, the phase commands' --thinking stop, and the
// renders agreeing with the source.
import { fileURLToPath } from "node:url";
import { generateBundleManifest, serializeBundleManifest } from "../../packages/core/src/work/bundle-manifest.mjs";
import { spawnCliSync, readBundleProse } from "../support/cli-spawn.mjs";

export const adapterTests = [
  {
    name: "renders portable resources into claude and codex folders",
    run: rendersPortableResources
  },
  {
    name: "respects resource runtime filters",
    run: respectsResourceRuntimeFilters
  },
  {
    name: "renders rule guidance to claude rules and codex agents",
    run: rendersRuleGuidance
  },
  {
    name: "applies runtime override bodies",
    run: appliesRuntimeOverrideBodies
  },
  {
    name: "applies runtime overrides across resource kinds",
    run: appliesRuntimeOverridesAcrossKinds
  },
  {
    name: "renders expanded DSL primitives into runtime config outputs",
    run: rendersExpandedDslRuntimeOutputs
  },
  {
    name: "renders workflow files into runtime workflow folders",
    run: rendersWorkflowFiles
  },
  {
    name: "renders workflow backed wrapper defaults",
    run: rendersWorkflowBackedWrapperDefaults
  },
  {
    name: "renders asset reference placeholders",
    run: rendersAssetReferencePlaceholders
  },
  {
    name: "renders opencode commands into .opencode/commands",
    run: rendersOpenCodeCommands
  },
  {
    name: "renders opencode hooks into .opencode/plugins as whole-file plugins",
    run: rendersOpenCodeHooks
  },
  {
    name: "141/03 the settings merge fills effortLevel high only where the document has none, and settings.claude wins (5 rows)",
    run: settingsMergeFillsTheEffortDefault
  },
  {
    name: "141/03 a second merge writes nothing",
    run: secondMergeWritesNothing
  },
  {
    name: "141/03 every other operator key survives the fill byte-identical",
    run: operatorKeysSurviveTheFill
  },
  {
    name: "141/03 each phase command's config block stops on --thinking before any work and names /effort (continue, refine, verify)",
    run: phaseCommandsStopOnThinking
  },
  {
    name: "141/03 the renders, the manifest and the lock agree with the source",
    run: rendersManifestAndLockAgree
  }
];

// ── story 141 task 03 ────────────────────────────────────────────────────────────────────
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

async function withSettings(before, body) {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-141-settings-"));
  try {
    const file = path.join(targetDir, ".claude", "settings.json");
    if (before !== undefined) {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, `${JSON.stringify(before, null, 2)}\n`, "utf8");
    }
    return await body({ targetDir, file, read: async () => JSON.parse(await readFile(file, "utf8")) });
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

const configWith = (effortLevel) => (effortLevel === undefined ? {} : { settings: { claude: { effortLevel } } });

async function settingsMergeFillsTheEffortDefault() {
  for (const [configured, before, after] of [
    [undefined, undefined, "high"],
    [undefined, { theme: "dark" }, "high"],
    [undefined, { effortLevel: "medium" }, "medium"],
    ["xhigh", { theme: "dark" }, "xhigh"],
    ["xhigh", { effortLevel: "medium" }, "xhigh"],
  ]) {
    await withSettings(before, async ({ targetDir, read }) => {
      const result = await applyClaudeSettingsMerge(targetDir, configWith(configured), { bundleHooks: [] });
      assert.equal(result.code, null, JSON.stringify(result));
      assert.equal((await read()).effortLevel, after, `${configured ?? "unset"} / ${JSON.stringify(before ?? "no file")}`);
    });
  }
}

async function secondMergeWritesNothing() {
  await withSettings({ theme: "dark" }, async ({ targetDir, file }) => {
    const first = await applyClaudeSettingsMerge(targetDir, {}, { bundleHooks: [] });
    assert.equal(first.written, true, "the first merge fills the default");
    const bytes = await readFile(file, "utf8");
    const second = await applyClaudeSettingsMerge(targetDir, {}, { bundleHooks: [] });
    assert.equal(second.action, "skipped", "the second merge reports the file unchanged");
    assert.equal(second.written, false);
    assert.equal(await readFile(file, "utf8"), bytes, "nothing is written");
  });
}

async function operatorKeysSurviveTheFill() {
  const operator = {
    permissions: { allow: ["Bash(npm test)"], deny: ["Read(./.env)"] },
    hooks: { Stop: [{ hooks: [{ type: "command", command: "echo operator" }] }] },
    enabledPlugins: { "tool@market": true },
  };
  await withSettings(operator, async ({ targetDir, read }) => {
    await applyClaudeSettingsMerge(targetDir, {}, { bundleHooks: [] });
    const merged = await read();
    assert.equal(merged.effortLevel, "high");
    for (const key of ["permissions", "hooks", "enabledPlugins"]) {
      assert.equal(JSON.stringify(merged[key]), JSON.stringify(operator[key]), `${key} is byte-identical`);
    }
  });
}

function configBlocks(markdown) {
  return [...markdown.matchAll(/<config>([\s\S]*?)<\/config>/gu)].map((match) => match[1]).join("\n");
}

async function phaseCommandsStopOnThinking() {
  for (const command of ["continue", "refine", "verify"]) {
    const config = configBlocks(await readFile(path.join(REPO_ROOT, "packages", "acd", "assets", "commands", `${command}.md`), "utf8"));
    const flat = config.replace(/\s+/gu, " ");
    assert.match(flat, /--thinking <level>/u, `${command}: names the flag`);
    assert.match(flat, /STOP before the run is minted and before any role runs/u, `${command}: stops before the mint and any role`);
    assert.match(flat, /run `\/effort <level>`/u, `${command}: prints /effort <level>`);
    assert.match(flat, /spelling `extra-high` as `xhigh`/u, `${command}: spells extra-high as xhigh`);
    assert.match(flat, new RegExp(`re-run \`aof:${command}\` without \`--thinking\``, "u"), `${command}: says to re-run without --thinking`);
    assert.match(flat, /session's effort was NOT changed/u, `${command}: says the effort was not changed`);
    assert.match(flat, /subagents this command spawns inherit the session's effort unless `work\.agents\.effort` pins their role/u, `${command}: subagents inherit unless pinned`);
    assert.match(flat, /named as unknown/u, `${command}: an unknown level is named as unknown`);
    for (const spelling of ["low", "medium", "high", "xhigh", "extra-high", "max"]) {
      assert.ok(flat.includes(`\`${spelling}\``), `${command}: lists ${spelling}`);
    }
  }
}

async function rendersManifestAndLockAgree() {
  assert.equal(
    serializeBundleManifest(generateBundleManifest()),
    await readFile(path.join(REPO_ROOT, "packages", "acd", "assets", "manifest.json"), "utf8"),
    "the shipped manifest is the regenerated one",
  );
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-141-home-"));
  const installed = path.join(home, "fixture");
  await mkdir(installed);
  await _aofApplication.assets.work.init.initWork({ targetDir: installed, runtimes: ["claude", "codex", "opencode"] });
  try {
    const dry = spawnCliSync(process.execPath, [path.join(REPO_ROOT, "packages", "core", "bin", "aof.mjs"), "work", "update", "--dry-run", "--json"], {
      cwd: installed,
      encoding: "utf8",
      env: { ...process.env, AOF_GLOBAL_HOME: home },
    });
    assert.equal(dry.status, 0, dry.stderr);
    const { summary } = JSON.parse(dry.stdout);
    for (const key of ["created", "updated", "deleted", "drift-warning"]) assert.equal(summary[key], 0, `summary.${key}`);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
  const stop = "**`--thinking <level>` is a STOP, never a setting.**";
  const renders = {
    continue: [".claude/commands/aof/continue.md", ".agents/skills/aof-continue/SKILL.md", ".opencode/commands/aof/continue.md"],
    refine: [".claude/commands/aof/refine.md", ".agents/skills/aof-refine/SKILL.md", ".opencode/commands/aof/refine.md"],
    verify: [".claude/commands/aof/verify.md", ".agents/skills/aof-verify/SKILL.md", ".opencode/commands/aof/verify.md"],
  };
  // The renders are this repository's own, so they are compared with the source of the prompt version it renders
  // (version 2 since aa69257b, under `packages/acd/assets/v2/`).
  const ownVersion = JSON.parse(await readFile(path.join(REPO_ROOT, ".aof", "aof.config.json"), "utf8")).version;
  const commandsDir = path.join(REPO_ROOT, "packages", "acd", "assets", ...(ownVersion === "2" ? ["v2"] : []), "commands");
  for (const [command, files] of Object.entries(renders)) {
    const source = await readFile(path.join(commandsDir, `${command}.md`), "utf8");
    const paragraph = source.slice(source.indexOf(stop), source.indexOf("</config>", source.indexOf(stop))).trim();
    assert.ok(paragraph.length > stop.length, `${command}: the source carries the stop`);
    for (const file of files) {
      const rendered = readBundleProse(file, REPO_ROOT).replace(/\r\n/gu, "\n");
      if (file.startsWith(".agents/")) {
        if (ownVersion === "2") {
          // Version 2 states the same stop in its own procedure: no mint, effort set in the native client, re-run.
          assert.match(rendered, /With `--thinking <level>`, stop before minting or editing\. Set the reasoning effort in the native Codex client, then re-run \$aof-[\w-]+ without the flag\./u, `${file}: the version 2 stop`);
        } else {
          assert.match(rendered, /Session effort is fixed at launch/u);
          assert.match(rendered, /stop before minting/u);
          assert.match(rendered, /Restart the Codex session\/client/u);
        }
        assert.doesNotMatch(rendered, /(?<!\w)\/effort/u);
      } else assert.ok(rendered.includes(paragraph), `${file} carries the --thinking stop as the source does`);
    }
  }
}

async function rendersPortableResources() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [
        { kind: "skill", id: "context", description: "Context", body: "Use project context." },
        { kind: "command", id: "prime", description: "Prime", prompt: "Map the repository.", runtimes: ["claude"] },
        { kind: "agent", id: "reviewer", description: "Review", model: "opus", tools: ["Read", "Grep"], instructions: "Review the diff." }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.equal(writes.length, 7);

    const claudeCommand = await readFile(path.join(targetDir, ".claude", "commands", "prime.md"), "utf8");
    const codexGitignore = await readFile(path.join(targetDir, ".codex", ".gitignore"), "utf8");
    const claudeAgent = await readFile(path.join(targetDir, ".claude", "agents", "reviewer.md"), "utf8");
    const codexAgent = await readFile(path.join(targetDir, ".codex", "agents", "reviewer.toml"), "utf8");

    assert.match(claudeCommand, /aof-generated: true/);
    assert.match(claudeCommand, /aof-invocation: \/prime/);
    assert.match(codexGitignore, /!\.gitignore/);
    assert.match(claudeAgent, /^model: opus$/m);
    assert.match(claudeAgent, /^tools: Read, Grep$/m);
    assert.match(codexAgent, /^name = "reviewer"$/m);
    assert.match(codexAgent, /^description = "Review"$/m);
    assert.doesNotMatch(codexAgent, /^model =/m);
    assert.doesNotMatch(codexAgent, /^tools:/m);
    assert.doesNotMatch(codexAgent, /^aof-generated:/m);
    assert.doesNotMatch(codexAgent, /^aof-runtime:/m);
    assert.match(codexAgent, /^# aof-generated: true; aof-runtime: codex/m);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersOpenCodeCommands() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [
        { kind: "command", id: "prime", description: "Prime", runtimes: ["opencode"], body: "Map the repository." },
        { kind: "command", id: "migrate", description: "Migrate", commandNamespace: "aof", runtimes: ["opencode"], body: "Run the migration." }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.ok(writes.some((w) => w.path.endsWith(path.join(".opencode", "commands", "prime.md"))));

    const openCodeCommand = await readFile(path.join(targetDir, ".opencode", "commands", "prime.md"), "utf8");
    const openCodeNamespaced = await readFile(path.join(targetDir, ".opencode", "commands", "aof", "migrate.md"), "utf8");

    assert.match(openCodeCommand, /^description: Prime$/m);
    assert.match(openCodeCommand, /Map the repository\./);
    assert.doesNotMatch(openCodeCommand, /^aof-invocation:/m);
    assert.doesNotMatch(openCodeCommand, /^aof-runtime:/m);
    assert.doesNotMatch(openCodeCommand, /^aof-generated:/m);

    assert.match(openCodeNamespaced, /^description: Migrate$/m);
    assert.match(openCodeNamespaced, /Run the migration\./);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersOpenCodeHooks() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      hooks: [
        {
          id: "test-after-write",
          event: "PostToolUse",
          matcher: "Write",
          command: "npm test",
          runtimes: ["opencode"]
        },
        {
          id: "session-ping",
          event: "SessionStart",
          command: "aof session start",
          runtimes: ["opencode"]
        }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.ok(writes.some((w) => w.path.endsWith(path.join(".opencode", "plugins", "aof-test-after-write.js"))));
    assert.ok(writes.some((w) => w.path.endsWith(path.join(".opencode", "plugins", "aof-session-ping.js"))));

    const afterWrite = await readFile(path.join(targetDir, ".opencode", "plugins", "aof-test-after-write.js"), "utf8");
    const sessionPing = await readFile(path.join(targetDir, ".opencode", "plugins", "aof-session-ping.js"), "utf8");

    // Self-identifying marker (comment-form stamp).
    assert.match(afterWrite, /\/\/ aof-generated: true; aof-runtime: opencode; aof-hook: test-after-write/);
    // Event mapping: PostToolUse -> tool.execute.after; SessionStart -> session.created.
    assert.match(afterWrite, /"tool\.execute\.after": async/);
    assert.match(sessionPing, /"session\.created": async/);
    // The command is tokenised into the Bun `$` invocation.
    assert.ok(afterWrite.includes('await $`${["npm","test"]}`;'));
    assert.ok(sessionPing.includes('await $`${["aof","session","start"]}`;'));
    // A matcher becomes a tool guard on tool events.
    assert.ok(afterWrite.includes('if (input.tool && !/Write/.test(input.tool)) return;'));
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersRuleGuidance() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [
        { kind: "rule", id: "project-rules", description: "Rules", paths: ["src"], body: "Use scoped patterns." }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.equal(writes.length, 3);

    const claudeRule = await readFile(path.join(targetDir, ".claude", "rules", "project-rules.md"), "utf8");
    const codexAgents = await readFile(path.join(targetDir, "src", "AGENTS.md"), "utf8");

    assert.match(claudeRule, /paths: src/);
    assert.match(claudeRule, /Use scoped patterns/);
    assert.match(codexAgents, /# project-rules/);
    assert.match(codexAgents, /Use scoped patterns/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function appliesRuntimeOverrideBodies() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [
        {
          kind: "skill",
          id: "context",
          body: "Shared body.",
          overrides: {
            codex: { body: "Codex body." }
          }
        }
      ]
    });

    await applyConfig(config, { targetDir, runtimes: ["codex"] });
    const codexSkill = await readFile(path.join(targetDir, ".agents", "skills", "context", "SKILL.md"), "utf8");

    assert.match(codexSkill, /Codex body/);
    assert.doesNotMatch(codexSkill, /Shared body/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function appliesRuntimeOverridesAcrossKinds() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [
        {
          kind: "skill",
          id: "context",
          body: "Shared skill.",
          overrides: { claude: { body: "Claude skill." } }
        },
        {
          kind: "command",
          id: "prime",
          prompt: "Shared command.",
          runtimes: ["claude"],
          overrides: { claude: { prompt: "Claude command.", description: "Claude prime" } }
        },
        {
          kind: "agent",
          id: "reviewer",
          instructions: "Shared agent.",
          overrides: { claude: { instructions: "Claude agent.", model: "sonnet" } }
        },
        {
          kind: "rule",
          id: "guidance",
          body: "Shared rule.",
          overrides: { codex: { body: "Codex rule.", paths: ["src"] } }
        }
      ]
    });

    await applyConfig(config, { targetDir });
    assert.match(await readFile(path.join(targetDir, ".claude", "skills", "context", "SKILL.md"), "utf8"), /Claude skill/);
    assert.match(await readFile(path.join(targetDir, ".claude", "commands", "prime.md"), "utf8"), /Claude command/);
    assert.match(await readFile(path.join(targetDir, ".claude", "agents", "reviewer.md"), "utf8"), /model: sonnet/);
    assert.match(await readFile(path.join(targetDir, "src", "AGENTS.md"), "utf8"), /Codex rule/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function respectsResourceRuntimeFilters() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [
        { kind: "skill", id: "codex-only", runtimes: ["codex"], body: "Codex content." }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.equal(writes.length, 1);
    assert.equal(path.relative(targetDir, writes[0].path), path.join(".agents", "skills", "codex-only", "SKILL.md"));
    assert.ok(!existsSync(path.join(targetDir, ".codex", "skills")));
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersExpandedDslRuntimeOutputs() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [],
      mcpServers: [
        {
          id: "docs",
          transport: "http",
          url: "https://example.test/mcp",
          headers: { Authorization: "Bearer ${TOKEN}" }
        },
        {
          id: "local-tools",
          transport: "stdio",
          command: "node",
          args: ["server.mjs"],
          env: { NODE_ENV: "test" },
          runtimes: ["codex"]
        }
      ],
      hooks: [
        { id: "test-after-write", event: "PostToolUse", matcher: "Write", command: "npm test" }
      ],
      projectDocs: [
        { id: "root", targets: ["AGENTS.md", "CLAUDE.md"], body: "Use generated guidance." }
      ],
      settings: {
        claude: { permissions: { allow: ["Bash(npm test)"] } },
        codex: { model: "gpt-5.4" }
      }
    });

    const writes = await applyConfig(config, { targetDir });
    // m43 / ADR-002 AC11 - SIX, not eight. `.claude/settings.json` is CO-AUTHORED and
    // is no longer rendered whole-file at all (and with it goes the `.claude/.gitignore`
    // this config's only other `.claude/` output would have triggered). Nothing is
    // lost: the claude hook and the `settings.claude` keys travel through the surgical
    // merge instead, asserted below.
    assert.equal(writes.length, 6);
    assert.equal(
      existsSync(path.join(targetDir, ".claude", "settings.json")),
      false,
      "the render engine must never write the co-authored .claude/settings.json (ADR-002)",
    );
    // ADR-013/C1 — the merge is fed the UNION of the bundle's claude hooks and this
    // config's, so `bundleHooks: []` isolates the config half this test is about.
    const patch = claudeSettingsPatch(config, { targetDir, bundleHooks: [] });
    assert.equal(patch.hooks.length, 1, "the claude hook still reaches the file - through the merge");
    assert.equal(patch.hooks[0].event, "PostToolUse");
    assert.deepEqual(patch.settings, { permissions: { allow: ["Bash(npm test)"] } }, "settings.claude still reaches the file - through the merge");

    const claudeMcp = await readFile(path.join(targetDir, ".mcp.json"), "utf8");
    const codexConfig = await readFile(path.join(targetDir, ".codex", "config.toml"), "utf8");
    const agents = await readFile(path.join(targetDir, "AGENTS.md"), "utf8");
    const codexHooks = JSON.parse(await readFile(path.join(targetDir, ".codex", "hooks.json"), "utf8"));
    const claudeDoc = await readFile(path.join(targetDir, "CLAUDE.md"), "utf8");

    assert.match(claudeMcp, /"docs"/);
    assert.match(claudeMcp, /"type": "http"/);
    assert.match(codexConfig, /\[mcp_servers\.docs\]/);
    assert.doesNotMatch(codexConfig, /\[\[hooks\.PostToolUse\]\]/);
    assert.equal(codexHooks.hooks.PostToolUse[0].hooks[0].command, "npm test");
    assert.doesNotMatch(codexConfig, /approval_policy =/, "154/04: asset application cannot author execution access");
    assert.match(codexConfig, /model = "gpt-5.4"/);
    assert.match(agents, /Use generated guidance/);
    assert.match(claudeDoc, /Use generated guidance/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersWorkflowFiles() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      resources: [],
      workflows: [
        {
          id: "audit",
          body: "Run the shared audit workflow.",
          runtimes: ["claude", "codex"]
        }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.equal(writes.length, 4);

    const claudeWorkflow = await readFile(path.join(targetDir, ".claude", "aof", "workflows", "audit.md"), "utf8");
    const codexWorkflow = await readFile(path.join(targetDir, ".codex", "aof", "workflows", "audit.md"), "utf8");
    assert.match(claudeWorkflow, /Generated by AOF/);
    assert.match(claudeWorkflow, /Run the shared audit workflow/);
    assert.match(codexWorkflow, /Run the shared audit workflow/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersWorkflowBackedWrapperDefaults() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      workflows: [
        {
          id: "audit",
          body: "Run the shared audit workflow.",
          argumentHint: "<milestone>",
          arguments: [
            { name: "milestone", description: "Milestone number", required: true }
          ]
        }
      ],
      resources: [
        {
          kind: "command",
          id: "audit",
          description: "Audit milestone",
          workflow: "audit",
          runtimes: ["claude"],
          argumentOverrides: {
            milestone: { description: "Claude milestone id" }
          }
        },
        {
          kind: "skill",
          id: "audit",
          description: "Audit milestone",
          workflow: "audit",
          runtimes: ["codex"]
        }
      ]
    });

    const writes = await applyConfig(config, { targetDir });
    assert.equal(writes.length, 6);

    const claudeCommand = await readFile(path.join(targetDir, ".claude", "commands", "audit.md"), "utf8");
    const codexSkill = await readFile(path.join(targetDir, ".agents", "skills", "audit", "SKILL.md"), "utf8");
    assert.match(claudeCommand, /\.claude\/aof\/workflows\/audit\.md/);
    assert.match(claudeCommand, /Argument hint: `<milestone>`/);
    assert.match(claudeCommand, /`milestone` \(required\): Claude milestone id/);
    assert.match(codexSkill, /\.codex\/aof\/workflows\/audit\.md/);
    assert.match(codexSkill, /`milestone` \(required\): Milestone number/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}

async function rendersAssetReferencePlaceholders() {
  const targetDir = await mkdtemp(path.join(os.tmpdir(), "aof-"));
  try {
    const config = await resolveConfig({
      name: "demo",
      workflows: [
        {
          id: "audit",
          body: "Run the shared audit and call {{skills.ci}}.",
          runtimes: ["claude", "codex"]
        }
      ],
      resources: [
        {
          kind: "skill",
          id: "ci",
          body: "Run CI.",
          runtimes: ["claude", "codex"]
        },
        {
          kind: "skill",
          id: "review",
          body: "Use {{ skills.ci }} and {{workflows.audit}}.",
          runtimes: ["claude", "codex"],
          overrides: {
            codex: { body: "Codex uses {{skills.ci}} plus {{ workflows.audit }}." }
          }
        }
      ]
    });

    await applyConfig(config, { targetDir });

    const claudeReview = await readFile(path.join(targetDir, ".claude", "skills", "review", "SKILL.md"), "utf8");
    const codexReview = await readFile(path.join(targetDir, ".agents", "skills", "review", "SKILL.md"), "utf8");
    const codexWorkflow = await readFile(path.join(targetDir, ".codex", "aof", "workflows", "audit.md"), "utf8");

    assert.match(claudeReview, /\.claude\/skills\/ci\/SKILL\.md/);
    assert.match(claudeReview, /\.claude\/aof\/workflows\/audit\.md/);
    assert.match(codexReview, /\.agents\/skills\/ci\/SKILL\.md/);
    assert.match(codexReview, /\.codex\/aof\/workflows\/audit\.md/);
    assert.match(codexWorkflow, /\.agents\/skills\/ci\/SKILL\.md/);
    assert.doesNotMatch(codexReview, /\{\{/);
  } finally {
    await rm(targetDir, { recursive: true, force: true });
  }
}
