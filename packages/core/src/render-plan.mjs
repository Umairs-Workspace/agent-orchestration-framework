import path from "node:path";
import { lstat, readFile, rm, rmdir } from "node:fs/promises";
import { writeText } from "@aof/foundation/fs";
import { hashContent, hashFileIfExists, matchesGuidanceHash, LOCK_VERSION } from "./lock.mjs";
import { LOCAL_RUNTIME_IGNORE, renderConfigOutputs } from "./adapters.mjs";
import { resolvedPackageEntry } from "./packages.mjs";
import { codexGuidanceScope } from "./model.mjs";
import { checkCodexTarget, coAuthoredOutput, codexJournalPath, mergeCoAuthoredOutput, readCodexJournal, recordCodexApply, retractCoAuthoredOutput } from "./codex-settings.mjs";

export async function createRenderPlan(config, options = {}) {
  const outputs = renderConfigOutputs(config, options);
  // Persist this provenance with the ordinary resource metadata. Withdrawal
  // must still recognise a reviewed rule after it vanishes from the config.
  for (const output of outputs) {
    if (output.source?._aofSource?.guidance) output.resource.guidance = true;
  }
  return groupDesiredOutputs(outputs);
}

async function checkApplyTarget(output, options) {
  await checkCodexTarget(output, options);
  if (!output.resource?.guidance && !output.resource?.guidanceIgnore) return;
  try {
    const stat = await lstat(output.absolutePath);
    if (!stat.isFile() || stat.nlink !== 1) throw new Error("Guidance requires an unshared regular file.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function ownedGuidance(file, prior, currentHash) {
  return prior?.resource?.guidance && (prior.hash === currentHash ||
    matchesGuidanceHash(await readFile(file, "utf8"), prior.hash));
}

export async function planApplyActions(desiredOutputs, previousLock, options = {}) {
  const priorEntries = new Map(lockFiles(previousLock).map((entry) => [normalizePath(entry.path), entry]));
  // The last withdrawn rule must not leave private Claude settings exposed.
  // Retain the managed ignore file and remove just its generated exceptions.
  const ignore = priorEntries.get(".claude/.gitignore");
  const keepIgnore = ignore?.resource?.guidanceIgnore && !desiredOutputs.some(o => normalizePath(o.path) === ".claude/.gitignore");
  if (keepIgnore) {
    const file = path.normalize(".claude/.gitignore");
    desiredOutputs = [...desiredOutputs, { ...ignore, path: file, absolutePath: path.resolve(options.targetDir ?? process.cwd(), file),
      content: LOCAL_RUNTIME_IGNORE, hash: hashContent(LOCAL_RUNTIME_IGNORE) }];
  }
  // 204/ADR-002 §3: every co-authored output takes the path Codex's take: target preflight, intent
  // in the apply journal before the write, and its ownership recorded in the lock.
  const owned = output => output.runtime === "codex" || coAuthoredOutput(output) || output.resource?.guidance || output.resource?.guidanceIgnore;
  const journal = desiredOutputs.some(owned)
    ? await readCodexJournal(options.targetDir ?? process.cwd()) : null;
  const journalEntries = new Map(lockFiles(journal).map(entry => [normalizePath(entry.path), entry]));
  const desiredEntries = new Map(desiredOutputs.map((output) => [normalizePath(output.path), output]));
  const actions = [];

  for (const output of desiredOutputs) {
    const key = normalizePath(output.path);
    let prior = priorEntries.get(key);
    if (owned(output)) {
      try { await checkApplyTarget(output, options); }
      catch (error) { actions.push({ ...action("conflict", output, error.reason ?? error.message), code: error.code }); continue; }
    }
    const currentHash = await hashFileIfExists(output.absolutePath);

    if (owned(output)) {
      try {
        const recovery = journalEntries.get(key);
        if (recovery?.hash === currentHash) prior = recovery;
        let prepared = output;
        if (coAuthoredOutput(output)) prepared = await mergeCoAuthoredOutput(output, prior);
        else if (output.resource?.guidanceIgnore && currentHash) {
          if (prior?.resource?.kind !== "gitignore" ||
              !matchesGuidanceHash(await readFile(output.absolutePath, "utf8"), prior.hash)) {
            throw Object.assign(new Error("Reconcile the local Claude ignore file before sharing guidance."), { code: "guidance-output-conflict" });
          }
        } else if (output.resource?.guidance && currentHash) {
          if (!await ownedGuidance(output.absolutePath, prior, currentHash)) {
            throw Object.assign(new Error("Unowned or edited guidance must be reconciled before applying the rule."), { code: "guidance-output-conflict" });
          }
        } else if (currentHash && !prior && !options.force) {
          throw new Error(`unowned target collides with ${output.path}; run with --force to overwrite it`);
        } else if (currentHash && prior && currentHash !== prior.hash && !options.force) {
          throw new Error(`AOF-owned target ${output.path} differs from the recorded render; run with --force to overwrite it`);
        }
        const planned = action(!currentHash ? "create" : currentHash === prepared.hash ? "skip" : "update", prepared,
          coAuthoredOutput(output) ? "merge only recorded AOF ownership; preserve the user's content" : !currentHash ? "file does not exist" : currentHash === prepared.hash ? "content already matches desired output" : "generated content changed");
        if (keepIgnore && output.resource?.guidanceIgnore) planned.retainIgnore = true;
        planned.expectedCurrentHash = currentHash;
        planned.journalPath = codexJournalPath(options.targetDir ?? process.cwd());
        planned.targetDir = options.targetDir ?? process.cwd();
        planned.global = Boolean(options.global);
        if (prepared.ownership) planned.ownership = prepared.ownership;
        if (prepared.activation) planned.activation = prepared.activation;
        if (prepared.activation) {
          planned.active = false;
          planned.profile = prepared.profile;
          planned.unsupportedEvents = prepared.unsupportedEvents;
          if (prepared.unsupportedEvents?.length) planned.reason += `; inactive hook events for ${prepared.profile}: ${prepared.unsupportedEvents.join(", ")}`;
        }
        actions.push(planned);
      } catch (error) {
        actions.push({ ...action("conflict", output, error.reason ?? error.message), code: error.code ?? "codex-output-conflict" });
      }
      continue;
    }

    if (!currentHash) {
      actions.push(action("create", output, "file does not exist"));
      continue;
    }

    if (output.resource?.kind === "gitignore" && !prior && currentHash !== output.hash) {
      actions.push(action("drift-warning", output, "existing .gitignore was not created by AOF; not overwriting"));
      continue;
    }

    if (currentHash === output.hash) {
      actions.push(action("skip", output, "content already matches desired output"));
      continue;
    }

    if (prior && currentHash !== prior.hash && !options.force) {
      actions.push(action("drift-warning", output, "previously generated file was modified; use --force to overwrite"));
      continue;
    }

    if (prior && currentHash !== prior.hash && options.force) {
      actions.push(action("update", output, "drifted generated file will be overwritten because --force was provided"));
      continue;
    }

    actions.push(action("update", output, prior ? "generated content changed" : "existing file will be overwritten"));
  }

  for (const prior of priorEntries.values()) {
    const priorPath = normalizePath(prior.path);
    if (desiredEntries.has(priorPath)) continue;

    const absolutePath = path.resolve(options.targetDir ?? process.cwd(), prior.path);
    const staleOutput = {
      absolutePath,
      path: prior.path,
      runtime: prior.runtime,
      resource: prior.resource ?? null,
      hash: prior.hash
    };

    if (owned(prior)) {
      try { await checkApplyTarget(staleOutput, options); }
      catch (error) { actions.push({ ...action("conflict", staleOutput, error.reason ?? error.message), code: error.code }); continue; }
    }
    const currentHash = await hashFileIfExists(absolutePath);
    if (owned(prior)) {
      if (prior.ownership) {
        try {
          const merged = await retractCoAuthoredOutput(prior, absolutePath);
          actions.push({ ...action(currentHash === merged.hash ? "skip" : "update", merged, "retract only recorded AOF ownership"), ownership: merged.ownership,
            expectedCurrentHash: currentHash, targetDir: options.targetDir ?? process.cwd(), global: Boolean(options.global) });
        } catch (error) { actions.push({ ...action("conflict", staleOutput, error.reason ?? error.message), code: error.code ?? "codex-output-conflict" }); }
        continue;
      }
    }

    if (!currentHash) {
      actions.push(action("skip", staleOutput, "previously generated file is already absent"));
      continue;
    }

    // Retiring a lesson can remove only its unchanged render, even under --force.
    if (currentHash === prior.hash || (options.force && !prior.resource?.guidance) || await ownedGuidance(absolutePath, prior, currentHash)) {
      actions.push({ ...action("delete", staleOutput, "previously generated file is no longer desired"),
        ...(owned(prior) ? { expectedCurrentHash: currentHash, targetDir: options.targetDir ?? process.cwd(), global: Boolean(options.global) } : {}) });
      continue;
    }

    // `stale` lets the face say what happened: a retired render that was edited is KEPT, not removed.
    actions.push({ ...action(prior.runtime === "codex" ? "conflict" : "drift-warning", staleOutput, "stale generated file was modified; not deleting"), stale: true });
  }

  // Migration is one preflight: any drift in a legacy skill blocks the native
  // copies of that skill too, before a shared-file merge or target write occurs.
  for (const blocked of actions.filter(item => item.action === "conflict" && normalizePath(item.path).startsWith(".codex/skills/"))) {
    const oldRoot = normalizePath(blocked.path).split("/").slice(0, 3).join("/");
    const newRoot = oldRoot.replace(".codex/skills/", ".agents/skills/");
    for (const item of actions.filter(candidate => normalizePath(candidate.path).startsWith(`${newRoot}/`))) {
      item.action = "conflict";
      item.reason = `legacy skill drift blocks duplicate discovery: ${normalizePath(blocked.path)} -> ${normalizePath(item.path)}`;
      item.code = "codex-migration-drift";
    }
    blocked.reason += `; native target ${newRoot}/SKILL.md was not installed`;
  }

  return actions;
}

export async function executeApplyActions(actions) {
  const conflicts = actions.filter(item => item.action === "conflict");
  if (conflicts.length) {
    const error = new Error(conflicts.map(item => `${item.code ?? "codex-output-conflict"}: ${item.path}: ${item.reason}`).join("\n"));
    error.code = conflicts[0].code ?? "codex-output-conflict";
    error.conflicts = conflicts;
    throw error;
  }
  // Recheck every Codex target together before the first mutation. A file changed
  // since dry planning is a refusal, never permission to overwrite the new bytes.
  for (const item of actions.filter(item => item.expectedCurrentHash !== undefined)) {
    await checkApplyTarget(item, { targetDir: item.targetDir, global: item.global });
    if (await hashFileIfExists(item.absolutePath) !== item.expectedCurrentHash) throw new Error(`codex-output-conflict: ${item.path}: target changed after planning`);
  }
  await recordCodexApply(actions);
  const results = [];
  for (const item of actions) {
    if (item.action === "create" || item.action === "update") {
      results.push(await writeText(item.absolutePath, item.content));
      continue;
    }
    if (item.action === "delete") {
      await rm(item.absolutePath, { force: true });
      await pruneEmptyParents(item.absolutePath, item.path);
      results.push({ path: item.absolutePath, action: "delete" });
      continue;
    }
    results.push({ path: item.absolutePath, action: item.action });
  }
  return results;
}

// A removed render can leave its folder empty: a retired skill's `.agents/skills/aof-<id>/` once its
// files are gone (229/01, `aof:loop-diagram`). Each parent inside the render's own relative path is
// removed while it is empty, nearest first, and never the path's first segment (the runtime's root).
// `rmdir` refuses a folder that still holds anything, so nothing of the user's can go with it.
async function pruneEmptyParents(absolutePath, relativePath) {
  const depth = String(relativePath ?? "").split(/[\\/]/u).filter(Boolean).length - 2;
  let dir = path.dirname(absolutePath);
  for (let level = 0; level < depth; level += 1) {
    try {
      await rmdir(dir);
    } catch {
      return;
    }
    dir = path.dirname(dir);
  }
}

export function createLockManifest({ actions, desiredOutputs, previousLock, config, runtimes, global = false, generatedAt = new Date().toISOString(), preserveUnchanged = false }) {
  const unchanged = (preserveUnchanged || runtimes?.includes("codex")) && actions.every(item => item.action === "skip");
  if (unchanged && previousLock?.generatedAt) generatedAt = previousLock.generatedAt;
  const blocked = new Set(actions.filter((item) => ["drift-warning", "conflict"].includes(item.action)).map((item) => normalizePath(item.path)));
  const plannedByPath = new Map(actions.map(item => [normalizePath(item.path), item]));
  const priorByPath = new Map(lockFiles(previousLock).map((entry) => [normalizePath(entry.path), entry]));
  const preservedDrift = [...blocked]
    .map((filePath) => priorByPath.get(filePath))
    .filter(Boolean);

  // ADR-009 (unified lock): read-merge-write. Spread the prior lock FIRST so any
  // foreign section it carries (the `planning`/`work` domains, or an unknown key)
  // survives, then overwrite ONLY the flat asset fields this writer owns. This is
  // the seam the asset-apply path uses (it passes the whole unified lock as
  // previousLock); work init/update pass their own `work` section and then pick
  // specific fields off the result, so no foreign key leaks into the `work` nest.
  return {
    ...(previousLock && typeof previousLock === "object" ? previousLock : {}),
    version: LOCK_VERSION,
    generatedAt,
    runtimes,
    files: [
      ...desiredOutputs.concat(actions.filter(item => item.retainIgnore))
        .filter((output) => !blocked.has(normalizePath(output.path)))
        .map((output) => ({
          path: output.path,
          runtime: output.runtime,
          resource: output.resource,
          hash: plannedByPath.get(normalizePath(output.path))?.hash ?? output.hash,
          ...(plannedByPath.get(normalizePath(output.path))?.ownership ? { ownership: plannedByPath.get(normalizePath(output.path)).ownership } : {}),
          generatedAt: unchanged ? priorByPath.get(normalizePath(output.path))?.generatedAt ?? generatedAt : generatedAt
        })),
      ...preservedDrift
    ],
    packages: packageIntent(config.packages ?? [], { runtimes, global }),
    frameworks: frameworkIntent(config.packages ?? [], { runtimes, global }),
    frameworkInstallAttempts: Array.isArray(previousLock?.frameworkInstallAttempts) ? previousLock.frameworkInstallAttempts : []
  };
}

// The one-line human form of a plan/clean action. Moved here from cli.mjs
// (m42 wave (d) leg d1 — command logic leaves the face file; shared by the
// assets:clean and assets:apply registry commands).
export function formatApplyAction(item) {
  const parts = [
    `${item.action}: ${item.path}`,
    item.runtime ? `runtime=${item.runtime}` : null,
    item.resource ? `source=${item.resource.kind}:${item.resource.id}` : null,
    item.reason ? `reason=${item.reason}` : null
  ].filter(Boolean);
  return parts.join(" ");
}

// The friendly (non---verbose) action line + its display helpers. Moved here
// from cli.mjs with the assets:apply migration (m42 wave (d) leg d1); still
// imported by the remaining inline work-init/work-update/planning-init faces.
export function formatFriendlyApplyAction(item, options = {}) {
  const displayPath = relativeDisplayPath(item.path, options.targetDir);
  if (item.action === "conflict") return `refusal[${item.code ?? "codex-output-conflict"}]: ${displayPath} — ${item.reason}`;
  if (options.dryRun) {
    const verbs = {
      create: "Would create",
      update: "Would update",
      delete: "Would remove",
      skip: "Would keep",
      "drift-warning": "Warning"
    };
    const verb = verbs[item.action] ?? item.action;
    if (item.action === "drift-warning") return driftLine(item, displayPath);
    return `${verb} ${displayPath}`;
  }

  const verbs = {
    create: "Created",
    update: "Updated",
    delete: "Removed",
    skip: "Kept",
    "drift-warning": "Warning"
  };
  if (item.action === "drift-warning") return driftLine(item, displayPath);
  return `${successMarker()} ${verbs[item.action] ?? item.action} ${displayPath}`;
}

// A modified file aof would have rewritten is left as it is; a modified file aof no longer renders
// (229/01: an edited `loop-diagram` command after `/aof:assess` replaced it) is kept rather than removed.
function driftLine(item, displayPath) {
  return item.stale === true
    ? `drift-warning: ${displayPath} was modified; kept, not removed`
    : `drift-warning: ${displayPath} was modified; not overwriting`;
}

export function successMarker() {
  if (process.stdout.isTTY) return "\u001b[32m\u2713\u001b[0m";
  return "\u2713";
}

export function relativeDisplayPath(filePath, targetDir = process.cwd()) {
  const relativePath = path.isAbsolute(filePath) ? path.relative(targetDir, filePath) : filePath;
  return relativePath.replaceAll("\\", "/");
}

export function summarizeLockManifest(manifest) {
  return {
    files: manifest.files.length,
    packages: Array.isArray(manifest.packages) ? manifest.packages.length : 0,
    frameworks: manifest.frameworks.length,
    runtimes: manifest.runtimes
  };
}

function groupDesiredOutputs(outputs) {
  const groups = new Map();
  for (const output of outputs) {
    const key = normalizePath(output.path);
    const group = groups.get(key) ?? [];
    group.push(output);
    groups.set(key, group);
  }

  return [...groups.values()].map((group) => {
    if (group.length === 1) return group[0];
    if (group.every((output) => output.runtime === "codex" && output.resource.kind === "rule" && path.basename(output.path) === "AGENTS.md")) {
      return mergeCodexAgents(group);
    }
    throw new Error(`Generated output conflict at ${group[0].path}: ${group.map(describeOutput).join(", ")}`);
  });
}

function mergeCodexAgents(group) {
  const sorted = [...group].sort((a, b) => a.resource.id.localeCompare(b.resource.id));
  const first = sorted[0];
  const content = [
    "# AOF Generated Guidance",
    "",
    "<!-- Generated by AOF. Do not edit directly; update .aof/ instead. -->",
    "",
    ...sorted.flatMap((output) => [
      `## ${output.source.name ?? output.source.id}`,
      "",
      output.source.description ? `> ${output.source.description}` : null,
      Array.isArray(output.source.paths) && output.source.paths.length > 0 ? `Applies to: ${output.source.paths.join(", ")}` : null,
      codexGuidanceScope(output.source.paths).advisory ? "Advisory condition only: apply this guidance when the listed paths match. Codex does not enforce these path selectors." : null,
      "",
      output.body.trim(),
      ""
    ].filter((line) => line !== null))
  ].join("\n");

  return {
    ...first,
    content,
    hash: hashContent(content),
    resource: {
      id: sorted.map((output) => output.resource.id).join("+"),
      kind: "rule",
      ...(sorted.some(output => output.resource.guidance) ? { guidance: true } : {})
    },
    sources: sorted.map((output) => output.resource)
  };
}

function describeOutput(output) {
  const resource = output.resource ?? {};
  if (resource.package) {
    return `package:${resource.package.namespace}/${resource.package.id}:${resource.kind}:${resource.originalId ?? resource.id}`;
  }
  if (resource.scope === "global") {
    return `global:${resource.kind}:${resource.id}`;
  }
  if (resource.kind) {
    return `local:${resource.kind}:${resource.id}`;
  }
  return `runtime:${output.runtime}:${output.path}`;
}

function action(name, output, reason) {
  return {
    action: name,
    path: output.path,
    absolutePath: output.absolutePath,
    runtime: output.runtime,
    resource: output.resource,
    reason,
    content: output.content,
    hash: output.hash
  };
}

function lockFiles(lock) {
  if (!lock || !Array.isArray(lock.files)) return [];
  return lock.files;
}

function normalizePath(filePath) {
  return String(filePath).replaceAll("\\", "/");
}

function frameworkIntent(packages, options) {
  const selectedRuntimes = new Set(options.runtimes ?? []);
  return packages.map((pkg) => {
    const runtimes = (pkg.runtimes ?? options.runtimes ?? []).filter((runtime) => selectedRuntimes.size === 0 || selectedRuntimes.has(runtime));
    return {
      id: pkg.id,
      namespace: pkg.namespace,
      source: pkg.source,
      sourceDescriptor: pkg.sourceDescriptor,
      runtimes,
      scope: options.global ? "global" : "local",
      intent: "managed"
    };
  });
}

function packageIntent(packages, options) {
  const selectedRuntimes = new Set(options.runtimes ?? []);
  return packages.map((pkg) => {
    const runtimes = (pkg.runtimes ?? options.runtimes ?? []).filter((runtime) => selectedRuntimes.size === 0 || selectedRuntimes.has(runtime));
    return {
      ...resolvedPackageEntry(pkg),
      runtimes,
      scope: options.global ? "global" : "local",
      intent: "managed"
    };
  });
}
