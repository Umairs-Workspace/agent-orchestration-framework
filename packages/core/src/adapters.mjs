import path from "node:path";
import { hashContent } from "./lock.mjs";
import { hasUnsupportedCommonHookFields } from "./adapter-warnings.mjs";
import { createAssetReferenceIndex, expandAssetReferences } from "./asset-references.mjs";
import { RUNTIMES, mergeRuntimeOverride, runtimeAssetRoot, codexGuidanceScope, codexAgentModel } from "./model.mjs";
import {
  claudeMcpJson,
  codexConfigToml,
  projectDocContent,
  codexHooksJson,
  projectDocOutputPath,
  targetForProjectDocRuntime,
  toToml
} from "./runtime-config.mjs";
import { opencodePluginFiles } from "./opencode-hooks.mjs";

export function supportedRuntimes() {
  return Object.keys(RUNTIMES);
}

export async function applyConfig(config, options = {}) {
  // Resolve lazily because the plan's pure render half imports this module.
  // Public embedding callers share the CLI's preflight, rather than a second writer.
  const { createRenderPlan, planApplyActions, executeApplyActions } = await import("./render-plan.mjs");
  const { readLock } = await import("./lock.mjs");
  const { codexOwnershipBaseline } = await import("./codex-settings.mjs");
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const outputs = await createRenderPlan(config, options);
  const previous = codexOwnershipBaseline(await readLock(path.join(targetDir, ".aof/aof.lock.json")));
  const actions = await planApplyActions(outputs, previous, options);
  if (options.dryRun) return actions.map(item => ({ path: item.absolutePath, action: item.action, reason: item.reason }));
  return executeApplyActions(actions);
}

export function renderConfigOutputs(config, options = {}) {
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const requestedRuntimes = options.runtimes ?? supportedRuntimes();
  const outputs = [];
  const workflowIndex = workflowIndexFor(config.workflows ?? []);
  const assetReferenceIndex = createAssetReferenceIndex(config.resources ?? [], config.workflows ?? []);

  for (const runtime of requestedRuntimes) {
    const adapter = RUNTIMES[runtime];
    if (!adapter) {
      throw new Error(`Unsupported runtime "${runtime}". Expected one of: ${supportedRuntimes().join(", ")}.`);
    }

    const root = options.global ? adapter.globalRoot : path.join(targetDir, adapter.localRoot);
    for (const workflow of config.workflows ?? []) {
      if (!workflow.runtimes.includes(runtime)) continue;
      outputs.push(renderedWorkflow(targetDir, root, runtime, workflow, assetReferenceIndex));
    }
    for (const resource of config.resources) {
      if (!resource.runtimes.includes(runtime)) continue;
      assertRenderableResource(runtime, resource);
      const assetRoot = runtimeAssetRoot(runtime, resource.kind, options);
      outputs.push(...renderedResourceOutputs(targetDir, options.global ? assetRoot : path.join(targetDir, assetRoot), runtime, adapter, mergeRuntimeOverride(resource, runtime), workflowIndex, assetReferenceIndex));
    }
    for (const resource of packageResourcesForRuntime(config.packages ?? [], runtime)) {
      assertRenderableResource(runtime, resource);
      const assetRoot = runtimeAssetRoot(runtime, resource.kind, options);
      outputs.push(...renderedResourceOutputs(targetDir, options.global ? assetRoot : path.join(targetDir, assetRoot), runtime, adapter, mergeRuntimeOverride(resource, runtime), workflowIndex, assetReferenceIndex));
    }
  }

  outputs.push(...renderRuntimeConfigOutputs(targetDir, requestedRuntimes, config, { global: options.global }));
  outputs.push(...renderRuntimeGitignoreOutputs(targetDir, requestedRuntimes, outputs, { global: options.global }));
  return outputs;
}

export const LOCAL_RUNTIME_IGNORE = "*\n!.gitignore\n";

