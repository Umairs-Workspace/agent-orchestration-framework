// Traceability wiring for milestone 01 / story 02 `work-update`.
//
// Every @executable scenario AND every Scenario-Outline Examples row across the
// story's four task features is covered here, exercised against the REAL update
// implementation (`updateWork` in ../packages/core/src/work/update.mjs) — itself a thin
// orchestrator over the locked engine (no drift logic authored in tests):
//
//   00_classify-against-manifest.feature — skip/update/create classification;
//        --dry-run reports without writing; no manifest refuses → points to init
//   01_no-clobber-without-force.feature  — a locally-edited managed file is
//        drift-warned + preserved; --force overwrites with the new bundle content
//   02_delete-stale-members.feature      — a dropped member is deleted if
//        unmodified, drift-warned + preserved if edited locally
//   03_update-rewrites-manifest.feature  — the rewritten `work` SECTION of the
//        unified .aof/aof.lock.json records the new release + fresh hashes;
//        drift-warned entries preserved; deleted absent
//
// Story 02 / task 01 (ADR-009, unified lock) @executable scenarios are folded in
// here too: the manifest is the `work` section of aof.lock.json (no separate
// aof.work.lock.json); writing the `work` section preserves the asset/`planning`
// sections; and the drift-check reads the `work` section's recorded hashes.
//
// The fixture members `fixture-added-member` / `fixture-dropped-member` are
// SYNTHESIZED, not shipped ACD actors: tests pass `updateWork({ bundleOverride })`
// — a test-only seam that only chooses WHICH bundle is loaded; all
// create/update/skip/drift/delete classification still flows through
// planApplyActions. The "base install" is built with `installBase`, which reuses
// the SAME engine path init uses (synthesize → planApplyActions(null) →
// executeApplyActions → createLockManifest → writeLock) — no hand-rolled drift.
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeLock } from "../src/lock.mjs";
import { createLockManifest, executeApplyActions, planApplyActions } from "../src/render-plan.mjs";
import { loadBundle } from "../src/work/bundle.mjs";
import { synthesizeBundleConfig } from "../src/work/bundle-synthesis.mjs";
import { updateWork, workLockPath } from "../src/work/update.mjs";
import { stat, utimes, mkdir } from "node:fs/promises";
import { assets } from "./support/assets-services.mjs";
import { assembleCommandsInitUpdate } from "../src/application/bindings/commands/init-update.mjs";
import { assembleWorkMemory } from "../src/application/bindings/work/memory.mjs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hashContent } from "../src/lock.mjs";
import { readShippedManifest } from "../src/work/bundle-manifest.mjs";
import { EXAMPLES_REL, MEMO_TEXT, VARIANT_TEXT, baseFixture, only, templatesOnly, variantFixture } from "./bundle-compose.suite.mjs";
import { renderBundleTemplateOutputs } from "../src/work/bundle.mjs";

async function tempRepo(prefix = "aof-update-test-") {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}

function p(dir, ...rel) {
  return path.join(dir, ...rel);
}

function fwd(filePath) {
  return String(filePath).replaceAll("\\", "/");
}

// Build a base install of `bundle` into `repo`, reusing the engine path init uses.
// This is a test fixture builder — NOT a second drift engine: it computes the
// desired set, plans against an EMPTY previousLock, executes, and writes the
// install manifest exactly as init does. It lets a test seed a repo whose manifest
// includes a synthesized fixture member (so update can later drop it).
async function installBase(repo, bundle, runtimes = ["claude"], version = "1.0.0", foreign = {}) {
  const { desiredOutputs } = await synthesizeBundleConfig(bundle, { runtimes, targetDir: repo });
  const actions = await planApplyActions(desiredOutputs, null, { force: false, targetDir: repo });
  await executeApplyActions(actions);
  const base = createLockManifest({ actions, desiredOutputs, previousLock: null, config: { packages: [] }, runtimes });
  // ADR-009: the install manifest is the `work` SECTION of the unified lock (minus
  // its own `version`). Build it exactly as initWork does and read-merge-write it
  // under `work`, preserving any seeded foreign sections (asset fields/`planning`).
  const work = {
    generatedAt: base.generatedAt,
    bundle: { version },
    runtimes,
    files: base.files.map((entry) => ({ ...entry, path: fwd(entry.path) })),
    packages: base.packages,
    frameworks: base.frameworks,
    frameworkInstallAttempts: base.frameworkInstallAttempts
  };
  await writeLock(workLockPath(repo), { ...foreign, work });
  return work;
}

// Read the `work` SECTION of the unified lock the way every reader does.
async function readWorkSection(repo) {
  const lock = JSON.parse(await readFile(workLockPath(repo), "utf8"));
  return lock.work;
}

// A pre-existing unified lock carrying foreign sections (asset fields + a
// `planning` section) that `work update` must preserve byte-intact.
function seededForeignLock() {
  return {
    version: 2,
    generatedAt: "2026-06-19T00:00:00.000Z",
    runtimes: ["claude"],
    files: [
      {
        path: ".claude/agents/own-resource.md",
        runtime: "claude",
        resource: { id: "own-resource", kind: "agent" },
        hash: "sha256:" + "c".repeat(64),
        generatedAt: "2026-06-19T00:00:00.000Z"
      }
    ],
    packages: [],
    frameworks: [],
    frameworkInstallAttempts: [],
    planning: {
      generatedAt: "2026-06-19T00:00:00.000Z",
      source: "phuryn/pm-skills",
      marketplaceName: "pm-skills",
      marketplaceVersion: "2.0.0",
      sha: "d384f0c9eb81fe74656a4f6da168587836939edb",
      runtime: "claude",
      plugins: [{ name: "pm-execution", marketplace: "pm-skills" }],
      codex: null
    }
  };
}

// A synthesized agent member that is not a shipped ACD actor.
function fixtureMember(id) {
  return { id, kind: "agent", runtimes: ["claude"], name: id, description: `fixture ${id}`, body: `# ${id}\n\nFixture body for ${id}.\n` };
}

function withMember(bundle, member) {
  return { ...bundle, resources: [...bundle.resources, member] };
}

// A new bundle whose `aof-architect` body differs from the recorded release.
function withChangedArchitect(bundle, marker = "\nUPSTREAM CHANGE\n") {
  return {
    ...bundle,
    resources: bundle.resources.map((res) => (res.id === "aof-architect" ? { ...res, body: res.body + marker } : res))
  };
}

const ARCHITECT_REL = ".claude/agents/aof-architect.md";

function actionsByClass(result, action) {
  return result.actions.filter((item) => item.action === action).map((item) => fwd(item.path));
}

function classOf(result, relPath) {
  const item = result.actions.find((entry) => fwd(entry.path) === relPath);
  return item ? item.action : undefined;
}

