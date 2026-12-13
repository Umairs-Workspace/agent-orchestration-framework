// Fitness function for milestone 01 / ADR-001, ADR-002:
// "The bundle root contains exactly the declared ACD actor set — the 8 agents,
//  the documented ACD commands, and the milestone templates — with no undeclared
//  file in the bundle root and no declared member missing on disk."
//
// Load the descriptor; assert the declared-member set == the set of member files
// in the bundle root, and assert the declared agent ids equal the 8 ACD actors.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { readDescriptor, bundleRoot, loadBundle, renderBundleOutputsWithConfig, PROMPT_OVERLAY_FILE } from "../../../packages/core/src/work/bundle.mjs";
import { FROZEN_SET_OVERLAY_FILE } from "../../../packages/core/src/frozen-set.mjs";
import { assetPath, readAssetText } from "../../../packages/core/src/asset-base.mjs";

// 169/ADR-004 — a member is read from its OWN package's assets: core's members from the bundle root,
// an integration's from that package's assets/. Each root's files are checked against the members
// it owns, so neither tree may hold an undeclared file or miss a declared one.
// 169/ADR-007 — an integration's fragment may also declare `packageFiles`: files its package ships
// for its own verbs, which core never renders. They are declared, so they count as declared here.
function memberRoots(descriptor) {
  const roots = new Map();
  for (const member of descriptor.members) {
    const assetClass = member.assetClass ?? "bundle";
    if (!roots.has(assetClass)) {
      const packageFiles = assetClass === "bundle" ? [] : JSON.parse(readAssetText(assetClass, "bundle.json")).packageFiles ?? [];
      roots.set(assetClass, { root: assetPath(assetClass), descriptor: { members: [], references: assetClass === "bundle" ? descriptor.references : [], packageFiles } });
    }
    roots.get(assetClass).descriptor.members.push(member);
  }
  // The prompt version 2 overlay (`v2/bundle.json`) declares members too: the ones that stand in
  // for a version 1 member and the ones only version 2 installs. They are the methodology's own, so
  // their files are checked against the bundle root exactly as a base member's are — a version 2
  // file nothing declares is as undeclared as a version 1 one.
  const overlay = JSON.parse(readAssetText("bundle", PROMPT_OVERLAY_FILE));
  for (const member of [...(overlay.replace ?? []), ...(overlay.add ?? [])]) roots.get("bundle").descriptor.members.push(member);
  roots.get("bundle").descriptor.references.push(...(overlay.references ?? []));
  return [...roots.values()];
}

// The 8 ACD agents (product-owner, researcher, architect, designer, developer,
// qa, security, compliance) — the frozen actor set.
const ACD_AGENT_IDS = [
  "aof-architect",
  "aof-compliance",
  "aof-designer",
  "aof-developer",
  "aof-product-owner",
  "aof-qa",
  "aof-researcher",
  "aof-security"
].sort();

// Files in the bundle root that are bundle MACHINERY, not declared members. The version 2
// frozen-set overlay (225/ADR-002) is read by the loader at compile time and never installed.
const NON_MEMBER_FILES = new Set(["bundle.json", "manifest.json", PROMPT_OVERLAY_FILE, FROZEN_SET_OVERLAY_FILE]);

function declaredBundleFiles(descriptor, root) {
  const files = new Set();
  const add = file => files.add(file.replaceAll("\\", "/"));
  for (const member of descriptor.members) {
    if (member.file) add(member.file);
    else if (member.dir) for (const name of readdirSync(path.join(root, member.dir))) add(`${member.dir}/${name}`);
    // 192/ADR-002 §3 — a fragment for a slot only an authored variant carries has that runtime's body alone.
    else if (member.kind === "fragment" && Object.values(member.variants ?? {}).some((variant) => variant?.file)) { /* its bodies are added below */ }
    else throw new Error(`declared member ${member.id} names neither a file nor a dir`);
    for (const variant of Object.values(member.variants ?? {})) {
      if (!variant) continue;
      add(variant.file);
      for (const attached of variant.associatedFiles ?? []) add(attached.file);
    }
  }
  for (const reference of descriptor.references ?? []) add(reference.file);
  for (const file of descriptor.packageFiles ?? []) add(file);
  return [...files].sort();
}