function renderRuntimeGitignoreOutputs(targetDir, requestedRuntimes, outputs, options = {}) {
  if (options.global) return [];
  return requestedRuntimes.flatMap((runtime) => {
    const adapter = RUNTIMES[runtime];
    if (!adapter?.localRoot) return [];
    const localRoot = adapter.localRoot.replaceAll("\\", "/");
    const hasRuntimeFolderOutput = outputs.some((output) => String(output.path).replaceAll("\\", "/").startsWith(`${localRoot}/`));
    if (!hasRuntimeFolderOutput) return [];
    // Restore reviewed rules on checkout without exposing unrelated local
    // settings, private rules or even other files with the same prefix.
    let gitignoreContent = LOCAL_RUNTIME_IGNORE;
    if (runtime === "claude") {
      const rules = outputs.filter(output => output.runtime === runtime && output.source?._aofSource?.guidance)
        .map(output => output.path.replaceAll("\\", "/").slice(localRoot.length))
        .filter(file => /^\/rules\/aof-guidance-[0-9-]+r\d+(?:-\d+)?\.md$/u.test(file)).sort();
      if (rules.length) gitignoreContent += "!/rules/\n" + rules.map(file => "!" + file + "\n").join("");
    }
    const ignore = renderedRuntimeConfig(
      targetDir,
      path.join(adapter.localRoot, ".gitignore"),
      runtime,
      "gitignore",
      `${runtime}-runtime-gitignore`,
      gitignoreContent
    );
    if (gitignoreContent !== LOCAL_RUNTIME_IGNORE) ignore.resource.guidanceIgnore = true;
    return [ignore];
  });
}

function renderRuntimeConfigOutputs(targetDir, requestedRuntimes, config, options = {}) {
  if (options.global) return [];

  const outputs = [];
  const runtimes = new Set(requestedRuntimes);
  const claudeMcpServers = (config.mcpServers ?? []).filter((server) => runtimes.has("claude") && server.runtimes.includes("claude"));
  const codexMcpServers = (config.mcpServers ?? []).filter((server) => runtimes.has("codex") && server.runtimes.includes("codex"));
  const renderableHooks = (config.hooks ?? []).filter((hook) => !hasUnsupportedCommonHookFields(hook));
  const codexHooks = renderableHooks.filter((hook) => runtimes.has("codex") && hook.runtimes.includes("codex"));
  if (claudeMcpServers.length > 0) {
    outputs.push(renderedRuntimeConfig(targetDir, ".mcp.json", "claude", "mcp", "mcpServers", claudeMcpJson(claudeMcpServers)));
  }

  // m43 / ADR-002 AC11 — `.claude/settings.json` IS DELIBERATELY NOT RENDERED HERE,
  // and this is a REMOVAL rather than a guard at whichever call site needed one first
  // (the m42 lesson: a rule living at one call site is not a rule). The file is
  // CO-AUTHORED — an operator's hooks, permissions, sandbox and plugin config live in
  // it — and a whole-file render builds the body from config.hooks + config.settings
  // alone, so reaching `planApplyActions`' ungated "existing file will be overwritten"
  // fall-through (render-plan.mjs:48) would silently delete every one of them. The
  // claude runtime's hooks and `settings.claude` keys reach the file through the
  // surgical merge in `src/claude-settings.mjs`, which every door calls — so a
  // claude-only hook is filtered out below and produces no whole-file output at all.

  if (codexMcpServers.length > 0 || hasRuntimeSettings(config.settings, "codex")) {
    outputs.push(renderedRuntimeConfig(
      targetDir,
      path.join(".codex", "config.toml"),
      "codex",
      "settings",
      "codex-config",
      codexConfigToml({ mcpServers: codexMcpServers, settings: config.settings })
    ));
  }

  if (codexHooks.length > 0) {
    outputs.push(renderedRuntimeConfig(
      targetDir,
      path.join(".codex", "hooks.json"),
      "codex",
      "hooks",
      "codex-hooks",
      codexHooksJson(codexHooks)
    ));
  }

  // opencode hooks -> one whole-file plugin per hook under `.opencode/plugins/`. Each
  // plugin file is aof-EXCLUSIVELY owned (unlike the co-authored claude settings), so it
  // rides the render plan + lock like the codex hooks above, and removing the hook from
  // config removes exactly its own file. Only config.hooks feed the plan here — the doors
  // (`work init`/`update` synthesize bundle hooks into config.hooks; `assets apply` loads
  // project hooks) already supply the correct set.
  if (runtimes.has("opencode")) {
    for (const plugin of opencodePluginFiles(config, { bundleHooks: [] })) {
      outputs.push(renderedRuntimeConfig(
        targetDir,
        path.join(".opencode", plugin.relativePath),
        "opencode",
        "hooks",
        plugin.id,
        plugin.content
      ));
    }
  }

  outputs.push(...renderProjectDocs(targetDir, requestedRuntimes, config.projectDocs ?? []));
  return outputs;
}

