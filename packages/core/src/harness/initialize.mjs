import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { homedir } from "node:os";
import { readLock } from "../lock.mjs";
import { workDirFor } from "../aof-gitignore.mjs";
import { findProjectConfig, workspacePaths } from "../workspace.mjs";
import { readConfig } from "../work/headroom.mjs";
import { harnessInventory } from "@aof/work/guardrails";
import { reviewHistory } from "./history.mjs";

// Check normal bootstrap writes as well as the files outside the render plan
// (config, lock, settings and the work directory's additive git files).
async function regularTarget(root, file) {
  const relative = path.relative(root, file);
  if (!relative || relative.split(path.sep)[0] === ".." || path.isAbsolute(relative)) {
    throw new Error("Harness target outside the selected directory.");
  }
  let current = root;
  for (const name of relative.split(path.sep)) {
    current = path.join(current, name);
    try {
      const stat = await lstat(current);
      if (current === file ? !stat.isFile() || stat.nlink !== 1 : !stat.isDirectory()) {
        throw new Error("Cannot safely write " + relative + ". Inspect links or shared files first.");
      }
    } catch (error) {
      if (error.code === "ENOENT") return false;
      throw error;
    }
  }
  return true;
}

async function initialize({ targetDir, runtimes, dryRun }, { workInitServices, workMemoryServices }) {
  const { initWork, initConfig, DEFAULT_MEMORY_BACKEND } = workInitServices;
  const { configPath, lockPath } = workspacePaths(targetDir);
  const hasConfig = await regularTarget(targetDir, configPath);
  await regularTarget(targetDir, lockPath);
  if ((await findProjectConfig(targetDir)) !== configPath) {
    throw new Error("A different AOF configuration applies here. Start at the project root or migrate the legacy config.");
  }
  const { config } = await readConfig(targetDir);
  const backend = workMemoryServices.declaredBackendName(config);
  // Config repair also writes on a guarded rerun. Validate its project boundary first.
  const workDir = workDirFor(targetDir, config);
  const workFiles = [".gitignore", ".gitattributes"].map(name => path.join(workDir, name));
  for (const file of workFiles) await regularTarget(targetDir, file);
  const existing = (await readLock(lockPath))?.work;
  const result = {
    mode: "project", targetDir, runtimes, dryRun, installation: existing ? "existing" : "new",
    config: backend ? "keep" : hasConfig ? "fill" : "create", backend: backend ?? DEFAULT_MEMORY_BACKEND,
    actions: [], warnings: [], conflicts: [],
  };
  if (existing) {
    if (!Array.isArray(existing.files) || !existing.files.length || !Array.isArray(existing.runtimes)) {
      throw new Error("Incomplete work manifest. Inspect .aof/aof.lock.json and run aof work doctor.");
    }
    result.installedRuntimes = existing.runtimes;
    for (const runtime of runtimes) {
      if (!existing.runtimes.includes(runtime)) result.warnings.push(runtime + " is not installed. Review aof work update --dry-run.");
    }
    for (const entry of existing.files) {
      if (!await regularTarget(targetDir, path.resolve(targetDir, entry.path))) result.conflicts.push(entry.path);
    }
    if (result.conflicts.length) result.warnings.push("Missing installed files. Review aof work update --dry-run.");
  } else {
    result.supportingFiles = [".aof/aof.lock.json", ".aof/.gitignore", ".aof/aof.apply-journal.json", ".claude/settings.json",
      ...workFiles.map(file => path.relative(targetDir, file))];
    if (!backend) result.supportingFiles.push(".aof/aof.config.json");
    for (const file of result.supportingFiles) {
      await regularTarget(targetDir, path.resolve(targetDir, file));
    }
    const plan = await initWork({ targetDir, runtimes, dryRun: true });
    if (plan.guarded) throw new Error(plan.message);
    for (const item of plan.actions) {
      await regularTarget(targetDir, item.absolutePath);
      result.actions.push({ action: item.action, path: item.path });
      // Plain first-install updates may replace an operator file. Only the
      // renderer's ownership-aware merges may update existing content here.
      if (item.action === "conflict" || (item.action === "update" && !item.journalPath)) result.conflicts.push(item.path);
    }
    result.notInstallable = plan.notInstallable;
    if (result.conflicts.length) result.warnings.push("Resolve file conflicts before initializing. No files changed.");
    if (!dryRun && !result.conflicts.length) {
      const applied = await initWork({ targetDir, runtimes });
      if (applied.guarded) throw new Error(applied.message);
      if (applied.claudeSettings?.code) result.warnings.push(applied.claudeSettings.message ?? applied.claudeSettings.code);
    }
  }
  if (!dryRun && !result.conflicts.length && !backend) await initConfig({ targetDir });
  return result;
}

