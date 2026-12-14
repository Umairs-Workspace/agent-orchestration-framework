// The ACD bundle loader (milestone 01 / story 00).
//
// ADR-001: the built-in ACD bundle is located RELATIVE TO THIS MODULE via
// `import.meta.url` — never `process.cwd()` and never a consumer config value,
// so the installed CLI finds the same bundle from any working directory.
// ADR-003: the loader presents the bundle as a standard aof `config`-shaped
// object so `renderConfigOutputs` / `createRenderPlan` consume it UNCHANGED.
// ADR-006: each member (resource, hook, or template) declares its target
// runtimes per the capability matrix.
// ADR-007: command members carry `commandNamespace: "aof"`, a declared data
// property the (general) adapter rule keys on — not a bundle branch in the engine.
//
// milestone 28 / story 00 (ADR-003): the resolution root routes through the ONE
// SEA-safe asset-base seam (src/asset-base.mjs) instead of joining a path off a
// bare import.meta.url — dev behaviour is byte-for-byte unchanged (assetBase's
// dev branch IS the prior import.meta.url resolution); a packaged binary reads
// the sidecar `bundle/` tree instead. The per-file readdirSync/readFileSync
// walkers below resolve through the seam's readAssetText/listAssetMembers.
import path from "node:path";
import { hashContent } from "../lock.mjs";
import { renderConfigOutputs } from "../adapters.mjs";
import { RUNTIMES } from "../model.mjs";
import { installableBundleResources } from "./bundle-runtime.mjs";
import { incompatibleCodexHelperModel } from "@aof/execution/runtime-selection";
import { normalizeEffort } from "@aof/execution/session-model";
import { assetBase, readAssetText, listAssetMembers, packageAssetClass } from "../asset-base.mjs";
import { INTEGRATIONS } from "../integrations.mjs";
import { PRACTICES } from "../practices.mjs";
import { methodologyFile } from "../methodology.mjs";
import { PROMPT_VERSIONS, promptVersionFromConfig } from "@aof/contracts/agent-mode";
import { applyFrozenAgentScopes, bundledFrozenSet, compileFrozenSet, mergeFrozenSetOverlay, readFrozenSetOverlayText } from "../frozen-set.mjs";
import { COMMON, composeText, contributionFaults, fragmentSection, practiceStates, selectFragments, templateVariantFaults, templateVariantsOn } from "./bundle-compose.mjs";

// ADR-005 comment-form stamp: every template-rendered file declares itself
// aof-managed in-band (the comment family, since templates carry no resource
// frontmatter of the renderer's own).
export const TEMPLATE_STAMP = "<!-- aof-generated: bundle -->";

// --- location (ADR-001, re-homed through the ADR-003 seam) ------------------
// Resolved through the ONE asset-base seam. `acd-bundle-location` asserts the
// import.meta.url resolution now lives INSIDE src/asset-base.mjs and that
// bundleRoot() routes through assetBase() (the planned m28 co-touch).
export function bundleRoot() {
  return assetBase("bundle");
}

// --- descriptor -------------------------------------------------------------
// Chore 207 — core's own `assets/bundle.json` declares only runtime plumbing (its hooks, read from
// the `core` asset class). The methodology's descriptor (`@aof/acd`, named by methodology.mjs) is
// appended to it: its members, practices and references, read from the `bundle` asset class, which
// is why its members carry no `assetClass` of their own.
//
// 169/ADR-004 — that descriptor, with each integration's `assets/bundle.json` members
// appended. An appended member records its owning integration (`integration`, the id ADR-005 gates
// on) and the asset class its text is read from (`assetClass`); the methodology's carry neither. A
// contributed id that is already declared is refused here, at load, naming the member and package.
//
// 179/ADR-004 §4 — each practice's members are appended after the integrations', with an
// `assetClass` and NO `integration` key: a practice's whole members are opted into per invocation,
// never gated by a project switch. Its fragments and template variants ARE gated, by its keys
// (192/ADR-002 §8, ADR-004). `readFragment` reads one contributor's fragment; it is a parameter so
// a test can hand in a fragment no installed package ships.
const readPackageFragment = (assetClass) => JSON.parse(readAssetText(assetClass, "bundle.json"));

const readCoreDescriptor = () => JSON.parse(readAssetText("core", "bundle.json"));
const readMethodologyDescriptor = () => JSON.parse(readAssetText("bundle", "bundle.json"));

