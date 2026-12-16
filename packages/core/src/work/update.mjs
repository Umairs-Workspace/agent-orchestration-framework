// `aof work update` — re-render the shipped ACD bundle against a consumer repo's
// install manifest and on-disk files (milestone 01 / story 02). The SYMMETRIC
// TWIN of `aof work init`: a THIN orchestrator over the existing engine.
//
//   ADR-003: update does NOT implement its own create/update/skip/drift/delete or
//     a `--force` comparison. It synthesizes the SAME aof `config` init does (the
//     shared synthesis in work-bundle-synthesis.mjs) and delegates to
//     createRenderPlan → planApplyActions(previousLock = the install manifest) →
//     executeApplyActions → createLockManifest. (Guarded by acd-reuses-render-plan.)
//   ADR-004 → ADR-009: the per-repo install manifest is the `work` SECTION of the
//     SINGLE unified project lock `.aof/aof.lock.json` (workspacePaths().lockPath) —
//     the separate per-vertical work-lock file is eliminated. update reads the
//     unified lock, passes the `work` SECTION (its recorded `files[]`) to
//     planApplyActions as `previousLock` for the drift-check, rebuilds the `work`
//     manifest, and writes `{ ...currentLock, work: <manifest> }` — preserving the
//     flat asset fields and the `planning` section, never reconstructing from a
//     fixed field set. The no-manifest guard keys off ABSENCE of `lock.work`.
//     (Guarded by acd-install-manifest-contract, section form.)
//   ADR-005: drift detection is the engine's: a managed file whose hash diverges
//     from the manifest classifies as `drift-warning` and is preserved, never
//     overwritten without --force. (Guarded by acd-no-clobber-without-force.)
//   ADR-006: cross-runtime mapping is delegated to the CAPABILITIES matrix via the
//     shared synthesis — no `runtime === "codex"`/`"claude"` installability branch
//     lives here. (Guarded by acd-capability-delegation.)
import path from "node:path";
import { existsSync } from "node:fs";
import { readdir, readFile, rm } from "node:fs/promises";
import { rewriteLegacyMemoryConfig } from "@aof/knowledge/memory-config";
import { renamedConfigKeys } from "@aof/contracts/legacy-run-values";
import { LOCAL_CONFIG_FILE } from "@aof/contracts/local-config";
import { readLock, writeLock } from "../lock.mjs";
import { createLockManifest, executeApplyActions, planApplyActions } from "../render-plan.mjs";
import { RUNTIMES } from "../model.mjs";
import { loadBundle } from "./bundle.mjs";
import { bundleVersion, summarizeActions, synthesizeBundleConfig } from "./bundle-synthesis.mjs";
import { practiceList, practiceRecord, practiceRuntimes, practiceStates } from "./bundle-compose.mjs";
import { workspacePaths } from "../workspace.mjs";
import { readConfig, writeConfig } from "./headroom.mjs";
import { ensureAofGitignore, ensureWorkDirGitFiles, workDirFor } from "../aof-gitignore.mjs";
// m43 / ADR-002: the co-authored `.claude/settings.json` is not in the render plan;
// the claude hook ENTRY lands through the surgical merge (the SAME call init makes, so
// the two doors cannot drift), after the plan has written the files its argv names.
import { applyClaudeSettingsMerge } from "../claude-settings.mjs";

// ADR-009: the install manifest is the `work` section of the single unified project
// lock `.aof/aof.lock.json` (resolved via workspacePaths().lockPath). There is no
// separate per-vertical work-lock file. The acd-install-manifest-contract fitness
// function greps this source to prove update names ONLY the unified lock.
export function workLockPath(targetDir) {
  return workspacePaths(targetDir).lockPath;
}