function renderProjectDocs(targetDir, requestedRuntimes, docs) {
  const outputs = [];
  for (const runtime of requestedRuntimes) {
    const target = targetForProjectDocRuntime(runtime);
    if (!target) continue;

    const matchingDocs = docs.filter((doc) => doc.runtimes.includes(runtime) && doc.targets.includes(target));
    if (matchingDocs.length === 0) continue;

    outputs.push(renderedRuntimeConfig(
      targetDir,
      path.relative(targetDir, projectDocOutputPath(targetDir, target)),
      runtime,
      "project-doc",
      target,
      projectDocContent(target, matchingDocs),
      matchingDocs
    ));
  }
  return outputs;
}

function renderedRuntimeConfig(targetDir, relativePath, runtime, kind, id, content, source = null) {
  const filePath = path.join(targetDir, relativePath);
  return {
    absolutePath: filePath,
    path: relativePath,
    runtime,
    resource: { id, kind },
    source,
    body: content,
    content,
    hash: hashContent(content)
  };
}

function renderedWorkflow(targetDir, root, runtime, workflow, assetReferenceIndex = createAssetReferenceIndex()) {
  const relativePath = workflowOutputPath(workflow.id);
  const filePath = path.join(root, relativePath);
  const content = renderWorkflow(runtime, workflow, assetReferenceIndex);
  const projectRelative = path.relative(targetDir, filePath);
  return {
    absolutePath: filePath,
    path: projectRelative.startsWith("..") ? filePath : projectRelative,
    runtime,
    resource: workflowMetadata(workflow),
    source: workflow,
    body: workflow.body ?? "",
    content,
    hash: hashContent(content)
  };
}

function hasRuntimeSettings(settings, runtime) {
  const runtimeSettings = settings?.[runtime];
  return Boolean(runtimeSettings && typeof runtimeSettings === "object" && !Array.isArray(runtimeSettings) && Object.keys(runtimeSettings).length > 0);
}

function renderedResource(targetDir, root, runtime, adapter, resource, workflowIndex = new Map(), assetReferenceIndex = createAssetReferenceIndex()) {
  const relativePath = resourcePath(runtime, resource);
  const filePath = path.join(root, relativePath);
  const content = renderResource(runtime, adapter, resource, workflowIndex, assetReferenceIndex);
  const projectRelative = path.relative(targetDir, filePath);
  return {
    absolutePath: filePath,
    path: projectRelative.startsWith("..") ? filePath : projectRelative,
    runtime,
    resource: resourceMetadata(resource),
    source: resource,
    body: contentFor(resource, runtime === "codex" && resource.kind === "rule" ? runtime : null, workflowIndex, assetReferenceIndex),
    content,
    hash: hashContent(content)
  };
}

function renderedResourceOutputs(targetDir, root, runtime, adapter, resource, workflowIndex = new Map(), assetReferenceIndex = createAssetReferenceIndex()) {
  if (runtime === "codex" && resource.kind === "rule" && codexGuidanceScope(resource.paths).unsafe) return [];
  const main = renderedResource(targetDir, root, runtime, adapter, resource, workflowIndex, assetReferenceIndex);
  const assetDir = associatedFileOutputDir(main.absolutePath, resource);
  const associated = supportsAssociatedFiles(resource.kind) ? resource.associatedFiles ?? [] : [];
  const explicit = runtime === "codex" && resource.kind === "skill"
    && (resource.disableModelInvocation === true || resource._aofMappedFrom?.kind === "command");
  if (explicit && associated.some(file => associatedFileOutputPath(resource, file.path) === "agents/openai.yaml")) {
    throw new Error(`Generated invocation policy conflicts with associated agents/openai.yaml for skill:${resource.id}.`);
  }
  return [
    main,
    ...associated.map((file) => renderedAssociatedFile(targetDir, assetDir, runtime, resource, file, assetReferenceIndex)),
    ...(explicit ? [renderedAssociatedFile(targetDir, assetDir, runtime, resource, {
      path: "agents/openai.yaml", content: "# aof-generated: true; aof-runtime: codex\npolicy:\n  allow_implicit_invocation: false\n"
    })] : [])
  ];
}