// Compare the two procedures against shipped instructions. Local overrides
// can explain differences. Do not resolve external overrides during inventory.
async function deploymentWarnings(targetDir, project) {
  const { lockPath } = workspacePaths(targetDir);
  if (!await regularTarget(targetDir, lockPath)) return [];
  const work = (await readLock(lockPath))?.work;
  if (!work) return [];
  if (!work.runtimes?.length || !Array.isArray(work.files)) throw new Error("Inspect the AOF work manifest.");
  const { loadBundle } = await import("../work/bundle.mjs");
  const { synthesizeBundleConfig } = await import("../work/bundle-synthesis.mjs");
  const config = { ...project.config, resources: [] };
  const { desiredOutputs } = await synthesizeBundleConfig(loadBundle({ config }), {
    targetDir, runtimes: work.runtimes, project: { ...project, config },
  });
  const warnings = [];
  const tracked = new Set(work.files.map(row => row.path));
  for (const output of desiredOutputs) {
    if (!/(?:\/(?:build-harness|retrospective)\.md|\/aof-(?:build-harness|retrospective)\/(?:procedure|SKILL)\.md)$/u.test(output.path)) continue;
    const present = await regularTarget(targetDir, output.absolutePath);
    const text = present ? await readFile(output.absolutePath, "utf8") : null;
    if (tracked.has(output.path) && text?.replaceAll("\r\n", "\n") === output.content.replaceAll("\r\n", "\n")) continue;
    warnings.push(output.path + (present ? " differs from the shipped installation." : " is missing.") +
      " Review local overrides and aof work update --dry-run.");
  }
  return warnings;
}

export async function runHarness(input, services) {
  const { env, workObserve } = services;
  if (!input.runtimes.length || input.runtimes.some(runtime => !["claude", "codex"].includes(runtime))) {
    throw new Error("Select claude, codex or claude,codex.");
  }
  if (!["init", "review", "evidence"].includes(input.action)) {
    throw new Error("Choose a harness action. Run aof harness --help for usage.");
  }
  const targetDir = await realpath(input.targetDir);
  if (!(await lstat(targetDir)).isDirectory()) throw new Error("Choose an existing project directory.");
  if ((input.inventory || input.sessions) && (input.action !== "review" || (input.inventory && input.sessions))) {
    throw new Error("Use either --inventory or --sessions with harness review only.");
  }
  if (input.inventory) {
    const { configPath } = workspacePaths(targetDir);
    await regularTarget(targetDir, configPath);
    if (await findProjectConfig(targetDir) !== configPath) throw new Error("Check inventory at the project root.");
    const project = await readConfig(targetDir);
    const { config } = project;
    const workDir = workDirFor(targetDir, config);
    await regularTarget(targetDir, path.join(workDir, "execution/decision-challenges.json"));
    const warnings = await deploymentWarnings(targetDir, project);
    let inspector;
    const delivery = async (workspace, source) => {
      const { guidanceInspector } = await import("../guidance-rules.mjs");
      inspector ??= await guidanceInspector({ ...workspace, configPath });
      return inspector(source);
    };
    return { ...await harnessInventory(targetDir, workDir, config, delivery), warnings };
  }
  if (input.action !== "init") {
    if (input.dryRun) throw new Error("History review is already read-only. Omit --dry-run to read history.");
    if (input.action === "evidence" && !/^(?:s-)?[a-f0-9]{16}$/.test(input.evidence)) throw new Error("Use an evidence ID from aof harness review.");
    return reviewHistory({
      targetDir, runtimes: input.runtimes, sessions: input.sessions,
      // Claude Code exports CLAUDE_CODE_SESSION_ID; CLAUDE_SESSION_ID is kept for older hosts.
      active: { claude: env.CLAUDE_CODE_SESSION_ID || env.CLAUDE_SESSION_ID, codex: env.CODEX_THREAD_ID },
      evidence: input.action === "evidence" ? input.evidence : undefined,
    }, {
      claude: workObserve.claudeProjectsDir({ cwd: targetDir, env }),
      codex: path.join(env.CODEX_HOME || path.join(homedir(), ".codex"), "sessions"),
    });
  }
  return initialize({ ...input, targetDir }, services);
}