// `aof work update [dir] [--dry-run] [--force]`.
//
// Returns a structured result (for the CLI to print and for tests to assert):
//   { targetDir, runtimes, dryRun, force, notInitialized, actions, notInstallable,
//     desiredOutputs, manifest, manifestPath, manifestWritten, summary }
// When no install manifest exists, returns `notInitialized: true` having written
// NOTHING — the CLI maps that to a non-zero exit and points the user to init.
//
// A `bundleOverride` (a `{ resources, templates, descriptor }` object, or — 192/00 —
// a function of the project's config returning one) is a TEST-ONLY seam: it lets a
// test synthesize a modified bundle (a changed / added /
// dropped member) without mutating the real shipped `src/bundle/`. It is NOT a
// drift hook — the override only chooses WHICH bundle is loaded; all
// classification still flows through planApplyActions unchanged.
export async function updateWork(options = {}) {
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const dryRun = Boolean(options.dryRun);
  const force = Boolean(options.force);

  const lockPath = workLockPath(targetDir);

  // No-manifest guard (task 00 → ADR-009): update re-renders against a prior
  // install. Key off ABSENCE of the `work` SECTION of the unified lock (the lock
  // may exist for the asset/`planning` verticals while `work` has never run). If
  // there is no `work` section the repo was never `work init`-ed — refuse, write
  // nothing, and direct the user to init.
  const currentLock = await readLock(lockPath);
  const workSection = currentLock?.work ?? null;
  if (!workSection) {
    return {
      targetDir,
      dryRun,
      force,
      notInitialized: true,
      manifestPath: lockPath,
      manifestWritten: false,
      actions: [],
      notInstallable: [],
      message: "No ACD install found in .aof/aof.lock.json. Run `aof work init` first to install the ACD bundle."
    };
  }

  // The drift-check baseline is the `work` SECTION (its recorded `files[]` hashes),
  // NOT the whole unified lock — the engine compares desired vs on-disk vs this.
  const previousLock = workSection;

  // Re-render for the runtimes recorded at install time (ADR-006). Falls back to
  // claude only if a legacy manifest omitted them.
  const runtimes = normalizeRuntimes(previousLock.runtimes);

  // 192/ADR-003 — what the render includes is decided by the project's own config file: read it
  // once, load the bundle composed for it, and hand the same read to the synthesis. A function
  // `bundleOverride` is the test seam for a fixture bundle that must be loaded with that config.
  const project = await readConfig(targetDir);
  const bundle = typeof options.bundleOverride === "function"
    ? options.bundleOverride(project.config)
    : options.bundleOverride ?? loadBundle({ config: project.config });

  // The IDENTICAL synthesis init uses (shared helper, ADR-003). This is the only
  // structural surface update adds; classification is the engine's.
  const { desiredOutputs, notInstallable } = await synthesizeBundleConfig(bundle, { runtimes, targetDir, project });
  // 192/03 (ADR-006 §1, ADR-007 §1) — which practices THIS render holds, from the same read of the
  // config the bundle was composed for. Never asked again after the memory migration below, which
  // may rewrite the file: the list and the record are the answer the render used.
  const states = practiceStates(bundle.practices ?? [], project.config);
  // 198/ADR-001 §5 — a practice whose fragments are all runtime-scoped is listed with its runtimes.
  const practices = practiceList(bundle.practices ?? [], states, practiceRuntimes(bundle.descriptor?.members, Object.keys(RUNTIMES)));

  // Update semantics: previousLock IS the install manifest (ADR-004). The engine
  // classifies create/update/skip/drift-warning/delete by comparing the desired
  // hash vs. on-disk hash vs. this prior lock, with --force semantics. No drift
  // logic is authored here.
  const actions = await planApplyActions(desiredOutputs, previousLock, { force, targetDir });

  if (dryRun) {
    // 180/ADR-006 — the dry run reports the memory moves too. It read no config before, so a config
    // that does not parse still previews the bundle rather than failing here.
    const memoryConfig = await migrateMemoryConfig(await readConfig(targetDir).catch(() => null), { dryRun });
    const renamedKeys = await migrateRenamedConfigKeys(targetDir, await readConfig(targetDir).catch(() => null), { dryRun });
    return {
      targetDir,
      runtimes,
      dryRun,
      force,
      notInitialized: false,
      actions,
      notInstallable,
      desiredOutputs,
      manifestPath: lockPath,
      manifestWritten: false,
      ...(memoryConfig ? { memoryConfig } : {}),
      ...(renamedKeys ? { renamedKeys } : {}),
      controls: await moveControls({ targetDir, actions, config: project.config, dryRun: true, force }),
      practices,
      summary: summarizeActions(actions)
    };
  }

  await executeApplyActions(actions);

  // m43 / ADR-013/C4 — the `.aof/.gitignore` baseline is re-established on UPDATE too,
  // not only on init. It was called by `work-init.mjs` and by nothing else, so a
  // workspace initialised before a baseline entry existed would never receive it: the
  // artifact-sync queue would stay untracked-but-not-ignored in every worktree of every
  // existing install. Idempotent and additive, exactly as on the init path.
  await ensureAofGitignore(targetDir);

  const projectConfig = await readConfig(targetDir);
  const { config } = projectConfig;
  // 147/03 (R4) — the WORK DIR's own git files are ensured on update too, so an existing install
  // gets them: the heartbeat queues ignored and `STATE.md` merged by union, in every worktree.
  await ensureWorkDirGitFiles(workDirFor(targetDir, config));

  const memoryConfig = await migrateMemoryConfig(projectConfig, { dryRun });
  // 229/ADR-007 §4 — the renamed config keys are rewritten after the memory move, from a fresh read of the
  // file that move may have written, so neither step overwrites the other.
  const renamedKeys = await migrateRenamedConfigKeys(targetDir, await readConfig(targetDir), { dryRun });

  // 228/ADR-006 §4 — the registry moved from `.aof/loops/` to `.aof/controls/`. The plan above has
  // already removed each record aof installed there and left each one a person changed; this step
  // names what stayed, removes the folder when it is empty, and regenerates a generated
  // `loops.md` as `controls.md`. It runs after the render so the new registry is on disk to read.
  const controls = await moveControls({ targetDir, actions, config, dryRun, force, renderControlsDocument: options.renderControlsDocument });

  const claudeSettings = await applyClaudeSettingsMerge(targetDir, config);

  // Rewrite the install manifest (task 03, ADR-004 → ADR-009): createLockManifest
  // produces the lock-v2 record — it already PRESERVES drift-warned entries (keeps
  // their PRIOR entry, passed as previousLock = the `work` section) and DROPS
  // deleted ones. Re-attach the `bundle: { version }` set to the NEW bundle release,
  // MINUS the section's own `version` (the unified lock carries ONE top-level
  // version). This is the rewritten `work` SECTION.
  const baseManifest = createLockManifest({
    actions,
    desiredOutputs,
    previousLock,
    config: { packages: [] },
    // A no-op upgrade must leave the same manifest bytes on every runtime.
    preserveUnchanged: true,
    runtimes
  });
  // ADR-009: build the `work` section by EXPLICIT field selection — do NOT spread
  // `baseManifest`. createLockManifest spreads its `previousLock` (here the prior
  // `work` section), so baseManifest carries a stale top-level `version`/`bundle`;
  // spreading it would leak those into the nested `work` section. Pick fields only.
  const manifest = {
    generatedAt: baseManifest.generatedAt,
    // The NEW bundle release version (ADR-002 bundleVersion). A test that drives a
    // synthesized bundle may pass `bundleVersionOverride` to model a release bump.
    bundle: { version: options.bundleVersionOverride ?? bundleVersion() },
    runtimes,
    // Repo-relative paths with forward slashes (ADR-004). The renderer/lock layer
    // emits OS-separator paths; normalize here so the manifest is portable.
    files: baseManifest.files.map((entry) => ({ ...entry, path: String(entry.path).replaceAll("\\", "/") })),
    packages: baseManifest.packages,
    frameworks: baseManifest.frameworks,
    frameworkInstallAttempts: baseManifest.frameworkInstallAttempts,
    // 192/ADR-006 §1 — the practices this render was built with, for the work doctor to compare.
    practices: practiceRecord(bundle.practices ?? [], states)
  };
  // Read-merge-write (ADR-009): preserve the flat asset fields and the `planning`
  // section; replace ONLY the `work` key. Never reconstruct from a fixed field set.
  await writeLock(lockPath, { ...(currentLock ?? {}), work: manifest });

  return {
    targetDir,
    runtimes,
    dryRun,
    force,
    notInitialized: false,
    actions,
    notInstallable,
    desiredOutputs,
    manifest,
    manifestPath: lockPath,
    manifestWritten: true,
    ...(memoryConfig ? { memoryConfig } : {}),
    ...(renamedKeys ? { renamedKeys } : {}),
    controls,
    claudeSettings,
    practices,
    summary: summarizeActions(actions)
  };
}