export const workUpdateTests = [
  // ====================================================================
  // 00_classify-against-manifest.feature
  // ====================================================================

  {
    name: "work-update/classify: nothing changed since install — every member up-to-date, no file written",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        // Snapshot the disk + manifest before update.
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        const before = await readFile(architect, "utf8");
        const lockBefore = await readFile(workLockPath(repo), "utf8");

        const result = await updateWork({ targetDir: repo, bundleOverride: base, bundleVersionOverride: "1.0.0" });
        assert.equal(result.notInitialized, false, "not refused");
        // Every action is a skip (up-to-date); none created/updated/deleted/drifted.
        assert.equal(result.summary.created, 0, "nothing created");
        assert.equal(result.summary.updated, 0, "nothing updated");
        assert.equal(result.summary.deleted, 0, "nothing deleted");
        assert.equal(result.summary["drift-warning"], 0, "nothing drifted");
        assert.ok(result.summary.skipped > 0, "members reported up-to-date (skip)");
        // No managed file written or changed.
        assert.equal(await readFile(architect, "utf8"), before, "managed file unchanged on disk");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/classify: a member changed upstream + on-disk unmodified — update rewrites it",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        const changed = withChangedArchitect(base);

        const result = await updateWork({ targetDir: repo, bundleOverride: changed, bundleVersionOverride: "2.0.0" });
        assert.equal(classOf(result, ARCHITECT_REL), "update", "aof-architect reported as updated");
        const onDisk = await readFile(p(repo, ".claude", "agents", "aof-architect.md"), "utf8");
        assert.ok(onDisk.includes("UPSTREAM CHANGE"), "file on disk now matches new bundle content");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/classify: the bundle adds a new member — update creates it",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        const added = withMember(base, fixtureMember("fixture-added-member"));

        const result = await updateWork({ targetDir: repo, bundleOverride: added, bundleVersionOverride: "2.0.0" });
        const createdRel = ".claude/agents/fixture-added-member.md";
        assert.equal(classOf(result, createdRel), "create", "fixture-added-member reported as created");
        assert.ok(existsSync(p(repo, ".claude", "agents", "fixture-added-member.md")), "new file exists on disk");
        const content = await readFile(p(repo, ".claude", "agents", "fixture-added-member.md"), "utf8");
        assert.ok(content.includes("Fixture body for fixture-added-member"), "new file has the new bundle content");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/classify: --dry-run reports update/create/skip and writes/creates/deletes nothing",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        // Changes one member, adds one member, leaves the rest identical.
        const next = withMember(withChangedArchitect(base), fixtureMember("fixture-added-member"));

        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        const architectBefore = await readFile(architect, "utf8");
        const lockBefore = await readFile(workLockPath(repo), "utf8");

        const result = await updateWork({ targetDir: repo, bundleOverride: next, bundleVersionOverride: "2.0.0", dryRun: true });
        assert.equal(result.manifestWritten, false, "manifest not written on dry-run");
        assert.equal(classOf(result, ARCHITECT_REL), "update", "changed member listed as update");
        assert.equal(classOf(result, ".claude/agents/fixture-added-member.md"), "create", "added member listed as create");
        assert.ok(result.summary.skipped > 0, "unchanged members listed as skip");
        // Nothing written, created, or deleted.
        assert.equal(await readFile(architect, "utf8"), architectBefore, "changed member not written");
        assert.ok(!existsSync(p(repo, ".claude", "agents", "fixture-added-member.md")), "added member not created");
        assert.equal(await readFile(workLockPath(repo), "utf8"), lockBefore, "manifest untouched on dry-run");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/classify: no install manifest refuses (non-zero) and points to aof work init",
    run: async () => {
      const repo = await tempRepo();
      try {
        assert.ok(!existsSync(workLockPath(repo)), "no work manifest present");
        const result = await updateWork({ targetDir: repo });
        assert.equal(result.notInitialized, true, "refused → CLI maps to non-zero exit");
        assert.equal(result.manifestWritten, false, "wrote nothing");
        assert.equal(result.actions.length, 0, "no actions");
        assert.ok(/not? .*install|No ACD install/i.test(result.message), "reports the repo is not initialized");
        assert.ok(/aof work init/.test(result.message), "directs the user to run aof work init");
        // Nothing written at all.
        assert.ok(!existsSync(workLockPath(repo)), "still no manifest");
        assert.ok(!existsSync(p(repo, ".claude")), "no runtime root written");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: classification from (bundle-vs-manifest) x (disk-vs-manifest).
  {
    name: "work-update/classify: outline — (unchanged,unmodified)=skip (differs,unmodified)=update (new,absent)=create",
    run: async () => {
      // skip: unchanged bundle, unmodified disk.
      {
        const repo = await tempRepo();
        try {
          const base = loadBundle();
          await installBase(repo, base);
          const result = await updateWork({ targetDir: repo, bundleOverride: base, bundleVersionOverride: "1.0.0" });
          assert.equal(classOf(result, ARCHITECT_REL), "skip", "unchanged+unmodified → skip");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // update: content differs, disk unmodified.
      {
        const repo = await tempRepo();
        try {
          const base = loadBundle();
          await installBase(repo, base);
          const result = await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0" });
          assert.equal(classOf(result, ARCHITECT_REL), "update", "differs+unmodified → update");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // create: new member, absent on disk.
      {
        const repo = await tempRepo();
        try {
          const base = loadBundle();
          await installBase(repo, base);
          const result = await updateWork({ targetDir: repo, bundleOverride: withMember(base, fixtureMember("fixture-added-member")), bundleVersionOverride: "2.0.0" });
          assert.equal(classOf(result, ".claude/agents/fixture-added-member.md"), "create", "new+absent → create");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    }
  },

  // ====================================================================
  // 01_no-clobber-without-force.feature
  // ====================================================================

  {
    name: "work-update/no-clobber: a file edited locally AND changed upstream is preserved and drift-warned",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        const edited = `${await readFile(architect, "utf8")}\nLOCAL EDIT\n`;
        await writeFile(architect, edited, "utf8");

        const result = await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0" });
        assert.equal(classOf(result, ARCHITECT_REL), "drift-warning", "reported as drifted (drift-warning), not overwritten");
        assert.equal(await readFile(architect, "utf8"), edited, "on-disk content unchanged from the local edit");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/no-clobber: a locally-edited managed file is recognised as user-modified (hash mismatch triggers protection)",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        await writeFile(architect, `${await readFile(architect, "utf8")}\nLOCAL EDIT\n`, "utf8");

        const result = await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0" });
        const item = result.actions.find((entry) => fwd(entry.path) === ARCHITECT_REL);
        assert.equal(item.action, "drift-warning", "the mismatch classifies the file as drift-warning");
        // The reason explains the file no longer matches and that --force is needed.
        assert.match(item.reason, /modified|--force/, `reason explains the no-clobber protection: ${item.reason}`);
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/no-clobber: --force overwrites the locally-edited file with the new bundle content",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base);
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        await writeFile(architect, `${await readFile(architect, "utf8")}\nLOCAL EDIT\n`, "utf8");

        const result = await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0", force: true });
        assert.equal(classOf(result, ARCHITECT_REL), "update", "reported as updated under --force");
        const onDisk = await readFile(architect, "utf8");
        assert.ok(onDisk.includes("UPSTREAM CHANGE"), "on-disk content now matches new bundle content");
        assert.ok(!onDisk.includes("LOCAL EDIT"), "the local edit was overwritten");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: changed-upstream member's outcome depends on local edits and --force.
  {
    name: "work-update/no-clobber: outline — (unmodified,no)=update (locally-modified,no)=drift-warn (locally-modified,yes)=force-overwrite",
    run: async () => {
      const base = loadBundle();
      const changed = withChangedArchitect(base);
      // Row 1: unmodified, no force → update.
      {
        const repo = await tempRepo();
        try {
          await installBase(repo, base);
          const result = await updateWork({ targetDir: repo, bundleOverride: changed, bundleVersionOverride: "2.0.0" });
          assert.equal(classOf(result, ARCHITECT_REL), "update", "row1: unmodified+no-force → update");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // Row 2: locally-modified, no force → drift-warn, preserve.
      {
        const repo = await tempRepo();
        try {
          await installBase(repo, base);
          const architect = p(repo, ".claude", "agents", "aof-architect.md");
          const edited = `${await readFile(architect, "utf8")}\nEDIT\n`;
          await writeFile(architect, edited, "utf8");
          const result = await updateWork({ targetDir: repo, bundleOverride: changed, bundleVersionOverride: "2.0.0" });
          assert.equal(classOf(result, ARCHITECT_REL), "drift-warning", "row2: modified+no-force → drift-warn");
          assert.equal(await readFile(architect, "utf8"), edited, "row2: preserved");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // Row 3: locally-modified, force → force-overwrite (update).
      {
        const repo = await tempRepo();
        try {
          await installBase(repo, base);
          const architect = p(repo, ".claude", "agents", "aof-architect.md");
          await writeFile(architect, `${await readFile(architect, "utf8")}\nEDIT\n`, "utf8");
          const result = await updateWork({ targetDir: repo, bundleOverride: changed, bundleVersionOverride: "2.0.0", force: true });
          assert.equal(classOf(result, ARCHITECT_REL), "update", "row3: modified+force → overwrite (update)");
          assert.ok((await readFile(architect, "utf8")).includes("UPSTREAM CHANGE"), "row3: overwritten with bundle content");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    }
  },

  // ====================================================================
  // 02_delete-stale-members.feature
  // ====================================================================

  {
    name: "work-update/delete-stale: a stale member's unmodified file is deleted",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        const withFixture = withMember(base, fixtureMember("fixture-dropped-member"));
        await installBase(repo, withFixture);
        const stale = p(repo, ".claude", "agents", "fixture-dropped-member.md");
        assert.ok(existsSync(stale), "stale member installed on disk");

        // New bundle no longer declares the fixture member.
        const result = await updateWork({ targetDir: repo, bundleOverride: base, bundleVersionOverride: "2.0.0" });
        assert.equal(classOf(result, ".claude/agents/fixture-dropped-member.md"), "delete", "reported as deleted");
        assert.ok(!existsSync(stale), "file no longer exists on disk");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/delete-stale: a stale member edited locally is preserved and drift-warned (not deleted)",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        const withFixture = withMember(base, fixtureMember("fixture-dropped-member"));
        await installBase(repo, withFixture);
        const stale = p(repo, ".claude", "agents", "fixture-dropped-member.md");
        const edited = `${await readFile(stale, "utf8")}\nLOCAL EDIT\n`;
        await writeFile(stale, edited, "utf8");

        const result = await updateWork({ targetDir: repo, bundleOverride: base, bundleVersionOverride: "2.0.0" });
        assert.equal(classOf(result, ".claude/agents/fixture-dropped-member.md"), "drift-warning", "reported as drifted, not deleted");
        assert.ok(existsSync(stale), "file still exists on disk");
        assert.equal(await readFile(stale, "utf8"), edited, "local-edit content unchanged");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: stale member's outcome depends on whether its file was edited.
  {
    name: "work-update/delete-stale: outline — (unmodified)=deleted (locally-modified)=drift-warn,preserved",
    run: async () => {
      const base = loadBundle();
      // Row 1: unmodified → deleted.
      {
        const repo = await tempRepo();
        try {
          await installBase(repo, withMember(base, fixtureMember("fixture-dropped-member")));
          const stale = p(repo, ".claude", "agents", "fixture-dropped-member.md");
          const result = await updateWork({ targetDir: repo, bundleOverride: base, bundleVersionOverride: "2.0.0" });
          assert.equal(classOf(result, ".claude/agents/fixture-dropped-member.md"), "delete", "row1: unmodified → deleted");
          assert.ok(!existsSync(stale), "row1: removed from disk");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // Row 2: locally-modified → drift-warn, preserved.
      {
        const repo = await tempRepo();
        try {
          await installBase(repo, withMember(base, fixtureMember("fixture-dropped-member")));
          const stale = p(repo, ".claude", "agents", "fixture-dropped-member.md");
          const edited = `${await readFile(stale, "utf8")}\nEDIT\n`;
          await writeFile(stale, edited, "utf8");
          const result = await updateWork({ targetDir: repo, bundleOverride: base, bundleVersionOverride: "2.0.0" });
          assert.equal(classOf(result, ".claude/agents/fixture-dropped-member.md"), "drift-warning", "row2: modified → drift-warn");
          assert.equal(await readFile(stale, "utf8"), edited, "row2: preserved");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    }
  },

  // ====================================================================
  // 03_update-rewrites-manifest.feature
  // ====================================================================

  {
    name: "work-update/manifest: rewritten manifest records the new release and the freshly written hashes",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base, ["claude"], "1.0.0");
        const next = withMember(withChangedArchitect(base), fixtureMember("fixture-added-member"));

        const result = await updateWork({ targetDir: repo, bundleOverride: next, bundleVersionOverride: "2.5.0" });
        assert.equal(result.manifestWritten, true, "manifest rewritten");
        const work = await readWorkSection(repo);
        assert.equal(work.bundle.version, "2.5.0", "work.bundle.version records the new release");

        // Each updated/created member's files[] hash matches the file freshly written.
        const { hashFileIfExists } = await import("../src/lock.mjs");
        for (const item of result.actions.filter((a) => a.action === "update" || a.action === "create")) {
          const rel = fwd(item.path);
          const entry = work.files.find((f) => f.path === rel);
          assert.ok(entry, `manifest has an entry for ${rel}`);
          const diskHash = await hashFileIfExists(p(repo, ...rel.split("/")));
          assert.equal(entry.hash, diskHash, `${rel} manifest hash matches the file on disk`);
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-update/manifest: a drift-warned member keeps its previous entry (unchanged, not dropped)",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        await installBase(repo, base, ["claude"], "1.0.0");
        const workBefore = await readWorkSection(repo);
        const archEntryBefore = workBefore.files.find((f) => f.path === ARCHITECT_REL);

        // Edit locally + change upstream → drift-warning.
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        await writeFile(architect, `${await readFile(architect, "utf8")}\nLOCAL EDIT\n`, "utf8");
        const result = await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0" });
        assert.equal(classOf(result, ARCHITECT_REL), "drift-warning", "the member drifted");

        const workAfter = await readWorkSection(repo);
        const archEntryAfter = workAfter.files.find((f) => f.path === ARCHITECT_REL);
        assert.ok(archEntryAfter, "drift-warned member's entry is NOT dropped from the manifest");
        assert.deepEqual(archEntryAfter, archEntryBefore, "the entry is unchanged from before the update (prior entry preserved)");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    // @executable (task 01): writing the `work` section preserves the other lock
    // sections — a pre-existing asset + `planning` set survives byte-intact, only
    // the `work` key is rewritten, and the unified lock remains the only lock file.
    name: "work-update/manifest: re-rendering the `work` section preserves the asset fields and the `planning` section",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        // Seed the unified lock with foreign asset + `planning` sections AND a base
        // `work` section in one read-merge-write (so update has something to rewrite).
        const seeded = seededForeignLock();
        await installBase(repo, base, ["claude"], "1.0.0", seeded);

        await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0" });

        // The unified lock is the only lock file.
        const lockFiles = (await readdir(p(repo, ".aof"))).filter((n) => n.endsWith(".lock.json"));
        assert.deepEqual(lockFiles, ["aof.lock.json"], "only the unified aof.lock.json under .aof/");
        assert.equal(path.basename(workLockPath(repo)), "aof.lock.json", "the unified lock path");

        const lock = JSON.parse(await readFile(workLockPath(repo), "utf8"));
        // The `work` section was rewritten to the new release.
        assert.equal(lock.work.bundle.version, "2.0.0", "work.bundle.version rewritten");
        // The foreign sections survive byte-intact.
        assert.deepEqual(lock.files, seeded.files, "asset files[] preserved unchanged");
        assert.deepEqual(lock.packages, seeded.packages, "asset packages preserved");
        assert.deepEqual(lock.frameworks, seeded.frameworks, "asset frameworks preserved");
        assert.deepEqual(lock.planning, seeded.planning, "the `planning` section preserved unchanged");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    // @executable (task 01): the bundle drift-check reads the `work` section's
    // recorded hashes. A tracked bundle file modified since install is drift-warned
    // (not overwritten) because its on-disk hash diverges from the `work` section's
    // recorded entry — proving update keys off `lock.work.files`, not a flat lock.
    name: "work-update/drift-check: a tracked file modified since install drift-warns from the `work` section's recorded hash",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        // Seed foreign sections alongside the base `work` section so the lock has
        // BOTH a `planning` section and the `work` section whose hashes drive drift.
        await installBase(repo, base, ["claude"], "1.0.0", seededForeignLock());
        // The `work` section records the tracked file's install hash.
        const recorded = (await readWorkSection(repo)).files.find((f) => f.path === ARCHITECT_REL);
        assert.ok(recorded && recorded.hash, "the `work` section records the tracked file's install hash");

        // Modify the tracked file on disk so its hash diverges from the recording.
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        const edited = `${await readFile(architect, "utf8")}\nLOCAL EDIT\n`;
        await writeFile(architect, edited, "utf8");

        // Run update without --force: the engine compares disk-hash vs the `work`
        // section's recorded hash → drift-warning; the file is NOT overwritten.
        const result = await updateWork({ targetDir: repo, bundleOverride: withChangedArchitect(base), bundleVersionOverride: "2.0.0" });
        assert.equal(classOf(result, ARCHITECT_REL), "drift-warning", "drift fires from the `work` section's recorded hash");
        assert.equal(await readFile(architect, "utf8"), edited, "the modified file is not overwritten");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: each post-update file class maps to its manifest-entry outcome.
  {
    name: "work-update/manifest: outline — updated=new-hash created=new-entry drift-warned=prior-entry deleted=absent",
    run: async () => {
      const repo = await tempRepo();
      try {
        const base = loadBundle();
        // Base install: includes the soon-to-be-stale fixture member.
        const withFixture = withMember(base, fixtureMember("fixture-dropped-member"));
        await installBase(repo, withFixture, ["claude"], "1.0.0");
        const workBefore = await readWorkSection(repo);
        const updatedHashBefore = workBefore.files.find((f) => f.path === ".claude/agents/aof-developer.md").hash;
        const driftEntryBefore = workBefore.files.find((f) => f.path === ARCHITECT_REL);

        // Set up one of each class:
        //  - updated: aof-developer changes upstream, disk unmodified.
        //  - created: fixture-added-member is new in the bundle.
        //  - drift-warned: aof-architect changes upstream AND was edited locally.
        //  - deleted: fixture-dropped-member removed from the bundle, disk unmodified.
        const architect = p(repo, ".claude", "agents", "aof-architect.md");
        await writeFile(architect, `${await readFile(architect, "utf8")}\nLOCAL EDIT\n`, "utf8");

        const next = {
          ...base, // base has NO fixture-dropped-member → it will be deleted
          resources: [
            ...base.resources.map((res) => {
              if (res.id === "aof-developer") return { ...res, body: res.body + "\nDEV UPSTREAM\n" };
              if (res.id === "aof-architect") return { ...res, body: res.body + "\nARCH UPSTREAM\n" };
              return res;
            }),
            fixtureMember("fixture-added-member")
          ]
        };

        const result = await updateWork({ targetDir: repo, bundleOverride: next, bundleVersionOverride: "2.0.0" });
        const work = await readWorkSection(repo);

        // updated → new hash
        assert.equal(classOf(result, ".claude/agents/aof-developer.md"), "update", "developer updated");
        const devEntry = work.files.find((f) => f.path === ".claude/agents/aof-developer.md");
        assert.notEqual(devEntry.hash, updatedHashBefore, "updated member → new hash");

        // created → new entry
        assert.equal(classOf(result, ".claude/agents/fixture-added-member.md"), "create", "added created");
        assert.ok(work.files.some((f) => f.path === ".claude/agents/fixture-added-member.md"), "created member → new entry");

        // drift-warned → prior entry preserved
        assert.equal(classOf(result, ARCHITECT_REL), "drift-warning", "architect drift-warned");
        const archEntry = work.files.find((f) => f.path === ARCHITECT_REL);
        assert.deepEqual(archEntry, driftEntryBefore, "drift-warned member → prior entry preserved");

        // deleted → absent
        assert.equal(classOf(result, ".claude/agents/fixture-dropped-member.md"), "delete", "fixture deleted");
        assert.ok(!work.files.some((f) => f.path === ".claude/agents/fixture-dropped-member.md"), "deleted member → absent from manifest");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },

  // ════════════════ milestone 180 / story 02 task 00 — the memory node migration ════════════════
  ...memoryMigrationTests(),
  ...renamedKeyTests(),
  ...autonomousGoneTests(),

  // ════════════════ milestone 192 / story 00 task 03 — a render reads the project's own config ════════════════
  ...projectConfigRenderTests(),

  // ════════════════ milestone 192 / story 01 tasks 00, 01 — a practice ships a variant of a template ════════════════
  ...templateVariantUpdateTests(),
];

// 180/02 task 00 — `aof work update` moves every old memory key into the node (180/ADR-006). THE
// FIXTURE is the feature's: a temp project initialised by the engine path init uses, whose config is
// then replaced by the scenario's, written as 2-space JSON. "runs" is the `work:update` command —
// its `run`, then its `--json` and text faces. Declared as a function so the array above can spread
// it before the bindings below are initialised.
function memoryMigrationTests() {
  const E1 = { name: "p", resources: [], graph: { share: "git-refs", remote: "upstream" }, work: { dir: "./wiki/work" }, memory: { backend: "local", sources: ["claude-auto-memory"], graphify: { extractionBackend: "ollama" } } };
  const refuse = (name) => async () => { throw new Error(`work:update must not load the ${name} memory backend`); };
  const { workUpdateCommand } = assembleCommandsInitUpdate({
    workInitServices: assets.work.init,
    workMemoryServices: assembleWorkMemory({ provideMemoryLocalBackend: refuse("local"), provideMemoryGraphifyBackend: refuse("graphify") }),
  });
  const PAST = new Date("2026-01-01T00:00:00Z");
  const t = (name, run) => ({ name: `180/02 task 00: ${name}`, run });
  const configFile = (repo) => p(repo, ".aof", "aof.config.json");

  async function withProject(config, run) {
    const repo = await tempRepo("aof-180-02-");
    try {
      await installBase(repo, loadBundle());
      if (config !== undefined) {
        await mkdir(p(repo, ".aof"), { recursive: true });
        await writeFile(configFile(repo), `${JSON.stringify(config, null, 2)}\n`);
        await utimes(configFile(repo), PAST, PAST);
      }
      await run(repo);
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  }
  async function update(repo, { dryRun = false } = {}) {
    const result = await workUpdateCommand.run({ targetDir: repo, ...(dryRun ? { dryRun } : {}) });
    return { result, json: workUpdateCommand.cli.json(result), text: workUpdateCommand.cli.render(result) };
  }
  const readConfigFile = async (repo) => JSON.parse(await readFile(configFile(repo), "utf8"));
  const fileState = async (repo) => ({ bytes: await readFile(configFile(repo), "utf8"), mtime: (await stat(configFile(repo))).mtimeMs });
  const memoryLines = (text) => text.split("\n").filter((line) => line.startsWith("memory:"));
  const moves = (memoryConfig) => memoryConfig.moves.map(({ from, to }) => `${from} → ${to}`);

  return [
    t("E1 · every old key moves into the node, in the node's key order", () => withProject(E1, async (repo) => {
      const { json, text } = await update(repo);
      assert.equal(await readFile(configFile(repo), "utf8"), `${JSON.stringify({ name: "p", resources: [], work: { dir: "./wiki/work" }, memory: { backend: "local", corpora: ["work", "imports", "code", "operator"], graph: { share: "git-refs", remote: "upstream" }, backends: { graphify: { extractionBackend: "ollama" } } } }, null, 2)}\n`);
      assert.deepEqual(moves(json.memoryConfig), ["memory.sources → memory.corpora", "memory.graphify → memory.backends.graphify", "graph → memory.graph"]);
      assert.equal(json.memoryConfig.written, true);
      assert.deepEqual(memoryLines(text), ["memory: memory.sources → memory.corpora", "memory: memory.graphify → memory.backends.graphify", "memory: graph → memory.graph"]);
    })),
    t("E2 · with no memory node, the node takes the place where graph stood", () => withProject({ name: "p", resources: [], graph: { share: "off" }, work: { dir: "./wiki/work" } }, async (repo) => {
      await update(repo);
      const config = await readConfigFile(repo);
      assert.deepEqual(Object.keys(config), ["name", "resources", "memory", "work"]);
      assert.deepEqual(config.memory, { graph: { share: "off" } });
    })),
    ...[
      ["E3 ", { backend: "local", sources: [] }, { backend: "local" }],
      ["", { backend: "local", sources: ["claude-auto-memory"] }, { backend: "local", corpora: ["work", "imports", "code", "operator"] }],
      ["", { backend: "graphify", graphify: {} }, { backend: "graphify", backends: { graphify: {} } }],
      ["", { graphify: { extractionBackend: "claude-cli" } }, { backends: { graphify: { extractionBackend: "claude-cli" } } }],
    ].map(([example, before, after]) => t(`each old key moves on its own — ${example}${JSON.stringify(before)}`, () => withProject({ name: "p", resources: [], memory: before }, async (repo) => {
      await update(repo);
      assert.deepEqual((await readConfigFile(repo)).memory, after);
    }))),
    t("E4 · every other section serializes exactly as before", () => {
      const config = { $schema: "https://aof.local/schemas/aof.schema.json", ...E1, work: { dir: "./wiki/work", agents: { mode: "solo" } }, mesh: { fabric: "direct", address: "127.0.0.1" }, settings: { theme: "dark", nested: { a: [1, 2] } } };
      return withProject(config, async (repo) => {
        await update(repo);
        const after = await readConfigFile(repo);
        for (const key of ["$schema", "name", "resources", "work", "mesh", "settings"]) assert.equal(JSON.stringify(after[key]), JSON.stringify(config[key]), key);
        assert.equal(after.memory.backend, "local");
      });
    }),
    t("E5 · a new-shape config is not written", () => withProject({ name: "p", resources: [], memory: { backend: "local", corpora: ["work", "imports", "code", "operator"], graph: { share: "off" } } }, async (repo) => {
      const before = await fileState(repo);
      const { json, text } = await update(repo);
      assert.deepEqual(await fileState(repo), before, "bytes and modification time unchanged");
      assert.deepEqual(json.memoryConfig, { moves: [], conflicts: [], written: false });
      assert.deepEqual(memoryLines(text), []);
    })),
    t("E6 · a second run moves nothing", () => withProject(E1, async (repo) => {
      await update(repo);
      await utimes(configFile(repo), PAST, PAST);
      const first = await fileState(repo);
      const { json } = await update(repo);
      assert.deepEqual(json.memoryConfig.moves, []);
      assert.equal(json.memoryConfig.written, false);
      assert.deepEqual(await fileState(repo), first);
    })),
    t("E7 · a dry run lists the moves and writes nothing", () => withProject(E1, async (repo) => {
      const before = await fileState(repo);
      const { json } = await update(repo, { dryRun: true });
      assert.deepEqual(moves(json.memoryConfig), ["memory.sources → memory.corpora", "memory.graphify → memory.backends.graphify", "graph → memory.graph"]);
      assert.equal(json.memoryConfig.written, false);
      assert.deepEqual(await fileState(repo), before);
      assert.equal(before.bytes, `${JSON.stringify(E1, null, 2)}\n`);
    })),
    t("a project without a config still updates, and no config is created", () => withProject(undefined, async (repo) => {
      const { result, json } = await update(repo);
      assert.equal(result.manifestWritten, true, "the update completes and rewrites the lock");
      assert.equal("memoryConfig" in json, false);
      assert.equal(existsSync(configFile(repo)), false);
    })),
    t("E8 · a conflicting pair stays as written while the other keys still move", () => withProject({ name: "p", resources: [], graph: { share: "off" }, memory: { graph: { share: "git-refs" }, sources: ["claude-auto-memory"] } }, async (repo) => {
      const { json, text } = await update(repo);
      const config = await readConfigFile(repo);
      assert.deepEqual(config.graph, { share: "off" });
      assert.deepEqual(config.memory.graph, { share: "git-refs" });
      assert.deepEqual(config.memory.corpora, ["work", "imports", "code", "operator"]);
      assert.equal("sources" in config.memory, false);
      assert.deepEqual(json.memoryConfig.conflicts, [{ path: "graph", replacement: "memory.graph" }]);
      assert.deepEqual(moves(json.memoryConfig), ["memory.sources → memory.corpora"]);
      assert.ok(memoryLines(text).some((line) => line.includes("graph and memory.graph") && /choose one/.test(line)), text);
    })),
    t("after the migration, project doctor reports no old key", () => withProject(E1, async (repo) => {
      await update(repo);
      const report = await assets.configInspect.doctorConfig(repo);
      assert.deepEqual(report.diagnostics.filter((item) => item.code === "memory-config-legacy"), []);
    })),
  ];
}

// 192/00 task 03 — what a render includes is decided by the project's own config file (192/ADR-003).
// The fixture is 192/00's: the command "demo" with the slot "demo.notes" and the practice "notes",
// keyed on "work.notes.enabled". The update's test seam hands in a FUNCTION of the project's config,
// so the fixture is loaded with exactly the config the update read. Each case runs under its own
// AOF_GLOBAL_HOME, so the machine-wide config is the test's own file.
const DEMO_REL = ".claude/commands/aof/demo.md";
const NOTE = "Note one.";
const fixtureBundle = (config) => only(baseFixture().load(config), "demo");

async function withPracticeProject(run) {
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-192-home-"));
  const repo = await tempRepo("aof-192-project-");
  const prior = process.env.AOF_GLOBAL_HOME;
  process.env.AOF_GLOBAL_HOME = home;
  try {
    await mkdir(p(repo, ".aof"), { recursive: true });
    await run({ repo, home });
  } finally {
    if (prior === undefined) delete process.env.AOF_GLOBAL_HOME;
    else process.env.AOF_GLOBAL_HOME = prior;
    await rm(repo, { recursive: true, force: true });
    await rm(home, { recursive: true, force: true });
  }
}

const writeJson = (file, value) => writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
const setProject = (repo, notes) => writeJson(p(repo, ".aof", "aof.config.json"), { name: "p", resources: [], ...(notes === undefined ? {} : { work: { notes } }) });
const setMachine = (home, notes) => writeJson(p(home, "aof.config.json"), { work: { notes } });
// The project rendered once, from the fixture loaded with its config as it stands.
async function renderProject(repo) {
  const project = JSON.parse(await readFile(p(repo, ".aof", "aof.config.json"), "utf8"));
  await installBase(repo, fixtureBundle(project));
}
const update = (repo, extra = {}) => updateWork({ targetDir: repo, bundleOverride: fixtureBundle, ...extra });
const demoOnDisk = (repo) => readFile(p(repo, DEMO_REL), "utf8");

// The control's behavioural check (FF-19207): with the machine-wide config turning the practice on
// and the project's file silent, an update must render the demo command without the fragment.
// `updater` is the update under test, a parameter so the control can plant a merging one.
export async function machineConfigDoesNotReachRender(updater = update) {
  let holds;
  await withPracticeProject(async ({ repo, home }) => {
    await setMachine(home, { enabled: true });
    await setProject(repo);
    await renderProject(repo);
    await updater(repo);
    holds = (await demoOnDisk(repo)).includes(NOTE);
  });
  if (holds) throw new Error("A render read the machine-wide config: work.notes.enabled from the global aof.config.json reached the rendered demo command.");
}

const CLI = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "bin", "aof.mjs");

function projectConfigRenderTests() {
  return [
    {
      name: "192/00 E9 · a key set for the whole machine does not reach a render",
      run: () => machineConfigDoesNotReachRender(),
    },
    {
      name: "192/00 a key set in the project is honoured whatever the machine says",
      run: () => withPracticeProject(async ({ repo, home }) => {
        await setMachine(home, { enabled: false });
        await setProject(repo);
        await renderProject(repo);
        await setProject(repo, { enabled: true });
        await update(repo);
        assert.ok((await demoOnDisk(repo)).includes(NOTE), "the rendered demo command holds the fragment");
      }),
    },
    {
      name: "192/00 E10 · turning a key on is one update away, and turning it off restores the render",
      run: () => withPracticeProject(async ({ repo }) => {
        await setProject(repo);
        await renderProject(repo);
        const first = await demoOnDisk(repo);
        assert.ok(!first.includes(NOTE));
        await setProject(repo, { enabled: true });
        const on = await update(repo);
        assert.equal(classOf(on, DEMO_REL), "update", "the demo command is reported updated");
        assert.ok((await demoOnDisk(repo)).includes(NOTE), "and holds the fragment");
        await setProject(repo);
        const off = await update(repo);
        assert.equal(classOf(off, DEMO_REL), "update", "the demo command is reported updated again");
        assert.equal(await demoOnDisk(repo), first, "byte for byte what the first render wrote");
      }),
    },
    {
      name: "192/00 a dry run shows the change and writes nothing",
      run: () => withPracticeProject(async ({ repo }) => {
        await setProject(repo);
        await renderProject(repo);
        const before = await demoOnDisk(repo);
        await setProject(repo, { enabled: true });
        const result = await update(repo, { dryRun: true });
        assert.equal(classOf(result, DEMO_REL), "update", "the demo command is reported as an update");
        assert.equal(result.manifestWritten, false);
        assert.equal(await demoOnDisk(repo), before, "the file on disk is unchanged");
      }),
    },
    {
      name: "192/00 an update with nothing to change says so",
      run: () => withPracticeProject(async ({ repo }) => {
        await setProject(repo, { enabled: true });
        await renderProject(repo);
        const result = await update(repo);
        assert.ok(result.actions.length > 0);
        assert.deepEqual(result.actions.filter((item) => item.action !== "skip").map((item) => fwd(item.path)), [], "every file is up to date");
      }),
    },
    {
      name: "192/00 a command a person edited is not overwritten when a key changes",
      run: () => withPracticeProject(async ({ repo }) => {
        await setProject(repo);
        await renderProject(repo);
        const edited = `${await demoOnDisk(repo)}\nA person's own line.\n`;
        await writeFile(p(repo, DEMO_REL), edited);
        await setProject(repo, { enabled: true });
        const result = await update(repo);
        assert.equal(classOf(result, DEMO_REL), "drift-warning");
        assert.equal(await demoOnDisk(repo), edited, "left as the person wrote it");
      }),
    },
    {
      name: "192/00 a new project renders with every practice off",
      run: async () => {
        const home = await mkdtemp(path.join(os.tmpdir(), "aof-192-init-"));
        try {
          const repo = p(home, "project");
          await mkdir(repo);
          const manifest = readShippedManifest();
          execFileSync(process.execPath, [CLI, "work", "init", "--runtime", manifest.runtimes.join(","), "--json"], {
            cwd: repo, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home, NODE_NO_WARNINGS: "1" },
          });
          // An integration's members render only for a project that enables it (169/ADR-005), so
          // the files init leaves out are exactly theirs; every file it does render is the manifest's.
          const gated = new Set(loadBundle().resources.filter((entry) => entry.integration).map((entry) => entry.id));
          let rendered = 0;
          for (const entry of manifest.entries) {
            if (!existsSync(p(repo, entry.path))) {
              assert.ok(gated.has(entry.resource.id.replace(/^aof-/u, "")) || gated.has(entry.resource.id), `${entry.path} is left out only because its integration is off`);
              continue;
            }
            rendered += 1;
            assert.equal(hashContent(await readFile(p(repo, entry.path), "utf8")), entry.hash, `${entry.path} has the hash the shipped manifest records`);
          }
          assert.ok(rendered > 100, `init rendered the bundle (${rendered} files)`);
        } finally {
          await rm(home, { recursive: true, force: true });
        }
      },
    },
    {
      name: "192/00 a bundle loaded with no config is every practice off",
      run: () => {
        const body = baseFixture().load().resources.find((entry) => entry.id === "demo").body;
        assert.ok(!body.includes(NOTE), "it holds no fragment");
        assert.doesNotMatch(body, /<!-- slot:/u, "and no slot marker");
      },
    },
  ];
}

// 192/01 tasks 00 and 01 — a practice that is on installs its variant of a template, and a variant
// that cannot be installed is refused (192/ADR-004). The fixture is the compose suite's: the shipped
// story template and the practice "notes" (keyed on "work.notes.enabled") with a variant of its
// "EXAMPLES.md" whose text is "# Variant map"; with `memos`, a second practice with its own variant
// of the same file. INSTALLED is ".aof/templates/work/story/EXAMPLES.md". The update's test seam
// hands in a FUNCTION of the project's config, cut down to the templates.
const variantBundle = (options) => (config) => templatesOnly(variantFixture(options).load(config));
const STAMPED = (text) => `<!-- aof-generated: bundle -->\n\n${text}`;
const installedOnDisk = (repo) => readFile(p(repo, EXAMPLES_REL), "utf8");
const setWork = (repo, work) => writeJson(p(repo, ".aof", "aof.config.json"), { name: "p", resources: [], ...(work === undefined ? {} : { work }) });
// What a bundle with no variant installs at a template path.
const defaultInstalled = (rel = EXAMPLES_REL) => renderBundleTemplateOutputs(templatesOnly(loadBundle())).find((output) => output.path === rel).content;
async function renderVariantProject(repo, { runtimes = ["claude"], ...options } = {}) {
  const project = JSON.parse(await readFile(p(repo, ".aof", "aof.config.json"), "utf8"));
  await installBase(repo, variantBundle(options)(project), runtimes);
}
const updateVariant = (repo, extra = {}, options = {}) => updateWork({ targetDir: repo, bundleOverride: variantBundle(options), ...extra });
// Every file under the project, by repo-relative path, with its bytes.
async function snapshot(dir, root = dir, files = new Map()) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = p(dir, entry.name);
    if (entry.isDirectory()) await snapshot(full, root, files);
    else files.set(fwd(path.relative(root, full)), await readFile(full, "utf8"));
  }
  return files;
}
const BOTH_ON = { notes: { enabled: true }, memos: { enabled: true } };

function templateVariantUpdateTests() {
  return [
    {
      name: "192/01 E1 · the variant is installed where the default would be",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo);
        await setWork(repo, { notes: { enabled: true } });
        await updateVariant(repo);
        const installed = await installedOnDisk(repo);
        assert.equal(installed, STAMPED(VARIANT_TEXT), "INSTALLED opens with the bundle's stamp and holds the variant");
        const variantLines = new Set(installed.split("\n"));
        const shared = defaultInstalled().split("\n").slice(1).filter((line) => line.trim() !== "" && variantLines.has(line));
        assert.deepEqual(shared, [], "it holds no line of the default template");
      }),
    },
    {
      name: "192/01 E2 · with the practice off, the default is installed, unchanged",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo);
        await updateVariant(repo);
        assert.equal(await installedOnDisk(repo), defaultInstalled(), "byte for byte what a bundle with no variant installs");
      }),
    },
    {
      name: "192/01 E3 · turning the practice on and off moves between the two",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo);
        await setWork(repo, { notes: { enabled: true } });
        const on = await updateVariant(repo);
        assert.equal(classOf(on, EXAMPLES_REL), "update", "INSTALLED is reported updated");
        assert.equal(await installedOnDisk(repo), STAMPED(VARIANT_TEXT), "and holds the variant");
        await setWork(repo);
        const off = await updateVariant(repo);
        assert.equal(classOf(off, EXAMPLES_REL), "update", "INSTALLED is reported updated again");
        assert.equal(await installedOnDisk(repo), defaultInstalled(), "byte for byte the default again");
      }),
    },
    {
      name: "192/01 the other files of the template are untouched",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo);
        await setWork(repo, { notes: { enabled: true } });
        await updateVariant(repo);
        const others = (await readdir(p(repo, ".aof", "templates", "work", "story"))).filter((file) => file !== "EXAMPLES.md");
        assert.ok(others.length > 0, "the story template holds other files");
        for (const file of others) {
          const rel = `.aof/templates/work/story/${file}`;
          assert.equal(await readFile(p(repo, rel), "utf8"), defaultInstalled(rel), `${rel} is byte for byte the default`);
        }
      }),
    },
    {
      name: "192/01 a variant is rendered once, whatever the runtimes",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo, { notes: { enabled: true } });
        await renderVariantProject(repo, { runtimes: ["claude", "codex", "opencode"] });
        const result = await updateVariant(repo);
        const listed = result.manifest.files.filter((entry) => entry.path === EXAMPLES_REL);
        assert.equal(listed.length, 1, "the install manifest lists INSTALLED once");
        assert.equal(await installedOnDisk(repo), STAMPED(VARIANT_TEXT));
      }),
    },
    ...[
      ["true", true, "variant"], ["false", false, "default"], ["\"true\"", "true", "default"], ["absent", undefined, "default"],
    ].map(([label, value, installed]) => ({
      name: `192/01 only the boolean true installs the variant — ${label} installs the ${installed}`,
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo);
        await setWork(repo, value === undefined ? undefined : { notes: { enabled: value } });
        await updateVariant(repo);
        assert.equal(await installedOnDisk(repo), installed === "variant" ? STAMPED(VARIANT_TEXT) : defaultInstalled());
      }),
    })),
    {
      name: "192/01 a template a person edited is kept when the practice is turned on",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo);
        const edited = `${await installedOnDisk(repo)}\nA person's own line.\n`;
        await writeFile(p(repo, EXAMPLES_REL), edited);
        await setWork(repo, { notes: { enabled: true } });
        const result = await updateVariant(repo);
        assert.equal(classOf(result, EXAMPLES_REL), "drift-warning");
        assert.equal(await installedOnDisk(repo), edited, "left as the person wrote it");
      }),
    },
    {
      name: "192/01 E4 · two variants of one file that are both on are refused, and nothing is written",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo, { memos: true });
        await setWork(repo, BOTH_ON);
        const before = await snapshot(repo);
        await assert.rejects(updateVariant(repo, {}, { memos: true }), (error) => {
          for (const name of ["notes-examples", "memos-examples", EXAMPLES_REL]) assert.ok(error.message.includes(name), `the refusal names ${name}: ${error.message}`);
          return true;
        });
        assert.deepEqual(await snapshot(repo), before, "no file in the project has changed, the install manifest included");
      }),
    },
    {
      name: "192/01 the same two variants are fine while only one is on",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo, { memos: true });
        await setWork(repo, { notes: { enabled: true }, memos: { enabled: false } });
        await updateVariant(repo, {}, { memos: true });
        const installed = await installedOnDisk(repo);
        assert.equal(installed, STAMPED(VARIANT_TEXT), "the installed EXAMPLES.md holds the variant of notes");
        assert.ok(!installed.includes(MEMO_TEXT.trim()));
      }),
    },
    {
      name: "192/01 a dry run of a refused update is refused too",
      run: () => withPracticeProject(async ({ repo }) => {
        await setWork(repo);
        await renderVariantProject(repo, { memos: true });
        await setWork(repo, BOTH_ON);
        const message = await updateVariant(repo, {}, { memos: true }).then(() => null, (error) => error.message);
        assert.ok(message, "the update is refused");
        const before = await snapshot(repo);
        await assert.rejects(updateVariant(repo, { dryRun: true }, { memos: true }), (error) => error.message === message);
        assert.deepEqual(await snapshot(repo), before, "the dry run writes nothing");
      }),
    },
  ];
}