function supportsAssociatedFiles(kind) {
  return kind === "skill" || kind === "command";
}

function associatedFileOutputDir(mainPath, resource) {
  return path.dirname(mainPath);
}

function assertRenderableResource(runtime, resource) {
  if (runtime === "codex" && resource.kind === "command") {
    throw new Error("Command assets are not supported for Codex. Target Claude commands or create a Codex skill explicitly.");
  }
}

function workflowIndexFor(workflows) {
  return new Map((workflows ?? []).map((workflow) => [workflow.id, workflow]));
}

function renderedAssociatedFile(targetDir, assetDir, runtime, resource, file, assetReferenceIndex) {
  const outputPath = associatedFileOutputPath(resource, file.path);
  const filePath = path.join(assetDir, outputPath);
  if (!isInside(assetDir, filePath)) {
    throw new Error(`Associated file output escapes ${resource.kind} asset directory: ${file.path}`);
  }
  const projectRelative = path.relative(targetDir, filePath);
  const content = file.resolveReferences
    ? expandAssetReferences(expandFilePlaceholders(file.content, resource, runtime), runtime, assetReferenceIndex)
    : file.content;
  return {
    absolutePath: filePath,
    path: projectRelative.startsWith("..") ? filePath : projectRelative,
    runtime,
    resource: {
      ...resourceMetadata(resource),
      artifact: "associated-file",
      file: outputPath,
      sourceFile: file.path
    },
    source: resource,
    body: content,
    content,
    hash: hashContent(content)
  };
}

function associatedFileOutputPath(resource, filePath) {
  const normalized = String(filePath).replaceAll("\\", "/");
  return normalized.startsWith("files/") ? normalized.slice("files/".length) : normalized;
}