export function readDescriptor({ integrations = INTEGRATIONS, practices = PRACTICES, readFragment = readPackageFragment, readCore = readCoreDescriptor, readMethodology = readMethodologyDescriptor } = {}) {
  const core = readCore();
  const methodology = readMethodology();
  const descriptor = { ...methodology, practices: [], members: [] };
  const declared = new Map();
  // 192/ADR-002 §1 — a bundle fragment may declare practices: an id unique across every
  // contributor, and the keys that turn it on. Each carries the package that declared it.
  const declaredPractices = new Map();
  const declarePractices = (list, contributor) => {
    for (const practice of list ?? []) {
      if (declaredPractices.has(practice.id)) {
        throw new Error(`Practice "${practice.id}" contributed by ${contributor} is already declared by ${declaredPractices.get(practice.id)}.`);
      }
      declaredPractices.set(practice.id, contributor);
      descriptor.practices.push({ ...practice, contributor });
    }
  };
  // The base (core and the methodology) may reuse an id across kinds among its own members, as
  // `prototype` is both a command and a template; a contributed fragment may not.
  const declareMembers = (list, contributor, stamp, { base = false } = {}) => {
    for (const member of list ?? []) {
      if (declared.has(member.id) && !(base && declared.get(member.id) === contributor)) {
        throw new Error(`Bundle member "${member.id}" contributed by ${contributor} is already declared by ${declared.get(member.id)}.`);
      }
      declared.set(member.id, contributor);
      descriptor.members.push({ ...member, ...stamp });
    }
  };
  // The base is labelled `core` in every refusal, the methodology's members included: a contributed
  // fragment collides with the base, and 192/02 E7 names the build brief "contributed by core".
  declarePractices(core.practices, "core");
  declareMembers(core.members, "core", { assetClass: "core" }, { base: true });
  declarePractices(methodology.practices, "core");
  declareMembers(methodology.members, "core", {}, { base: true });
  const contributors = [
    ...integrations.map((contribution) => ({ contribution, integration: contribution.id })),
    ...practices.map((contribution) => ({ contribution, integration: null })),
  ];
  for (const { contribution, integration } of contributors) {
    if (!contribution.assets?.package) continue;
    const assetClass = packageAssetClass(contribution.assets.package);
    const fragment = readFragment(assetClass);
    declarePractices(fragment.practices, contribution.name);
    declareMembers(fragment.members, contribution.name, { ...(integration ? { integration } : {}), assetClass });
  }
  return descriptor;
}

// --- prompt version ----------------------------------------------------------
// A project's top-level `"version"` selects a generation of the bundle's prompts
// (`@aof/contracts/agent-mode`). Version 1 is the descriptor above, untouched: this function
// returns the very object it was handed, so every reader that passes no config, and every project
// that never wrote the key, is rendered what it always was.
//
// Version 2 is that descriptor with ONE overlay applied, the methodology's `promptOverlay` file
// (named on its contribution, so this module spells no asset path of the methodology's):
//
//   - `remove`  — `kind:id` keys of members version 2 does not install;
//   - `replace` — members that stand in for the member of the same kind and id, at its position,
//                 so a command keeps its place in every listing while its text changes;
//   - `add`     — members only version 2 installs, appended after the base's.
//
// The overlay is refused at load, by name, when it cannot mean what it says: a `remove` or
// `replace` that names no member, an `add` whose kind and id are already declared, or one key
// named twice. A silent no-op there would install the first generation's file under the second's
// name. Overlay members are the methodology's own (the `bundle` asset class), so they carry no
// `assetClass`; their files live beside the overlay and no version 1 file is edited to make room.
export const PROMPT_OVERLAY_FILE = methodologyFile("promptOverlay");

const readPromptOverlay = () => JSON.parse(readAssetText("bundle", PROMPT_OVERLAY_FILE));
const memberKey = (member) => `${member.kind}:${member.id}`;