// 228/ADR-006 §4 — the registry's move from `.aof/loops/` to `.aof/controls/`.
//
// WHAT IS REMOVED IS THE PLAN'S, NOT THIS STEP'S. Each `.aof/loops/*.md` aof installed is in the
// lock, so the plan's own stale-file rule deletes it when its recorded hash still matches and keeps
// and names it (`drift-warning`) when a person changed it. That is how "edited by hand" is judged
// here (the lock's hash, 228/05 Q2), and nothing in this step second-guesses it.
//
// This step adds only what the plan cannot say:
//   - a file left in `.aof/loops/` that no lock records (a person's own record) is named;
//   - the folder is removed once it is empty, and stays, named, while it is not;
//   - `<work.dir>/loops.md`, which no lock records, is judged by its `aof-generated` marker: a
//     generated one is regenerated as `controls.md` (through the document verb's own renderer,
//     handed in by the caller) and removed, a hand-written one stays and is named. A repository
//     that never had a `loops.md` gets no `controls.md`.
// A repository with neither reports `null`, so its update says nothing about the old names.
const LEGACY_CONTROLS_DIR = ".aof/loops";
const LEGACY_DOCUMENT = "loops.md";
const GENERATED_MARKER = /^<!-- aof-generated:/u;

async function filesUnder(root, base = root) {
  let entries;
  try { entries = await readdir(root, { withFileTypes: true }); }
  catch (error) { if (error?.code === "ENOENT" || error?.code === "ENOTDIR") return null; throw error; }
  const files = [];
  for (const entry of entries) {
    const child = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...(await filesUnder(child, base) ?? []));
    else files.push(path.relative(base, child).split(path.sep).join("/"));
  }
  return files;
}