function expandFilePlaceholders(content, resource, runtime) {
  if (!supportsAssociatedFiles(resource.kind) || typeof content !== "string" || !/\{\{\s*files\./.test(content)) return content;
  const replacements = filePlaceholderReplacements(resource, runtime);
  return content.replace(/\{\{\s*files\.([^}]+?)\s*\}\}/g, (match, rawPath) => {
    const key = placeholderFilePath(rawPath);
    if (!replacements.has(key)) {
      throw new Error(`Unknown associated file placeholder for ${resource.kind}:${resource.id}: ${match}`);
    }
    return replacements.get(key);
  });
}

function filePlaceholderReplacements(resource, runtime) {
  const adapter = RUNTIMES[runtime];
  const root = adapter ? runtimeAssetRoot(runtime, resource.kind).replaceAll("\\", "/") : null;
  const replacements = new Map();
  if (!root || !Array.isArray(resource.associatedFiles)) return replacements;

  for (const file of resource.associatedFiles) {
    const sourcePath = String(file.path).replaceAll("\\", "/");
    const placeholderPath = sourcePath.startsWith("files/") ? sourcePath.slice("files/".length) : sourcePath;
    const outputPath = associatedFileOutputPath(resource, sourcePath).replaceAll("\\", "/");
    const runtimePath = runtime === "codex" ? outputPath : resource.kind === "command"
      ? `${root}/commands/${resource.commandNamespace ? `${resource.commandNamespace}/` : ""}${outputPath}`
      : `${root}/skills/${resource.id}/${outputPath}`;
    replacements.set(placeholderPath, runtimePath);
  }
  return replacements;
}

function placeholderFilePath(rawPath) {
  const normalized = String(rawPath).trim().replaceAll("\\", "/");
  if (normalized.includes("/")) {
    throw new Error(`Associated file placeholder must name one file, not a nested path: {{files.${normalized}}}`);
  }
  return normalized;
}

function isInside(root, filePath) {
  const relative = path.relative(root, filePath);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function packageResourcesForRuntime(packages, runtime) {
  return packages.flatMap((pkg) => (pkg.resources ?? [])
    .filter((resource) => resource.runtimes.includes(runtime))
    .map((resource) => ({
      ...resource,
      originalId: resource.originalId ?? resource.id,
      id: `${pkg.namespace}-${resource.id}`,
      _aofPackage: {
        id: pkg.id,
        namespace: pkg.namespace
      }
    })));
}

function resourceMetadata(resource) {
  const metadata = { id: resource.id, kind: resource.kind };
  if (resource._aofSource?.scope) {
    metadata.scope = resource._aofSource.scope;
    if (resource._aofSource.scope === "global") {
      metadata.global = {
        id: resource._aofSource.id ?? resource.id,
        kind: resource._aofSource.kind ?? resource.kind,
        configPath: resource._aofSource.configPath
      };
    }
  }
  if (resource._aofPackage) {
    metadata.package = resource._aofPackage;
    metadata.originalId = resource.originalId;
  }
  return metadata;
}

function workflowMetadata(workflow) {
  const metadata = { id: workflow.id, kind: "workflow" };
  if (workflow._aofSource?.scope) {
    metadata.scope = workflow._aofSource.scope;
    if (workflow._aofSource.scope === "global") {
      metadata.global = {
        id: workflow._aofSource.id ?? workflow.id,
        kind: "workflow",
        configPath: workflow._aofSource.configPath
      };
    }
  }
  return metadata;
}

function workflowOutputPath(id) {
  return path.join("aof", "workflows", `${id}.md`);
}

function workflowRuntimePath(runtime, id) {
  const root = RUNTIMES[runtime]?.localRoot ?? `.${runtime}`;
  return path.join(root, workflowOutputPath(id)).replaceAll("\\", "/");
}

function resourcePath(runtime, resource) {
  if (resource.kind === "skill") return path.join("skills", resource.id, "SKILL.md");
  if (resource.kind === "command" && resource.commandNamespace) {
    return path.join("commands", resource.commandNamespace, `${resource.id}.md`);
  }
  if (resource.kind === "command") return path.join("commands", `${resource.id}.md`);
  if (resource.kind === "agent") return path.join("agents", `${resource.id}.${runtime === "codex" ? "toml" : "md"}`);
  if (resource.kind === "rule" && (runtime === "claude" || runtime === "opencode")) return path.join("rules", `${resource.id}.md`);
  if (resource.kind === "rule" && runtime === "codex") return codexRulePath(resource);
  throw new Error(`Cannot render resource kind "${resource.kind}".`);
}

function renderResource(runtime, adapter, resource, workflowIndex = new Map(), assetReferenceIndex = createAssetReferenceIndex()) {
  if (resource.kind === "skill") {
    if (runtime === "codex") {
      return renderCodexMarkdownResource([
        `name: ${JSON.stringify(resource.name ?? resource.id)}`,
        `description: ${JSON.stringify(resource.description ?? "")}`
      ], contentFor(resource, runtime, workflowIndex, assetReferenceIndex));
    }

    // `disable-model-invocation: true` makes Claude Code NOT auto-trigger the
    // skill — it runs only when the user invokes `/<name>` explicitly. Emitted
    // when the resource carries the flag. For the codex-* delegation skills this is
    // driven by the `work.agents.delegation` toggle (applyDelegationToResources):
    // OFF (default) keeps the flag (skills won't auto-fire); ON drops it (skills
    // become auto-invocable). So the toggle literally turns the skills on and off.
    const frontmatter = [
      "---",
      "aof-generated: true",
      `name: ${resource.name ?? resource.id}`,
      `description: ${resource.description ?? ""}`
    ];
    if (resource.disableModelInvocation === true) {
      frontmatter.push("disable-model-invocation: true");
    }
    frontmatter.push(`aof-runtime: ${runtime}`, "---");
    return [
      ...frontmatter,
      "",
      contentFor(resource, runtime, workflowIndex, assetReferenceIndex).trim(),
      ""
    ].join("\n");
  }

  if (resource.kind === "command") {
    if (runtime === "opencode") {
      return renderOpenCodeCommand(resource, contentFor(resource, runtime, workflowIndex, assetReferenceIndex));
    }
    const invocationName = resource.commandNamespace
      ? `${resource.commandNamespace}:${resource.id}`
      : resource.id;
    // Claude Code shows `argument-hint` beside the command in its picker. The asset's raw value is
    // re-quoted as one JSON string, which is valid YAML even when it starts with `[` or `<`.
    const argumentHint = String(resource.argumentHint ?? "").trim().replace(/^['"]|['"]$/g, "");
    return [
      "---",
      "aof-generated: true",
      `description: ${resource.description ?? ""}`,
      ...(argumentHint ? [`argument-hint: ${JSON.stringify(argumentHint)}`] : []),
      `aof-invocation: ${adapter.commandPrefix}${invocationName}`,
      `aof-runtime: ${runtime}`,
      "---",
      "",
      contentFor(resource, runtime, workflowIndex, assetReferenceIndex).trim(),
      ""
    ].join("\n");
  }

  if (resource.kind === "rule") {
    return renderRule(runtime, resource, workflowIndex, assetReferenceIndex);
  }

  if (runtime === "codex") {
    return "# aof-generated: true; aof-runtime: codex\n" + toToml({
      name: resource.name ?? resource.id,
      description: resource.description ?? "",
      developer_instructions: contentFor(resource, runtime, workflowIndex, assetReferenceIndex).trim(),
      ...(codexAgentModel(resource.model) ? { model: resource.model } : {}),
      ...(resource.effort ? { model_reasoning_effort: resource.effort } : {})
    });
  }

  if (runtime === "opencode") {
    return renderOpenCodeAgent(resource, contentFor(resource, runtime, workflowIndex, assetReferenceIndex));
  }

  return [
    "---",
    "aof-generated: true",
    `name: ${resource.name ?? resource.id}`,
    `description: ${resource.description ?? ""}`,
    resource.model ? `model: ${resource.model}` : null,
    // story 141 — a role pinned by `work.agents.effort` overrides its session's effort; an
    // unpinned role carries no line and inherits it. Claude only.
    resource.effort ? `effort: ${resource.effort}` : null,
    Array.isArray(resource.tools) ? `tools: ${resource.tools.join(", ")}` : null,
    `aof-runtime: ${runtime}`,
    "---",
    "",
    contentFor(resource, runtime, workflowIndex, assetReferenceIndex).trim(),
    ""
  ].filter(Boolean).join("\n");
}

// AOF/Claude tool name -> opencode permission key. opencode deprecates the `tools`
// allow-list in agent frontmatter; the documented replacement is a `permission` map.
// These keys gate the same underlying operations opencode's permission table exposes.
const OPENCODE_TOOL_PERMISSION = {
  Read: "read",
  Grep: "grep",
  Glob: "glob",
  List: "list",
  Bash: "bash",
  Write: "edit",
  Edit: "edit",
  Task: "task",
  WebFetch: "webfetch",
  WebSearch: "websearch",
  LSP: "lsp",
  Skill: "skill",
  AskUserQuestion: "question",
  TodoWrite: "todowrite"
};

function renderOpenCodeAgent(resource, body) {
  // AOF's `tools` is an ALLOW-LIST: only the listed tools are available. opencode
  // expresses the same restriction through `permission`, so deny everything by
  // default and allow exactly the mapped tools. No `tools` entry is emitted (it is
  // deprecated and opencode rejects it).
  const allowed = new Set();
  if (Array.isArray(resource.tools)) {
    for (const tool of resource.tools) {
      const key = OPENCODE_TOOL_PERMISSION[tool];
      if (key) allowed.add(key);
    }
  }
  const hasRestrictions = allowed.size > 0;

  const frontmatter = [
    "---",
    `description: ${resource.description ?? ""}`,
    "mode: subagent"
  ];
  if (hasRestrictions) {
    frontmatter.push("permission:");
    frontmatter.push('  "*": deny');
    for (const key of [...allowed].sort()) {
      frontmatter.push(`  ${key}: allow`);
    }
  }
  frontmatter.push("---");
  return [
    ...frontmatter,
    "",
    body.trim(),
    ""
  ].join("\n");
}

function renderCodexMarkdownResource(frontmatterLines, body) {
  return [
    "---",
    ...frontmatterLines,
    "---",
    "",
    "<!-- aof-generated: true; aof-runtime: codex -->",
    "",
    body.trim(),
    ""
  ].join("\n");
}

function renderOpenCodeCommand(resource, body) {
  const frontmatter = ["---"];
  if (resource.description) frontmatter.push(`description: ${resource.description}`);
  if (resource.agent) frontmatter.push(`agent: ${resource.agent}`);
  if (resource.model) frontmatter.push(`model: ${resource.model}`);
  if (resource.subtask !== undefined) frontmatter.push(`subtask: ${resource.subtask}`);
  frontmatter.push("---");
  return [
    ...frontmatter,
    "",
    body.trim(),
    ""
  ].join("\n");
}

function renderWorkflow(runtime, workflow, assetReferenceIndex = createAssetReferenceIndex()) {
  const body = expandAssetReferences(workflow.body?.trim() ?? "", runtime, assetReferenceIndex);
  return [
    "<!-- Generated by AOF. Do not edit directly; update .aof/ instead. -->",
    "",
    body,
    ""
  ].join("\n");
}

function renderRule(runtime, resource, workflowIndex = new Map(), assetReferenceIndex = createAssetReferenceIndex()) {
  if (runtime === "codex") {
    return [
      "# AOF Generated Guidance",
      "",
      "<!-- Generated by AOF. Do not edit directly; update .aof/ instead. -->",
      "",
      `# ${resource.name ?? resource.id}`,
      "",
      resource.description ? `> ${resource.description}` : null,
      Array.isArray(resource.paths) && resource.paths.length > 0 ? `Applies to: ${resource.paths.join(", ")}` : null,
      codexGuidanceScope(resource.paths).advisory ? "Advisory condition only: apply this guidance when the listed paths match. Codex does not enforce these path selectors." : null,
      "",
      contentFor(resource, runtime, workflowIndex, assetReferenceIndex).trim(),
      ""
    ].filter((line) => line !== null).join("\n");
  }

  const lines = ["---", "aof-generated: true"];
  if (resource.name) lines.push(`name: ${resource.name}`);
  if (resource.description) lines.push(`description: ${resource.description}`);
  if (Array.isArray(resource.paths) && resource.paths.length > 0) {
    lines.push(`paths: ${resource.paths.join(", ")}`);
  }
  lines.push(`aof-runtime: ${runtime}`, "---", "", contentFor(resource, runtime, workflowIndex, assetReferenceIndex).trim(), "");
  return lines.join("\n");
}

function contentFor(resource, runtime = null, workflowIndex = new Map(), assetReferenceIndex = createAssetReferenceIndex()) {
  const content = resource.body ?? resource.prompt ?? resource.instructions ?? "";
  if (runtime && resource.workflow && !hasExplicitContent(resource)) {
    const workflow = workflowIndex.get(resource.workflow);
    if (!workflow) {
      throw new Error(`Resource ${resource.kind}:${resource.id} references missing workflow "${resource.workflow}".`);
    }
    return defaultWorkflowWrapperBody(resource, runtime, workflow);
  }
  if (!runtime) return content;
  return expandAssetReferences(expandFilePlaceholders(content, resource, runtime), runtime, assetReferenceIndex);
}

function hasExplicitContent(resource) {
  return Boolean(resource._aofHasExplicitBody || resource.body || resource.prompt || resource.instructions);
}

function defaultWorkflowWrapperBody(resource, runtime, workflow) {
  const workflowPath = workflowRuntimePath(runtime, workflow.id);
  const lines = [
    `Follow the shared AOF workflow at \`${workflowPath}\`.`,
    "",
    "Use that workflow file as the source of truth for this asset's procedure."
  ];
  const argumentHint = resource.argumentHint ?? workflow.argumentHint;
  const args = mergedWorkflowArguments(workflow, resource);
  if (argumentHint || args.length > 0) {
    lines.push("", "## Arguments");
    if (argumentHint) {
      lines.push("", `Argument hint: \`${argumentHint}\``);
    }
    if (args.length > 0) {
      lines.push("");
      for (const argument of args) {
        const required = argument.required ? " (required)" : "";
        const description = argument.description ? `: ${argument.description}` : "";
        const hint = argument.hint ? ` Hint: ${argument.hint}` : "";
        lines.push(`- \`${argument.name}\`${required}${description}${hint}`);
      }
    }
  }
  lines.push("");
  return lines.join("\n");
}

function mergedWorkflowArguments(workflow, resource) {
  const overrides = resource.argumentOverrides ?? {};
  const resourceArguments = Array.isArray(resource.arguments) && resource.arguments.length > 0
    ? resource.arguments
    : workflow.arguments;
  return (resourceArguments ?? []).map((argument) => ({
    ...argument,
    ...(overrides[argument.name] ?? {})
  }));
}

function codexRulePath(resource) {
  return codexGuidanceScope(resource.paths).path;
}