export function applyPromptVersion(descriptor, config = {}, { readOverlay = readPromptOverlay } = {}) {
  if (promptVersionFromConfig(config) !== 2) return descriptor;
  const overlay = readOverlay();
  const refuse = (message) => { throw new Error(`Prompt version 2 overlay (${PROMPT_OVERLAY_FILE}): ${message}`); };
  const base = new Set(descriptor.members.map(memberKey));
  const named = new Set();
  const once = (key, list) => {
    if (named.has(key)) refuse(`"${key}" is named more than once; one member can be removed, replaced or added once.`);
    named.add(key);
    return list;
  };
  const removed = new Set();
  for (const key of overlay.remove ?? []) {
    once(key, "remove");
    if (!base.has(key)) refuse(`remove names "${key}", which no bundle member declares.`);
    removed.add(key);
  }
  const replaced = new Map();
  for (const member of overlay.replace ?? []) {
    const key = memberKey(member);
    once(key, "replace");
    if (!base.has(key)) refuse(`replace names "${key}", which no bundle member declares; a new member belongs under add.`);
    replaced.set(key, member);
  }
  const added = [];
  for (const member of overlay.add ?? []) {
    const key = memberKey(member);
    once(key, "add");
    if (base.has(key)) refuse(`add names "${key}", which is already declared; a changed member belongs under replace.`);
    added.push(member);
  }
  const members = descriptor.members
    .filter((member) => !removed.has(memberKey(member)))
    .map((member) => (replaced.has(memberKey(member)) ? { ...replaced.get(memberKey(member)) } : member));
  return {
    ...descriptor,
    members: [...members, ...added.map((member) => ({ ...member }))],
    references: [...(descriptor.references ?? []), ...(overlay.references ?? [])],
    promptVersion: 2,
  };
}

// The asset class a member's own files are read from: its package's, core's own (`core`), or the
// methodology's (`bundle`).
function memberClass(member) {
  return member.assetClass ?? "bundle";
}

function variantText(member, runtime, { file, section }, cache, readText = readAssetText) {
  let body;
  const key = `${memberClass(member)}:${file}`;
  try {
    if (!cache.has(key)) cache.set(key, readText(memberClass(member), file));
    body = cache.get(key);
  }
  catch (error) { throw new Error(`Missing variant for ${member.kind}:${member.id} (${runtime}): ${file}`, { cause: error }); }
  if (section) {
    const pieces = body.split(`<!-- variant:${section} -->`);
    if (pieces.length !== 2) throw new Error(`Missing or repeated variant ${section} for ${member.id} (${runtime}): ${file}`);
    body = pieces[1].split(/<!-- variant:[^>]+ -->/u)[0].trim();
  }
  return body;
}

// hookMemberConfig(member) — ONE mapping from a `kind: "hook"` descriptor member to
// the config-shaped hook the renderers and the settings merge both consume.
function hookMemberConfig(member) {
  return { ...JSON.parse(readAssetText(memberClass(member), member.file)), id: member.id, runtimes: member.runtimes };
}

// loadBundleHooks() — the bundle's hook declarations ALONE, without reading the 40-odd
// agent/command/skill bodies `loadBundle()` walks. m43 / ADR-013/C1: the co-authored
// `.claude/settings.json` merge is fed the UNION of these and the project config's
// claude hooks, through one resolver (`claude-settings.mjs`), so aof cannot ship a codex
// hook to every workspace while being unable to ship a claude hook to any.
export function loadBundleHooks() {
  return readDescriptor().members.filter((member) => member.kind === "hook").map(hookMemberConfig);
}

// Minimal YAML-frontmatter reader for the migrated member files. The bundle's
// agent/command bodies carry a single leading `---`…`---` block of `key: value`
// lines (name/description/tools for agents; description/argument-hint/
// allowed-tools for commands); the body follows.
//
// Assumption: frontmatter is single-line `key: value` only. Value-less keys and
// leading-space (indented/nested) keys are silently DROPPED — these are
// controlled bundle inputs, so the simple per-line parse is sufficient.
function splitFrontmatter(raw) {
  const text = raw.replace(/^﻿/, "");
  if (!text.startsWith("---")) return { frontmatter: {}, body: text };
  const end = text.indexOf("\n---", 3);
  if (end === -1) return { frontmatter: {}, body: text };
  const block = text.slice(text.indexOf("\n") + 1, end);
  const afterMarker = text.indexOf("\n", end + 1);
  const body = afterMarker === -1 ? "" : text.slice(afterMarker + 1);
  const frontmatter = {};
  for (const rawLine of block.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    const match = /^([A-Za-z0-9_-]+):\s?(.*)$/.exec(line);
    if (!match) continue;
    frontmatter[match[1]] = match[2].trim();
  }
  return { frontmatter, body };
}