async function moveControls({ targetDir, actions, config, dryRun, force = false, renderControlsDocument = null }) {
  const legacyDir = path.join(targetDir, ...LEGACY_CONTROLS_DIR.split("/"));
  const present = await filesUnder(legacyDir);
  const removing = new Set(actions
    .filter((item) => item.action === "delete" && String(item.path).replaceAll("\\", "/").startsWith(`${LEGACY_CONTROLS_DIR}/`))
    .map((item) => String(item.path).replaceAll("\\", "/")));
  // 238 — --force removes the retired folder whatever it holds; without it, unrecorded files are kept and named.
  const remaining = force ? [] : (present ?? []).map((file) => `${LEGACY_CONTROLS_DIR}/${file}`).filter((file) => !removing.has(file));

  let folderRemoved = false;
  if (present !== null && remaining.length === 0) {
    folderRemoved = true;
    if (!dryRun) await rm(legacyDir, { recursive: true, force: true });
  }

  const workDir = workDirFor(targetDir, config);
  const legacyDocument = path.join(workDir, LEGACY_DOCUMENT);
  const documentText = await readFile(legacyDocument, "utf8").catch((error) => {
    if (error?.code === "ENOENT") return null;
    throw error;
  });
  const relative = (file) => path.relative(targetDir, file).split(path.sep).join("/");
  const from = relative(legacyDocument);
  let document = null;
  if (documentText !== null) {
    if (!GENERATED_MARKER.test(documentText)) {
      document = { kept: from, reason: "it carries no aof-generated marker" };
    } else if (typeof renderControlsDocument !== "function") {
      // A caller that hands in no renderer (the delegation verbs' re-render) leaves the document for
      // the next `aof work update` rather than dropping it silently.
      document = { kept: from, reason: "this update cannot regenerate it; run `aof work update`" };
    } else {
      // The document verb owns the path and the write; a dry run asks its bare face, which writes nothing.
      try {
        const to = relative(await renderControlsDocument(targetDir, { write: !dryRun }));
        if (!dryRun) await rm(legacyDocument, { force: true });
        document = { from, to, written: !dryRun };
      } catch (error) {
        document = { kept: from, reason: `it could not be regenerated: ${error?.message ?? error}` };
      }
    }
  }

  if (present === null && document === null) return null;
  return { kept: remaining, folderRemoved: present !== null && folderRemoved, folderPresent: present !== null, document, dryRun };
}

// 180/ADR-006 — the old memory shape is rewritten into the node by FILLING, never re-authoring. The
// mapping, the node's key order and the conflict rule are `rewriteLegacyMemoryConfig`'s; this step
// only decides whether to write. No project config means no step and no config created; nothing
// moved means no write at all, so a current config keeps its bytes and its mtime; a pair spelled
// both ways is left as written and reported. The write is the one read-merge-write (127/ADR-005).
async function migrateMemoryConfig(projectConfig, { dryRun }) {
  if (!projectConfig || !existsSync(projectConfig.configPath)) return null;
  const { config, moves, conflicts } = rewriteLegacyMemoryConfig(projectConfig.config);
  const written = moves.length > 0 && !dryRun;
  if (written) await writeConfig(projectConfig.configPath, config);
  return { moves, conflicts, written };
}

// 229/ADR-007 §4 — THE RENAMED CONFIG KEYS, rewritten through `LEGACY_CONFIG_KEYS` (the table the loop's
// refusal and the doctor read, so the three can never disagree about which key is old). It sits beside the
// memory move and has its shape: no project config means no step and no config created; nothing renamed
// means no write at all, so a current config keeps its bytes and its mtime; a dry run reports the same
// rewrite and writes nothing. When both spellings are present the new key's value wins, and the old key is
// removed and named with the value it held. The per-person local file (`aof.config.local.json`) holds one of
// these keys too (`work.agents.session.effort`), so it is rewritten the same way when it is there.
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function valueAt(root, segments) {
  let value = root;
  for (const key of segments) {
    if (!isObject(value) || !Object.hasOwn(value, key)) return { present: false, value: undefined };
    value = value[key];
  }
  return { present: true, value };
}