// 229/06 task 03 — `aof work update` rewrites the config keys that named `continue`, and replaces the commands
// (229/ADR-007 §4). THE FIXTURE is the memory move's: a temp project initialised by the engine path init uses,
// its config replaced by the scenario's. The previous aof's install is stood in for by copying each `build`
// render to its old `continue` path and recording the copy in the lock under the same hash, which is what the
// previous bundle's install left behind.
function renamedKeyTests() {
  const { workUpdateCommand } = assembleCommandsInitUpdate({ workInitServices: assets.work.init, workMemoryServices: assembleWorkMemory({}) });
  const PAST = new Date("2026-01-01T00:00:00Z");
  const t = (name, run) => ({ name: `229/06 task03 ${name}`, run });
  const configFile = (repo) => p(repo, ".aof", "aof.config.json");
  const RUNTIMES = ["claude", "codex", "opencode"];
  // Each render of the build command, and the path the previous aof installed the same command at.
  const OLD_OF = {
    ".claude/commands/aof/build.md": ".claude/commands/aof/continue.md",
    ".opencode/commands/aof/build.md": ".opencode/commands/aof/continue.md",
    ".agents/skills/aof-build/SKILL.md": ".agents/skills/aof-continue/SKILL.md",
    ".agents/skills/aof-build/procedure.md": ".agents/skills/aof-continue/procedure.md",
    ".agents/skills/aof-build/agents/openai.yaml": ".agents/skills/aof-continue/agents/openai.yaml",
  };
  const EDITED = ".claude/commands/aof/continue.md";
  // Every rendered file under the three runtimes' folders, by path and bytes.
  async function renderedSnapshot(repo) {
    const out = {};
    const walk = async (dir) => {
      if (!existsSync(dir)) return;
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else out[fwd(path.relative(repo, full))] = (await readFile(full)).toString("base64");
      }
    };
    for (const root of [".claude", ".opencode", ".agents"]) await walk(p(repo, root));
    return out;
  }

  async function withProject(config, run, { previous = false } = {}) {
    const repo = await tempRepo("aof-229-06-");
    try {
      await installBase(repo, loadBundle(), RUNTIMES);
      if (previous) {
        // Review close (229/06): the previous aof rendered `continue` and never `build`, so each build render is MOVED to
        // its old path, on disk and in the lock — the update must create every build file, not find it already there.
        const section = await readWorkSection(repo);
        let files = [...section.files];
        for (const [built, old] of Object.entries(OLD_OF)) {
          const entry = files.find((file) => fwd(file.path) === built);
          assert.ok(entry != null, `the install rendered ${built}`);
          await mkdir(path.dirname(p(repo, old)), { recursive: true });
          await writeFile(p(repo, old), await readFile(p(repo, built)));
          await rm(p(repo, built));
          files = files.map((file) => (file === entry ? { ...entry, path: old } : file));
        }
        await writeLock(workLockPath(repo), { work: { ...section, files } });
      }
      if (config !== undefined) {
        await mkdir(p(repo, ".aof"), { recursive: true });
        await writeFile(configFile(repo), `${JSON.stringify(config, null, 2)}\n`);
        await utimes(configFile(repo), PAST, PAST);
      }
      await run(repo);
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  }
  async function update(repo, { dryRun = false } = {}) {
    const result = await workUpdateCommand.run({ targetDir: repo, ...(dryRun ? { dryRun } : {}) });
    return { result, json: workUpdateCommand.cli.json(result), text: workUpdateCommand.cli.render(result) };
  }
  const readConfigFile = async (repo) => JSON.parse(await readFile(configFile(repo), "utf8"));
  const fileState = async (repo) => ({ bytes: await readFile(configFile(repo), "utf8"), mtime: (await stat(configFile(repo))).mtimeMs });
  const configLines = (text) => text.split("\n").filter((line) => line.startsWith("config:"));
  const base = (work) => ({ name: "p", resources: [], work: { dir: "./wiki/work", ...work } });

  return [
    t("E13 · a renamed key is rewritten in place and named", () => withProject(base({ agents: { session: { effort: { refine: "high", continue: "high", verify: "high" } } } }), async (repo) => {
      const { json, text } = await update(repo);
      const config = await readConfigFile(repo);
      assert.deepEqual(config.work.agents.session.effort, { refine: "high", build: "high", verify: "high" });
      assert.deepEqual(Object.keys(config.work.agents.session.effort), ["refine", "build", "verify"], "the key keeps its place in the file");
      assert.ok(!Object.hasOwn(config.work.agents.session.effort, "continue"));
      assert.deepEqual(json.renamedKeys.moves, [{ from: "work.agents.session.effort.continue", to: "work.agents.session.effort.build", file: ".aof/aof.config.json" }]);
      assert.equal(json.renamedKeys.written, true);
      assert.deepEqual(configLines(text), ["config: rewrote work.agents.session.effort.continue → work.agents.session.effort.build (.aof/aof.config.json)"]);
    })),
    t("E14 · when both spellings are present, the new one wins and the old value is named", () => withProject(base({ agents: { session: { effort: { continue: "low", build: "high" } } } }), async (repo) => {
      const { json, text } = await update(repo);
      assert.deepEqual((await readConfigFile(repo)).work.agents.session.effort, { build: "high" });
      assert.deepEqual(json.renamedKeys.moves, []);
      assert.deepEqual(json.renamedKeys.discarded, [{ from: "work.agents.session.effort.continue", to: "work.agents.session.effort.build", value: "low", kept: "high", file: ".aof/aof.config.json" }]);
      assert.match(configLines(text)[0], /removed work\.agents\.session\.effort\.continue \("low"\) — work\.agents\.session\.effort\.build is already set and wins/u);
    })),
    t("E15 · the generated continue files are removed, build is installed, and an edited copy is kept and named", () => withProject(base({}), async (repo) => {
      await writeFile(p(repo, EDITED), `${await readFile(p(repo, EDITED), "utf8")}\nA line the operator added by hand.\n`);
      const { result, text } = await update(repo);
      for (const old of Object.values(OLD_OF)) {
        if (old === EDITED) continue;
        assert.ok(!existsSync(p(repo, old)), `${old} is removed`);
        assert.equal(classOf(result, old), "delete", `${old} is removed by the plan's stale-file rule`);
      }
      assert.ok(existsSync(p(repo, EDITED)), "the hand-edited copy stays");
      assert.match(await readFile(p(repo, EDITED), "utf8"), /A line the operator added by hand\./u);
      assert.equal(classOf(result, EDITED), "drift-warning");
      assert.ok(text.includes(`drift-warning: ${EDITED} was modified; kept, not removed`), "the update names the file it kept");
      for (const built of Object.keys(OLD_OF)) {
        assert.equal(classOf(result, built), "create", `${built} is created by the update — it was not there before`);
        assert.ok(existsSync(p(repo, built)), `${built} is installed`);
      }
      assert.deepEqual((await readWorkSection(repo)).files.filter((file) => /aof-continue|aof\/continue/u.test(file.path)).map((file) => fwd(file.path)), [EDITED], "the lock keeps only the edited copy");
    }, { previous: true })),
    t("E16 · a dry run shows the rewrite and the file changes and writes nothing", () => withProject(base({ agents: { session: { effort: { continue: "high" } } } }), async (repo) => {
      const before = await fileState(repo);
      const rendered = await renderedSnapshot(repo);
      const { json, text } = await update(repo, { dryRun: true });
      assert.deepEqual(configLines(text), ["config: would rewrite work.agents.session.effort.continue → work.agents.session.effort.build (.aof/aof.config.json)"]);
      assert.equal(json.renamedKeys.written, false);
      for (const old of Object.values(OLD_OF)) assert.ok(json.actions.some((action) => action.action === "delete" && action.path === old), `the dry run lists the removal of ${old}`);
      for (const built of Object.keys(OLD_OF)) assert.ok(json.actions.some((action) => action.action === "create" && fwd(action.path) === built), `the dry run lists the install of ${built}`);
      assert.deepEqual(await fileState(repo), before, "the config is unchanged");
      assert.deepEqual(await renderedSnapshot(repo), rendered, "every rendered file, on every runtime, is byte-identical");
      for (const old of Object.values(OLD_OF)) assert.ok(existsSync(p(repo, old)), `${old} is still there`);
    }, { previous: true })),
    ...[
      ["work.agents.session.models.continue", "work.agents.session.models.build", { agents: { session: { models: { continue: "opus" } } } }, (work) => work.agents.session.models],
      ["work.loop.agents.continue.mode", "work.loop.agents.build.mode", { loop: { agents: { refine: { mode: "solo" }, continue: { mode: "orchestrated" } } } }, (work) => work.loop.agents],
      ["work.loop.runtimes.continue", "work.loop.runtimes.build", { loop: { runtimes: { continue: "codex" } } }, (work) => work.loop.runtimes],
      ["work.agents.runtimes.codex.session.effort.continue", "work.agents.runtimes.codex.session.effort.build", { agents: { runtimes: { codex: { session: { effort: { continue: "high" } } } } } }, (work) => work.agents.runtimes.codex.session.effort],
    ].map(([from, to, work, at]) => t(`outline · every renamed key is rewritten — ${from}`, () => withProject(base(work), async (repo) => {
      const { json } = await update(repo);
      const after = (await readConfigFile(repo)).work;
      const valueAt = (root, dotted) => dotted.split(".").slice(1).reduce((node, key) => node?.[key], { work: root });
      assert.equal(JSON.stringify(valueAt(after, to)), JSON.stringify(valueAt(work, from)), `${to} holds the value ${from} held`);
      assert.equal(valueAt(after, from), undefined, `${from} is gone`);
      assert.ok(!JSON.stringify(at(after)).includes("continue"), "no continue key is left beneath it");
      assert.deepEqual(json.renamedKeys.moves.map((move) => move.from), [from]);
    }))),
    t("a repository with no renamed key is left as it was", () => withProject(base({ agents: { session: { effort: { refine: "high", build: "high" } } } }), async (repo) => {
      const before = await fileState(repo);
      const { json, text } = await update(repo);
      assert.deepEqual(await fileState(repo), before, "the config is byte-identical, and so is its modification time");
      assert.equal(json.renamedKeys, undefined);
      assert.deepEqual(configLines(text), [], "the update names no key rewrite");
    })),
    t("the per-person local file holds the same key and is rewritten with the project's", () => withProject(base({}), async (repo) => {
      await writeFile(p(repo, ".aof", "aof.config.local.json"), `${JSON.stringify({ work: { agents: { session: { effort: { continue: "max" } } } } }, null, 2)}\n`);
      const { json } = await update(repo);
      assert.deepEqual(JSON.parse(await readFile(p(repo, ".aof", "aof.config.local.json"), "utf8")), { work: { agents: { session: { effort: { build: "max" } } } } });
      assert.deepEqual(json.renamedKeys.moves, [{ from: "work.agents.session.effort.continue", to: "work.agents.session.effort.build", file: ".aof/aof.config.local.json" }]);
    })),
  ];
}