// --- loader (ADR-003) -------------------------------------------------------
// Returns a config-shaped object: `resources[]` are the agent + command members
// (consumed by renderConfigOutputs unchanged); `templates[]` are the template
// members (rendered by renderBundleTemplateOutputs to a fixed bundle location).
//
// 192/ADR-001 §4 — every text a member carries (its common body, each authored variant's body and
// each associated file) is composed for `config` before it is returned, so no reader of the bundle
// ever sees a slot marker. The default config is empty: every practice off, the canonical render the
// shipped manifest catalogues. `readText` is the asset seam, a parameter so a test can hand in the
// texts of a fixture package no installed package ships.
//
// 225/ADR-002 — at version 2 the frozen set compiled here is the shipped declaration merged with
// the methodology's frozen-set overlay, which scopes the helpers version 2 installs; at version 1
// it is the shipped declaration alone, and the overlay is never read. `readFrozenOverlay` is the
// overlay's text seam, a parameter so a test can hand in an overlay the package does not ship.
export function loadBundle({ descriptor: baseDescriptor = readDescriptor(), config = {}, readText = readAssetText, readOverlay, readFrozenOverlay = readFrozenSetOverlayText } = {}) {
  // The prompt version is applied to the descriptor before anything reads a member: version 1 hands
  // back the same object, so the default render is byte-for-byte the manifest's.
  const descriptor = applyPromptVersion(baseDescriptor, config, readOverlay ? { readOverlay } : {});
  const variantCache = new Map();
  const authored = new Map();
  const declaration = descriptor.promptVersion === 2 ? mergeFrozenSetOverlay(bundledFrozenSet(), readFrozenOverlay) : bundledFrozenSet();
  const frozenSet = compileFrozenSet(declaration);
  const resources = [];
  const templates = [];
  const hooks = [];
  const assets = [];

  for (const member of descriptor.members) {
    if (member.kind === "agent" || member.kind === "command" || member.kind === "skill") {
      // The SEA-safe asset seam (28/ADR — `acd-sea-safe-asset-base`), never a
      // path.join off an install root: the bundle rides the binary's asset base.
      const raw = readText(memberClass(member), member.file);
      const { frontmatter, body } = splitFrontmatter(raw);
      const resource = {
        id: member.id,
        kind: member.kind,
        runtimes: member.runtimes,
        name: frontmatter.name ?? member.id,
        description: frontmatter.description ?? "",
        body
      };
      if (member.integration) resource.integration = member.integration;
      // 179/ADR-007 — a member may refuse every mapped runtime it does not declare (bundle-runtime.mjs).
      if (member.mapped === false) resource.mapped = false;
      if (frontmatter.model) resource.model = frontmatter.model;
      if (member.variants) {
        resource.runtimeVariants = Object.fromEntries(Object.entries(member.variants).map(([runtime, variant]) => {
          if (variant === null) return [runtime, {}];
          authored.set(resource, [...(authored.get(resource) ?? []), runtime]);
          const { file, section, associatedFiles, ...settings } = variant;
          return [runtime, { ...settings, body: variantText(member, runtime, variant, variantCache, readText),
            ...(associatedFiles ? { associatedFiles: associatedFiles.map(attachment => ({
              path: attachment.path, content: variantText(member, runtime, attachment, variantCache, readText), resolveReferences: true
            })) } : {}) }];
        }));
      }
      if (member.kind === "agent" && frontmatter.tools) {
        resource.tools = frontmatter.tools.split(",").map((tool) => tool.trim()).filter(Boolean);
      }
      if (member.kind === "command") {
        if (frontmatter["argument-hint"]) resource.argumentHint = frontmatter["argument-hint"];
        if (member.commandNamespace) resource.commandNamespace = member.commandNamespace;
      }
      // A skill member MAY declare `disableModelInvocation` in the descriptor: the
      // codex-* delegation skills ship with it TRUE so Claude Code never
      // auto-triggers them — gpt-5.6 is opt-in-on-request (invoke `/<name>`), the
      // deterministic default that pairs with the `work.agents.delegation` toggle.
      if (member.kind === "skill" && member.disableModelInvocation === true) {
        resource.disableModelInvocation = true;
      }
      resources.push(resource);
      continue;
    }
    if (member.kind === "hook") {
      hooks.push(hookMemberConfig(member));
      continue;
    }
    if (member.kind === "template") {
      templates.push({
        id: member.id,
        kind: "template",
        dir: member.dir,
        assetClass: memberClass(member),
        files: listAssetMembers(memberClass(member), member.dir)
      });
      continue;
    }
    // m43 / ADR-002 + AC12 — the ASSET kind: an aof-EXCLUSIVE file installed
    // VERBATIM at a declared target path. The artifact-sync enqueue script is the
    // first: the hook SCRIPT ships through this (the existing content-hashed,
    // drift-protected bundle mechanism, which is correct exactly because aof owns
    // the file outright), while the hook ENTRY ships through the co-authored
    // `.claude/settings.json` MERGE. Splitting them is what keeps "a whole-file
    // render iff aof exclusively owns the file" true of every file the bundle writes.
    if (member.kind === "asset") {
      assets.push({
        id: member.id,
        kind: "asset",
        file: member.file,
        target: member.target,
        runtimes: member.runtimes,
        ...(member.integration ? { integration: member.integration } : {}),
        body: readAssetText(memberClass(member), member.file)
      });
      continue;
    }
    // 192/ADR-002 §2 — a fragment is read and placed below, once every member's texts are known;
    // 192/ADR-004 — so is a template variant, once every template's files are listed.
    if (member.kind === "fragment" || member.kind === "template-variant") continue;
    throw new Error(`Unknown bundle member kind "${member.kind}" for "${member.id}".`);
  }

  composeResources(resources, authored, descriptor, { config, readText });
  applyTemplateVariants(templates, descriptor, { config, readText });
  applyFrozenAgentScopes(resources, frozenSet);
  // Both the manifest and the install plan render these same managed references.
  const workflows = (descriptor.references ?? []).map(reference => ({
    ...reference, body: `${TEMPLATE_STAMP}\n\n${readAssetText("bundle", reference.file)}`,
  }));
  return { resources, hooks, templates, assets, workflows, descriptor, frozenSet, practices: descriptor.practices ?? [] };
}