// Recursively collect every file under the bundle root, relative + forward-slashed.
function bundleFiles(root) {
  const files = [];
  const walk = (dir, prefix) => {
    for (const name of readdirSync(dir)) {
      const abs = path.join(dir, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      if (statSync(abs).isDirectory()) walk(abs, rel);
      else files.push(rel);
    }
  };
  walk(root, "");
  return files;
}

// FF-22701 and FF-22702 exercise the installed Codex members and their versioned attachments.
const commands = ["build", "refine", "review", "verify"];
const marker = "<!-- aof-prompt-version: 2 -->";
const contract = ".codex/aof/workflows/workflow-contract-v2.md";

function renderCodexMembers(config, change) {
  const readOverlay = () => {
    const overlay = JSON.parse(readAssetText("bundle", PROMPT_OVERLAY_FILE));
    change?.(overlay);
    return overlay;
  };
  const bundle = loadBundle({ config, readOverlay });
  return new Map(renderBundleOutputsWithConfig(bundle, config, { runtimes: ["codex"] })
    .map(({ path, content }) => [path.replaceAll("\\", "/"), content]));
}

function checkLifecycle(files) {
  assert.ok(files.has(contract), contract);
  for (const command of commands) {
    const dir = `.agents/skills/aof-${command}`;
    const entry = files.get(`${dir}/SKILL.md`);
    assert.ok(entry.includes(marker) && entry.includes(contract) && entry.includes("procedure.md"), command);
    assert.ok(files.get(`${dir}/procedure.md`)?.includes(marker), `${command} procedure needs the v2 marker`);
  }
}

function checkReview(files) {
  assert.ok(!files.has(".codex/agents/aof-judge.toml"), "unexpected Codex judge TOML");
  assert.match(files.get(contract), /inline self-review/u);
  assert.match(files.get(contract), /fresh Codex session/u);
}

export const archTests = [
  {
    name: "arch/ADR-001: the bundle declares exactly the 8 ACD agents",
    run: async () => {
      const declaredAgents = readDescriptor()
        .members.filter((m) => m.kind === "agent")
        .map((m) => m.id)
        .sort();
      assert.deepEqual(declaredAgents, ACD_AGENT_IDS, "declared agent ids equal the 8 ACD actors");
    }
  },
  {
    name: "arch/ADR-001/002: declared-member set equals the set of member files in the bundle root (no undeclared file, no missing member)",
    run: async () => {
      const root = bundleRoot();
      const owned = memberRoots(readDescriptor());
      for (const { root: memberRoot, descriptor: rootDescriptor } of owned) {
        const files = bundleFiles(memberRoot).filter((rel) => !NON_MEMBER_FILES.has(rel)).sort();
        assert.deepEqual(files, declaredBundleFiles(rootDescriptor, memberRoot), `${memberRoot}: files == declared member files`);
      }
      assert.ok(owned.length > 1, "an integration's own assets are checked too (169/ADR-004)");
      const descriptor = owned.find((entry) => entry.root === root).descriptor;

      // Every file on disk (minus machinery) must be a declared member file.
      const onDisk = bundleFiles(root).filter((rel) => !NON_MEMBER_FILES.has(rel));

      const declaredSorted = declaredBundleFiles(descriptor, root);
      const onDiskSorted = [...onDisk].sort();
      assert.deepEqual(onDiskSorted, declaredSorted, "bundle root files == declared member files");
      const missingNativeDeclarations = structuredClone(descriptor);
      for (const member of missingNativeDeclarations.members) delete member.variants;
      delete missingNativeDeclarations.references;
      assert.throws(() => assert.deepEqual(onDiskSorted, declaredBundleFiles(missingNativeDeclarations, root), "native inputs must be declared"), /native inputs must be declared/u);
    }
  },
  {
    name: "arch/ADR-001: every declared member resolves to an existing path on disk",
    run: async () => {
      for (const member of readDescriptor().members) {
        const root = assetPath(member.assetClass ?? "bundle");
        // A fragment's bodies are its common file and each runtime's (192/ADR-002 §3); one may be Codex's alone.
        const targets = member.kind === "fragment"
          ? [member.file, ...Object.values(member.variants ?? {}).map((variant) => variant?.file)].filter(Boolean)
          : [member.file ?? member.dir];
        assert.ok(targets.length > 0, `member ${member.id} names a path`);
        for (const target of targets) assert.doesNotThrow(() => statSync(path.join(root, target)), `member ${member.id} exists at ${target}`);
      }
    }
  },
  { name: "arch/FF-22701 Codex v2 installs four native skills and their versioned attachments", run() {
    const legacy = renderCodexMembers({});
    assert.deepEqual(renderCodexMembers({ version: 1 }), legacy);
    assert.ok(!legacy.has(contract));
    checkLifecycle(renderCodexMembers({ version: 2 }));
    const stale = renderCodexMembers({ version: 2 }, overlay => {
      overlay.replace.find(member => member.id === "review").variants.codex.associatedFiles[0].file = "variants/codex/workflow.md";
    });
    assert.throws(() => checkLifecycle(stale), /review procedure needs the v2 marker/u);
  } },
  { name: "arch/FF-22702 Codex review follows the installed route even with a judge model pin", run() {
    const config = { version: 2, work: { agents: { runtimes: { codex: { models: { "aof-judge": "gpt-6.2-sol" } } } } } };
    checkReview(renderCodexMembers(config));
    const exposed = renderCodexMembers(config, overlay => overlay.add.find(member => member.id === "aof-judge").runtimes.push("codex"));
    assert.throws(() => checkReview(exposed), /unexpected Codex judge TOML/u);
  } },
];

archTests.push({
  name: "arch/230 FF-23002 · tier policy and installed asset validation have single owners",
  async run() {
    const source = file => readFileSync(new URL("../../../" + file, import.meta.url), "utf8");
    for (const file of ["packages/core/src/work/bundle.mjs", "packages/core/src/application/bindings/config-inspect.mjs"]) {
      const text = source(file);
      assert.match(text, /import \{[^}]*incompatibleCodexHelperModel[^}]*\} from "@aof\/execution\/runtime-selection"/u);
      assert.match(text, /incompatibleCodexHelperModel\(/u);
    }
    assert.match(source("packages/execution/src/runtime-selection.mjs"), /incompatibleCodexHelperModel\(config, role, roleModels\[role\]\)/u);
    for (const file of ["commands/drive", "commands/runtime-invocation", "wave"]) {
      assert.match(source("packages/work-loop/src/" + file + ".mjs"), /import \{ validateNativeAssets \} from ["'].*runtime-assets\.mjs/u);
    }
  },
}, {
  name: "230/01 E7 E8 · installed and operator guides explain named profiles, task names and inline review",
  async run() {
    const config = { version: 2 };
    const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes: ["codex"] });
    const installed = outputs.find(entry => entry.path.replaceAll("\\", "/") === ".aof/guides/delegation.md").content;
    const operator = readFileSync(new URL("../../../wiki/planning/work-prompts-v2/prompt-version-2.md", import.meta.url), "utf8");
    for (const text of [installed, operator]) {
      assert.match(text, /named profiles[^]*select the `aof-helper-light` profile/u);
      assert.match(text, /only task names, work inline/u);
      assert.match(text, /does not prove which model ran/u);
      assert.match(text, /inline self-review/u);
    }
    for (const phase of ["refine", "build", "review", "verify"]) assert.ok(operator.includes("$aof-" + phase));
  },
});