// 229/07 — `aof:autonomous` is gone, and `aof work update` carries a repository across (229/ADR-007 §2-§4). THE FIXTURE is the
// rename's own: an install of the CURRENT bundle with the previous aof's leftovers added by hand — the command renders for each
// runtime (recorded in the lock under the bytes they hold) and the cascade's two control records at their old names, moved from
// their new ones — so the update has something to remove, and something an operator edited to keep.
function autonomousGoneTests() {
  const { workUpdateCommand } = assembleCommandsInitUpdate({ workInitServices: assets.work.init, workMemoryServices: assembleWorkMemory({}) });
  const t = (name, run) => ({ name: `229/07 ${name}`, run });
  const RUNTIMES = ["claude", "codex", "opencode"];
  const AUTONOMOUS_FILES = [".claude/commands/aof/autonomous.md", ".opencode/commands/aof/autonomous.md", ".agents/skills/aof-autonomous/SKILL.md", ".agents/skills/aof-autonomous/agents/openai.yaml"];
  const OLD_CONTROLS = { ".aof/controls/plan-cascade.md": ".aof/controls/autonomous-cascade.md", ".aof/controls/plan-cascade-watcher.md": ".aof/controls/autonomous-cascade-watcher.md" };
  const configFile = (repo) => p(repo, ".aof", "aof.config.json");
  const base = (work) => ({ name: "p", resources: [], work: { dir: "./wiki/work", ...work } });

  async function withProject(config, run, { previous = false } = {}) {
    const repo = await tempRepo("aof-229-07-");
    try {
      await installBase(repo, loadBundle(), RUNTIMES);
      if (previous) {
        const section = await readWorkSection(repo);
        let files = [...section.files];
        const template = files.find((file) => fwd(file.path) === ".claude/commands/aof/build.md");
        assert.ok(template != null, "the install rendered a command to copy the lock entry from");
        for (const old of AUTONOMOUS_FILES) {
          const bytes = `<!-- aof-generated: true -->\nthe previous aof's ${path.basename(old)}\n`;
          await mkdir(path.dirname(p(repo, old)), { recursive: true });
          await writeFile(p(repo, old), bytes);
          files.push({ ...template, path: old, hash: hashContent(bytes) });
        }
        for (const [current, old] of Object.entries(OLD_CONTROLS)) {
          const entry = files.find((file) => fwd(file.path) === current);
          assert.ok(entry != null, `the install rendered ${current}`);
          await writeFile(p(repo, old), await readFile(p(repo, current)));
          await rm(p(repo, current));
          files = files.map((file) => (file === entry ? { ...entry, path: old } : file));
        }
        await writeLock(workLockPath(repo), { work: { ...section, files } });
      }
      await mkdir(p(repo, ".aof"), { recursive: true });
      await writeFile(configFile(repo), `${JSON.stringify(config ?? base({}), null, 2)}\n`);
      await run(repo);
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  }
  async function update(repo, { dryRun = false } = {}) {
    const result = await workUpdateCommand.run({ targetDir: repo, ...(dryRun ? { dryRun } : {}) });
    return { result, json: workUpdateCommand.cli.json(result), text: workUpdateCommand.cli.render(result) };
  }
  const readConfigFile = async (repo) => JSON.parse(await readFile(configFile(repo), "utf8"));

  return [
    t("task00 E2 · an update removes the generated autonomous command from every runtime, and keeps and names an edited copy", () => withProject(undefined, async (repo) => {
      const edited = ".opencode/commands/aof/autonomous.md";
      await writeFile(p(repo, edited), `${await readFile(p(repo, edited), "utf8")}A line the operator added by hand.\n`);
      const { result, text } = await update(repo);
      for (const gone of [".claude/commands/aof/autonomous.md", ".agents/skills/aof-autonomous/SKILL.md", ".agents/skills/aof-autonomous/agents/openai.yaml"]) {
        assert.ok(!existsSync(p(repo, gone)), `${gone} is removed`);
        assert.equal(classOf(result, gone), "delete", `${gone} goes by the plan's stale-file rule`);
      }
      assert.ok(!existsSync(p(repo, ".agents/skills/aof-autonomous")), "the skill's folder is gone with its files");
      assert.ok(existsSync(p(repo, edited)), "the hand-edited copy stays");
      assert.equal(classOf(result, edited), "drift-warning");
      assert.ok(text.includes(`drift-warning: ${edited} was modified; kept, not removed`), "and the update names it");
    }, { previous: true })),
    t("task02 E9 · the update rewrites work.autonomous.maxAttempts to work.loop.maxAttempts and drops the empty block", () => withProject(base({ autonomous: { maxAttempts: 4 } }), async (repo) => {
      const { json, text } = await update(repo);
      const config = await readConfigFile(repo);
      assert.equal(config.work.loop.maxAttempts, 4);
      assert.ok(!Object.hasOwn(config.work, "autonomous"), "work.autonomous is gone because it is empty");
      assert.deepEqual(Object.keys(config.work), ["dir", "loop"], "the loop block takes the old block's place in the file");
      assert.deepEqual(json.renamedKeys.moves, [{ from: "work.autonomous.maxAttempts", to: "work.loop.maxAttempts", file: ".aof/aof.config.json" }]);
      assert.ok(text.includes("config: rewrote work.autonomous.maxAttempts → work.loop.maxAttempts (.aof/aof.config.json)"), "and it names the rewrite");
    })),
    t("task02 E9 · beside an existing loop block the key joins it, and a work.autonomous that held another key keeps that key", () => withProject(base({ loop: { reviewRounds: 2 }, autonomous: { maxAttempts: 4, note: "kept" } }), async (repo) => {
      await update(repo);
      const config = await readConfigFile(repo);
      assert.deepEqual(config.work.loop, { reviewRounds: 2, maxAttempts: 4 });
      assert.deepEqual(config.work.autonomous, { note: "kept" }, "only the key the table names moves");
    })),
    t("task02 an update that finds both keys keeps the new one and names the discarded value", () => withProject(base({ autonomous: { maxAttempts: 4 }, loop: { maxAttempts: 6 } }), async (repo) => {
      const { json, text } = await update(repo);
      const config = await readConfigFile(repo);
      assert.equal(config.work.loop.maxAttempts, 6);
      assert.ok(!Object.hasOwn(config.work, "autonomous"));
      assert.deepEqual(json.renamedKeys.discarded, [{ from: "work.autonomous.maxAttempts", to: "work.loop.maxAttempts", value: 4, kept: 6, file: ".aof/aof.config.json" }]);
      assert.match(text, /config: removed work\.autonomous\.maxAttempts \(4\) — work\.loop\.maxAttempts is already set and wins/u);
    })),
    // Review close (229/07): the scenario as written — two unedited generated records, both moved.
    t("task02 the update moves the cascade's control records: both old records gone, both new ones installed", () => withProject(undefined, async (repo) => {
      const { result } = await update(repo);
      for (const now of [".aof/controls/plan-cascade.md", ".aof/controls/plan-cascade-watcher.md"]) assert.ok(existsSync(p(repo, now)), `${now} is installed`);
      for (const old of [".aof/controls/autonomous-cascade.md", ".aof/controls/autonomous-cascade-watcher.md"]) {
        assert.ok(!existsSync(p(repo, old)), `${old} no longer exists`);
        assert.equal(classOf(result, old), "delete", `${old} is removed by the plan's stale-file rule`);
      }
    }, { previous: true })),
    // Q3 (229/07): a hand-edited old record stays, and the update names it.
    t("task02 the update moves the cascade's control records and leaves an edited one, named", () => withProject(undefined, async (repo) => {
      const edited = ".aof/controls/autonomous-cascade-watcher.md";
      await writeFile(p(repo, edited), `${await readFile(p(repo, edited), "utf8")}\nAn operator's note.\n`);
      const { result, text } = await update(repo);
      assert.ok(existsSync(p(repo, ".aof/controls/plan-cascade.md")) && existsSync(p(repo, ".aof/controls/plan-cascade-watcher.md")), "the renamed records are installed");
      assert.ok(!existsSync(p(repo, ".aof/controls/autonomous-cascade.md")), "the unedited old record is removed");
      assert.equal(classOf(result, ".aof/controls/autonomous-cascade.md"), "delete");
      assert.ok(existsSync(p(repo, edited)), "an edited old record stays");
      assert.ok(text.includes(`drift-warning: ${edited} was modified; kept, not removed`), "and is named");
    }, { previous: true })),
    t("task02 a dry run lists the key rewrite and the removals and writes nothing", () => withProject(base({ autonomous: { maxAttempts: 4 } }), async (repo) => {
      const before = await readFile(configFile(repo), "utf8");
      const { json, text } = await update(repo, { dryRun: true });
      assert.ok(text.includes("config: would rewrite work.autonomous.maxAttempts → work.loop.maxAttempts"));
      for (const old of AUTONOMOUS_FILES) assert.ok(json.actions.some((action) => action.action === "delete" && action.path === old), `the dry run lists the removal of ${old}`);
      assert.equal(await readFile(configFile(repo), "utf8"), before, "the config is unchanged");
      for (const old of AUTONOMOUS_FILES) assert.ok(existsSync(p(repo, old)), `${old} is still there`);
    }, { previous: true })),
  ];
}