// The package a member or fragment came from, as the load refusals name it.
function contributorOf(member) {
  const assetClass = memberClass(member);
  return assetClass.startsWith("package:") ? assetClass.slice("package:".length) : "core";
}

// Each text a resource carries, by runtime key (192/ADR-001 §2): its common body, and for each
// runtime it renders from an authored variant, that variant's body and its associated files.
function resourceTexts(resource, authoredRuntimes) {
  const texts = new Map([[COMMON, [resource.body]]]);
  for (const runtime of authoredRuntimes ?? []) {
    const variant = resource.runtimeVariants[runtime];
    texts.set(runtime, [variant.body, ...(variant.associatedFiles ?? []).map((attachment) => attachment.content)]);
  }
  return texts;
}

// A fragment's body for each runtime key it names (192/ADR-002 §3), read through the asset seam
// from its contributor's asset class. A file that cannot be read, or that holds no section for the
// slot, answers null with the reason, and the load refuses it.
function fragmentBodies(fragment, readText, cache) {
  const bodies = new Map();
  const problems = new Map();
  const sources = [
    ...(fragment.file ? [[COMMON, fragment.file, fragment.section]] : []),
    ...Object.entries(fragment.variants ?? {}).filter(([, variant]) => variant?.file).map(([runtime, variant]) => [runtime, variant.file, variant.section]),
  ];
  for (const [runtime, file, section] of sources) {
    const key = `${memberClass(fragment)}:${file}`;
    let text;
    try {
      if (!cache.has(key)) cache.set(key, readText(memberClass(fragment), file));
      text = cache.get(key);
    } catch {
      bodies.set(runtime, null);
      problems.set(runtime, `its ${runtime} body file "${file}" is missing`);
      continue;
    }
    const body = fragmentSection(text, section ?? fragment.slot);
    if (body == null) problems.set(runtime, `its ${runtime} body file "${file}" holds no section "${section ?? fragment.slot}"`);
    bodies.set(runtime, body);
  }
  return { bodies, problems };
}

