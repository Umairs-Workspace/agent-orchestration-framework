import { lstat, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { homedir } from "node:os";
import { readAssetText } from "../asset-base.mjs";
import { runtimeAssetRoot } from "../model.mjs";
import { readLock } from "../lock.mjs";
import { workDirFor } from "../aof-gitignore.mjs";
import { findProjectConfig, workspacePaths } from "../workspace.mjs";
import { readConfig } from "../work/headroom.mjs";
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

async function installCommand({ runtimes, dryRun }, env) {
  const source = readAssetText("core", "init-harness.md");
  const commands = [];
  for (const runtime of runtimes) {
    const claude = runtime === "claude";
    const root = (claude && env.CLAUDE_CONFIG_DIR) || runtimeAssetRoot(runtime, claude ? "command" : "skill", { global: true });
    if (!path.isAbsolute(root)) throw new Error("The user command directory must be absolute.");
    const file = path.join(root, claude ? "commands/init-harness.md" : "skills/init-harness/SKILL.md");
    const present = await regularTarget(path.dirname(root), file);
    if (present && await readFile(file, "utf8") !== source) {
      throw new Error("A different command already exists at " + file + ". Review it before installing.");
    }
    commands.push({ file, command: claude ? "/init-harness" : "$init-harness", action: present ? "keep" : "create" });
  }
  if (!dryRun) {
    for (const { file, action } of commands) {
      if (action === "keep") continue;
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, source, { flag: "wx" });
    }
  }
  return { mode: "command", dryRun, commands };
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

export async function runHarness(input, services) {
  const { env, workObserve } = services;
  if (!input.runtimes.length || input.runtimes.some(runtime => !["claude", "codex"].includes(runtime))) {
    throw new Error("Select claude, codex or claude,codex.");
  }
  if (input.action === "install") return installCommand(input, env);
  if (!["init", "review", "evidence"].includes(input.action)) {
    throw new Error("Choose a harness action. Run aof harness --help for usage.");
  }
  const targetDir = await realpath(input.targetDir);
  if (!(await lstat(targetDir)).isDirectory()) throw new Error("Choose an existing project directory.");
  if (input.action !== "init") {
    if (input.dryRun) throw new Error("History review is already read-only. Omit --dry-run to read history.");
    if (input.action === "evidence" && !/^[a-f0-9]{16}$/.test(input.evidence)) throw new Error("Use an evidence ID from aof harness review.");
    return reviewHistory({ targetDir, runtimes: input.runtimes, evidence: input.action === "evidence" ? input.evidence : undefined }, {
      claude: workObserve.claudeProjectsDir({ cwd: targetDir, env }),
      codex: path.join(env.CODEX_HOME || path.join(homedir(), ".codex"), "sessions"),
    });
  }
  return initialize({ ...input, targetDir }, services);
}