// Removes the leaf, then every ancestor the removal left empty (never one that held anything else).
function removeAt(root, segments) {
  const chain = [root];
  for (const key of segments.slice(0, -1)) chain.push(chain.at(-1)[key]);
  delete chain.at(-1)[segments.at(-1)];
  for (let depth = segments.length - 1; depth > 0; depth -= 1) {
    if (Object.keys(chain[depth]).length > 0) break;
    delete chain[depth - 1][segments[depth - 1]];
  }
}

function setAt(root, segments, value) {
  let node = root;
  for (const key of segments.slice(0, -1)) {
    if (!isObject(node[key])) node[key] = {};
    node = node[key];
  }
  node[segments.at(-1)] = value;
}

// A key renamed IN PLACE keeps its position in the file: the object that holds it is rebuilt with the
// new name where the old one stood.
function renameKey(object, from, to) {
  const entries = Object.entries(object).map(([key, value]) => [key === from ? to : key, value]);
  for (const key of Object.keys(object)) delete object[key];
  for (const [key, value] of entries) object[key] = value;
}

export function rewriteRenamedConfigKeys(config) {
  const out = structuredClone(isObject(config) ? config : {});
  const moves = [];
  const discarded = [];
  for (const { from, to, value } of renamedConfigKeys(out)) {
    const fromSegments = from.split(".");
    const toSegments = to.split(".");
    const target = valueAt(out, toSegments);
    if (target.present) {
      discarded.push({ from, to, value, kept: target.value });
      removeAt(out, fromSegments);
      continue;
    }
    // The first segment the two spellings differ at: the whole branch moves when nothing else lives in it.
    let at = 0;
    while (fromSegments[at] === toSegments[at]) at += 1;
    const container = valueAt(out, fromSegments.slice(0, at)).value;
    const branch = at === fromSegments.length - 1 ? value : container[fromSegments[at]];
    const alone = at === fromSegments.length - 1 || (isObject(branch) && Object.keys(branch).length === 1 && fromSegments.length - at === 2);
    if (alone && !Object.hasOwn(container, toSegments[at])) renameKey(container, fromSegments[at], toSegments[at]);
    else {
      removeAt(out, fromSegments);
      setAt(out, toSegments, value);
    }
    moves.push({ from, to });
  }
  return { config: out, moves, discarded };
}

async function migrateRenamedConfigKeys(targetDir, projectConfig, { dryRun }) {
  const files = [];
  if (projectConfig && existsSync(projectConfig.configPath)) files.push({ file: projectConfig.configPath, read: async () => projectConfig.config });
  const localPath = path.join(path.dirname(projectConfig?.configPath ?? path.join(targetDir, ".aof", "aof.config.json")), LOCAL_CONFIG_FILE);
  if (existsSync(localPath)) files.push({ file: localPath, read: async () => JSON.parse(await readFile(localPath, "utf8")) });
  const moves = [];
  const discarded = [];
  let written = false;
  for (const { file, read } of files) {
    let config;
    try { config = await read(); } catch { continue; }
    const rewritten = rewriteRenamedConfigKeys(config);
    const label = path.relative(targetDir, file).split(path.sep).join("/");
    for (const move of rewritten.moves) moves.push({ ...move, file: label });
    for (const gone of rewritten.discarded) discarded.push({ ...gone, file: label });
    if ((rewritten.moves.length > 0 || rewritten.discarded.length > 0) && !dryRun) {
      await writeConfig(file, rewritten.config);
      written = true;
    }
  }
  if (moves.length === 0 && discarded.length === 0) return null;
  return { moves, discarded, written };
}

function normalizeRuntimes(runtimes) {
  const selected = Array.isArray(runtimes) && runtimes.length > 0 ? runtimes : ["claude"];
  const deduped = [...new Set(selected.map((runtime) => String(runtime).trim()).filter(Boolean))];
  for (const runtime of deduped) {
    if (!RUNTIMES[runtime]) {
      throw new Error(`Unsupported runtime "${runtime}" in the install manifest. Expected one of: ${Object.keys(RUNTIMES).join(", ")}.`);
    }
  }
  return deduped;
}