// 192/ADR-001 §3, §4 + ADR-002 §6 — refuse a contribution that cannot land, then fill every slot of
// every text with the bodies of the fragments that are on for `config`, in declared order.
//
// 198/ADR-001 §4 — the common source is filled once for each runtime that renders it (every
// runtime of the matrix without an authored variant of the member), with that runtime's own
// selection. When every runtime's fill is the same, as it always is with no runtime-scoped fragment
// on, `body` is that one text, byte-for-byte today's. When they differ, `commonBodies` holds each
// runtime's, which `resolveBundleVariant` picks, and `body` is the fill with no scoped fragment in
// it, so a reader that never resolves a runtime is handed no runtime's own prose.
function composeResources(resources, authored, descriptor, { config, readText }) {
  const cache = new Map();
  const runtimeNames = Object.keys(RUNTIMES);
  const members = new Map(resources.map((resource) => [`${resource.kind}:${resource.id}`, { resource, contributor: contributorOf(descriptor.members.find((member) => member.id === resource.id) ?? {}), texts: resourceTexts(resource, authored.get(resource)) }]));
  const fragments = descriptor.members.filter((member) => member.kind === "fragment").map((member) => ({
    ...member, contributor: contributorOf(member), ...fragmentBodies(member, readText, cache),
  }));
  // 225/ADR-001 §2 — the version `applyPromptVersion` stamped, else 1: a fragment is selected, and
  // judged on its target, slot and bodies, only at the versions it is for.
  const promptVersion = descriptor.promptVersion ?? 1;
  const faults = contributionFaults({ practices: descriptor.practices ?? [], members, fragments, runtimeNames, promptVersion, promptVersionNames: [...PROMPT_VERSIONS] });
  if (faults.length > 0) throw new Error(faults.join("\n"));
  const states = practiceStates(descriptor.practices ?? [], config);
  for (const [target, { resource }] of members) {
    const fill = (key, runtime) => (text) => composeText(text, (slot) => selectFragments(fragments, states, { target, slot, runtime, promptVersion }).map((fragment) => fragment.bodies.get(key)));
    const own = authored.get(resource) ?? [];
    const common = resource.body;
    const filled = runtimeNames.filter((runtime) => !own.includes(runtime)).map((runtime) => [runtime, fill(COMMON, runtime)(common)]);
    if (filled.length > 0 && filled.every(([, body]) => body === filled[0][1])) resource.body = filled[0][1];
    else {
      resource.body = fill(COMMON, null)(common);
      if (filled.length > 0) resource.commonBodies = Object.fromEntries(filled);
    }
    for (const runtime of own) {
      const variant = resource.runtimeVariants[runtime];
      variant.body = fill(runtime, runtime)(variant.body);
      if (variant.associatedFiles) variant.associatedFiles = variant.associatedFiles.map((attachment) => ({ ...attachment, content: fill(runtime, runtime)(attachment.content) }));
    }
  }
}

// 192/ADR-004 — refuse a template variant that cannot land, then give each template the text of
// every variant of its files whose practice is on (`variantTexts`, by file name). The text is read
// here, through the asset seam, from the variant's own contributor's asset class, so the renderer
// stays a plain loop and its output path, stamp and manifest entry stay the default's. Two variants
// of one file that are both on are refused here too, so a dry run meets the refusal and nothing
// has been written when it fires.
function applyTemplateVariants(templates, descriptor, { config, readText }) {
  const variants = descriptor.members.filter((member) => member.kind === "template-variant")
    .map((member) => ({ ...member, contributor: contributorOf(member), text: variantFileText(member, readText) }));
  if (variants.length === 0) return;
  const faults = templateVariantFaults({ practices: descriptor.practices ?? [], templates: new Map(templates.map((template) => [template.id, template.files])), variants });
  if (faults.length > 0) throw new Error(faults.join("\n"));
  const { chosen, conflicts } = templateVariantsOn(variants, practiceStates(descriptor.practices ?? [], config));
  if (conflicts.length > 0) {
    throw new Error(conflicts.map((on) => {
      const [{ template, name }] = on;
      const named = on.map((variant) => `"${variant.id}" contributed by ${variant.contributor} (practice "${variant.practice}")`).join(" and ");
      return `Template variant conflict at ${templateOutputPath({ id: template }, name)}: ${named} are both on, and one file can hold one text. Turn one of the practices off.`;
    }).join("\n"));
  }
  for (const template of templates) {
    const texts = Object.fromEntries(template.files.filter((file) => chosen.has(`${template.id}/${file}`)).map((file) => [file, chosen.get(`${template.id}/${file}`).text]));
    if (Object.keys(texts).length > 0) template.variantTexts = texts;
  }
}

// A variant's own file, or null when it cannot be read. Null is not swallowed: it is the load fault
// `templateVariantFaults` names, with the variant, the file and the package.
function variantFileText(member, readText) {
  try {
    return readText(memberClass(member), member.file);
  } catch {
    return null;
  }
}

// renderBundleAssetOutputs(bundle, { runtimes }) — the asset kind's renderer, the
// structural twin of renderBundleTemplateOutputs: one output per asset member whose
// declared runtimes intersect the selected ones, at its declared target path, with
// its bytes UNCHANGED (a script is not a rendered document — a stamp would break it).
export function renderBundleAssetOutputs(bundle, options = {}) {
  const selected = options.runtimes ?? null;
  const outputs = [];
  for (const member of bundle.assets ?? []) {
    const runtimes = Array.isArray(member.runtimes) && member.runtimes.length > 0 ? member.runtimes : ["claude"];
    const runtime = selected == null ? runtimes[0] : runtimes.find((candidate) => selected.includes(candidate));
    if (runtime == null) continue;
    outputs.push({
      path: String(member.target).replaceAll("\\", "/"),
      runtime,
      resource: { id: member.id, kind: "asset" },
      content: member.body,
      body: member.body,
      hash: hashContent(member.body)
    });
  }
  return outputs;
}

// --- template rendering (ADR-005, comment-form stamp) -----------------------
// A template member is a directory of plain markdown docs. Each file renders to
// a fixed, project-agnostic location under the tool workspace
// (`.aof/templates/work/<member-id>/<file>`) with the comment-form stamp prepended —
// NOT under `wiki/` (which is one project's own convention, not every project's)
// and NOT a bare top-level `aof/`. The `work/` segment namespaces the work-item
// templates. Each rendered FILE contributes a manifest entry.
function templateOutputPath(member, file) {
  return [".aof", "templates", "work", member.id, file].join("/");
}

export function renderBundleTemplateOutputs(bundle, options = {}) {
  const runtimes = options.runtimes ?? null;
  // Templates are runtime-independent; emit once, tagged with the first selected
  // runtime in REGISTRY order (or "bundle") purely for manifest shape compatibility.
  // Registry order, not the caller's: the tag decides which ownership rule a re-init
  // applies, so `--runtime codex,claude` over a `claude,codex` install must not turn
  // the lock's own templates into unowned Codex collisions.
  const runtime = runtimes && runtimes.length > 0
    ? Object.keys(RUNTIMES).find((candidate) => runtimes.includes(candidate)) ?? runtimes[0]
    : "bundle";
  const outputs = [];
  for (const member of bundle.templates) {
    for (const file of member.files) {
      // 192/ADR-004 §2 — a variant that is on stands in for the file, at the default's own path.
      const source = member.variantTexts?.[file] ?? readAssetText(member.assetClass ?? "bundle", path.join(member.dir, file));
      const rawBody = source.replace(/^﻿/, "");
      const content = `${TEMPLATE_STAMP}\n\n${rawBody}`;
      const relativePath = templateOutputPath(member, file);
      outputs.push({
        path: relativePath,
        runtime,
        resource: { id: member.id, kind: "template", file },
        content,
        body: rawBody,
        hash: hashContent(content)
      });
    }
  }
  return outputs;
}

// --- full bundle render (resources + templates) -----------------------------
// The canonical rendered set used by the manifest generator and the fitness
// functions. Resource outputs come from the UNCHANGED render engine.
export function renderBundleOutputs(bundle, options = {}) {
  const resources = installableBundleResources(bundle.resources, options.runtimes ?? ["claude"]);
  const config = { resources, hooks: bundle.hooks ?? [], workflows: bundle.workflows ?? [], packages: [] };
  const memberKinds = new Set(["agent", "command", "skill", "hooks", "workflow"]);
  const resourceOutputs = renderConfigOutputs(config, {
    runtimes: options.runtimes,
    targetDir: options.targetDir
  }).filter((output) => memberKinds.has(output.resource?.kind));
  const templateOutputs = renderBundleTemplateOutputs(bundle, options);
  const assetOutputs = renderBundleAssetOutputs(bundle, options);
  const outputs = [...resourceOutputs, ...templateOutputs, ...assetOutputs];
  const targets = new Map();
  for (const output of outputs) {
    const target = output.path.replaceAll("\\", "/");
    const prior = targets.get(target);
    if (prior) throw new Error(`Bundle output conflict for ${output.resource.kind}:${output.resource.id} (${output.runtime}) at ${target}; also ${prior.resource.kind}:${prior.resource.id}.`);
    targets.set(target, output);
  }
  return outputs;
}

// --- per-role model override map (story 30) ---------------------------------
// The single config path a project's per-role model override lives under. Both
// the config-aware render pass (below) and the config-inspect validator read
// THIS constant, so the read/merge/validate surfaces never drift (retrospective
// R2/m06: two surfaces on the same config subtree share one accessor). The map
// is `role -> model string`; keys must be one of the 8 frozen ACD roles and are
// validated at `aof project validate` time — the render pass here is permissive
// and applies whatever role→model pairs it is handed.
export const AGENT_MODEL_MAP_PATH = "work.agents.models";

// Extract the raw per-role model override object from a project config, or an
// empty object when `work.agents.models` is absent / not a plain object. This is
// the ONE accessor both render and validation call — do not re-walk the path.
export function agentModelMap(projectConfig) {
  const map = projectConfig?.work?.agents?.models;
  if (!map || typeof map !== "object" || Array.isArray(map)) return {};
  return map;
}

// --- per-role effort map (story 141) -----------------------------------------
// The model map's twin, on the same role path (70/ADR-005: never the session path
// `work.agents.session`). `role -> effort level`; the level is normalised at render
// (`extra-high` -> `xhigh`) and a level the vocabulary does not know renders nothing —
// `aof project validate` is where it is reported. Only a PINNED role gets an `effort:`
// line: an unpinned role inherits its session's effort, which is what lets the loop's
// `--thinking` and an operator's `/effort` reach a subagent at all.
export const AGENT_EFFORT_MAP_PATH = "work.agents.effort";

export function agentEffortMap(projectConfig) {
  const map = projectConfig?.work?.agents?.effort;
  if (!map || typeof map !== "object" || Array.isArray(map)) return {};
  return map;
}

// --- config-aware bundle render (story 30, task 02a) ------------------------
// renderBundleOutputs is bundle-only: it ignores the project's aof.config.json,
// so the shipped default (task 01) always wins. This variant layers a project's
// `work.agents.models` per-role override ONTO the matching bundle resource's
// `.model` BEFORE the (unchanged) render engine runs, so the override — not the
// shipped default — drives the rendered `model:` line. An un-overridden role is
// passed through untouched and keeps its shipped default. A degenerate override
// equal to the default simply sets the same value, so the render still emits a
// single clean `model:` line (renderResource emits exactly one). The override
// value is rendered VERBATIM (an "inherit" or a pinned id is not reinterpreted).
//
// story 141 — `work.agents.effort` is merged on the same pass as `resource.effort`, which
// only the claude agent render emits.
export function renderBundleOutputsWithConfig(bundle, projectConfig, options = {}) {
  return renderBundleOutputs({ ...bundle, resources: projectBundleResources(bundle.resources, projectConfig) }, options);
}

// Use the installation renderer, including enabled practices and runtime overlays.
export function managedCodexAssets(config) {
  const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes: ["codex"] });
  return new Map(outputs.map(({ path: file, content }) => [file.replaceAll("\\", "/"), content]));
}

export function projectBundleResources(bundleResources, projectConfig) {
  const overrides = agentModelMap(projectConfig);
  const efforts = agentEffortMap(projectConfig);
  const own = (map, id) => Object.prototype.hasOwnProperty.call(map ?? {}, id);
  const resources = bundleResources.map((resource) => {
    const project = projectConfig?.resources?.find(candidate => candidate.id === resource.id && candidate.kind === resource.kind);
    const patched = { ...resource, overrides: { ...resource.overrides, ...project?.overrides } };
    if (resource.kind !== "agent") return Object.keys(patched.overrides).length ? patched : resource;
    for (const [runtime, settings] of Object.entries(projectConfig?.work?.agents?.runtimes ?? {})) {
      const role = {};
      if (own(settings.models, resource.id)) {
        const pin = settings.models[resource.id];
        role.model = runtime === "codex" && incompatibleCodexHelperModel(projectConfig, resource.id, pin) ? "inherit" : pin;
      }
      if (own(settings.effort, resource.id)) role.effort = normalizeEffort(settings.effort[resource.id]) ?? settings.effort[resource.id];
      if (Object.keys(role).length) patched.overrides[runtime] = { ...patched.overrides[runtime], ...role };
    }
    const effort = own(efforts, resource.id) ? normalizeEffort(efforts[resource.id]) : null;
    // Keep both legacy assistant projections; Codex choices have their own scope.
    for (const runtime of ["claude", "opencode"]) if (own(overrides, resource.id) || effort != null) patched.overrides[runtime] = {
      ...(own(overrides, resource.id) ? { model: overrides[resource.id] } : {}),
      ...(effort == null ? {} : { effort }), ...patched.overrides[runtime]
    };
    return Object.keys(patched.overrides).length ? patched : resource;
  });
  return resources;
}
