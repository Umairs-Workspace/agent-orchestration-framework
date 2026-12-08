import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { defaultApplication as _aofApplication } from "aof/default-application";
// `aof mesh rekey` previews by default, applies on request, records the move and refuses when it
// cannot be safe (224/03, tasks 00 and 01; ADR-002, ADR-005, ADR-007).
//
// Every case runs the REAL CLI in a child process against an isolated AOF_GLOBAL_HOME, seeded with
// "a1" through the stores' and record homes' own writers: rows and a collision in the projection
// store, an owed event in the journal, a descriptor and an ask under the mesh root, and a project
// that pins "a1". "Unchanged" compares each SQLite table's rows and every other file's bytes.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assembleAssignmentRecord, insertAssignment } from "@aof/mesh/assignment-record";
import { workspaceDescriptorPath } from "@aof/mesh/global-node-registry";
import { resolveWorkspaceId } from "@aof/mesh/workspace-identity";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const globalMeshPaths = _aofApplication.paths.globalMeshPaths;
const { openGlobalWorkProjectionStore, upsertWorkItems } = _aofApplication.mesh.store;
const { openEffectsJournal, appendEvent, effectsJournalPath } = _aofApplication.effects.journal;
const askRequests = _aofApplication.loop.askRequest;
const { meshLauncherLockPaths } = _aofApplication.mesh.launcherLock;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const AUGUST = "2026-08-01T10:00:00.000Z";
const SEPTEMBER = "2026-09-01T10:00:00.000Z";
const exists = (file) => stat(file).then(() => true, () => false);

async function withNode(fn, { seed = true } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-rekey-verb-"));
  const env = { AOF_GLOBAL_HOME: path.join(root, "home") };
  const paths = globalMeshPaths({ env });
  try {
    const projectRoot = seed ? await seedA1(root, env, paths) : null;
    return await fn({
      root,
      env,
      paths,
      projectRoot,
      rekey: (...args) => {
        const result = spawnCliSync(process.execPath, [cliPath, "mesh", "rekey", ...args], { cwd: root, encoding: "utf8", env: { ...process.env, ...env, NODE_NO_WARNINGS: "1" } });
        return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
      },
      json(...args) {
        const result = this.rekey(...args, "--json");
        return JSON.parse(result.stdout);
      },
    });
  } finally {
    await chmod(paths.workspacesRoot, 0o755).catch(() => {});
    await rm(root, { recursive: true, force: true });
  }
}

// "a1" in every store: two items (one also held, newer, under "c9"), a settled assignment, an owed
// journal event whose id names "a1", a descriptor, an ask, and a project that pins "a1".
async function seedA1(root, env, paths) {
  const store = await openGlobalWorkProjectionStore({ env });
  try {
    const item = (ref, title) => ({ ref, type: "story", slug: `s-${ref}`, status: "not-started", title, sourcePath: `wiki/work/${ref}/STORY.md` });
    upsertWorkItems(store, "a1", [item("42", "from"), item("43", "from")], { nodeId: "node-a", authority: "reported", syncedAt: AUGUST });
    upsertWorkItems(store, "c9", [item("43", "to")], { nodeId: "node-a", authority: "reported", syncedAt: SEPTEMBER });
    insertAssignment(store, assembleAssignmentRecord({ assignmentId: "as-1", itemRef: "42", workspaceId: "a1", targetNodeId: "node-a", issuer: "control", state: "done", now: AUGUST }));
  } finally {
    store.close();
  }
  const journal = await openEffectsJournal({ env });
  try {
    appendEvent(journal, { eventId: "workspace-changed:a1:d1", name: "workspace.changed", payload: { workspaceId: "a1", digest: "d1" }, collapseKey: "ws:a1", now: AUGUST }, [{ key: "workspace-sync", locus: "control" }]);
  } finally {
    journal.close();
  }
  const projectRoot = path.join(root, "repo");
  await mkdir(path.join(projectRoot, "wiki", "work"), { recursive: true });
  await mkdir(path.join(projectRoot, ".aof"), { recursive: true });
  await writeFile(path.join(projectRoot, ".aof", "aof.config.json"), `${JSON.stringify({ name: "repo", work: { dir: "./wiki/work" }, mesh: { enabled: true, workspaceId: "a1" } }, null, 2)}\n`);
  await mkdir(paths.workspacesRoot, { recursive: true });
  await writeFile(workspaceDescriptorPath(paths.workspacesRoot, "a1"), `${JSON.stringify({ workspaceId: "a1", projectRoot, workDir: path.join(projectRoot, "wiki", "work"), name: "repo", publishedAt: AUGUST }, null, 2)}\n`);
  await askRequests.openAsk(askRequests.loopAsksDir(env), { runId: "r-1", ref: "42", workspaceId: "a1", question: "Which branch?", now: () => new Date(AUGUST) });
  return projectRoot;
}

async function resolves(projectRoot, env) {
  return resolveWorkspaceId(await loadWorkspace(projectRoot, undefined, { env }));
}

// Every SQLite table's rows and every other file's bytes, under the home and the project.
async function nodeState({ root, env }) {
  const out = {};
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (!/\.sqlite(-wal|-shm)?$/.test(entry.name)) out[path.relative(root, full)] = await readFile(full, "utf8");
    }
  }
  await walk(root);
  for (const open of [() => openGlobalWorkProjectionStore({ env }), () => openEffectsJournal({ env })]) {
    const handle = await open();
    try {
      for (const { name } of handle.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all()) {
        out[`table:${name}`] = handle.db.prepare(`SELECT * FROM ${name} ORDER BY rowid`).all().map((row) => ({ ...row }));
      }
    } finally {
      handle.close();
    }
  }
  return out;
}

async function lockIsFree(env) {
  return stat(meshLauncherLockPaths({ env }).lockDir).then(() => false, () => true);
}

// A live process that holds the launcher lock, as a running desktop app's daemon does.
async function holdLock(env) {
  const holder = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore" });
  const { lockDir, ownerPath } = meshLauncherLockPaths({ env });
  await mkdir(lockDir, { recursive: true });
  await writeFile(ownerPath, `${JSON.stringify({ pid: holder.pid, token: "held-by-test", createdAt: AUGUST }, null, 2)}\n`);
  return holder;
}

export const meshRekeyVerbTests = [
  // ── task 00: preview by default, apply on request, and record the move ─────────────────────
  {
    name: "mesh-rekey-verb (224/03): E1 · The preview lists everything and changes nothing",
    async run() {
      await withNode(async (node) => {
        const before = await nodeState(node);
        const result = node.rekey("--from", "a1", "--to", "c9");
        assert.equal(result.status, 0, result.stderr);
        for (const store of ["projection", "journal", "files"]) assert.match(result.stdout, new RegExp(`^${store} — `, "m"), `a section for the ${store} store`);
        assert.match(result.stdout, /move\s+work_items 42/);
        assert.match(result.stdout, /collision\s+work_items 43/);
        assert.match(result.stdout, /History left naming a1[\s\S]*events\.event_id workspace-changed:a1:d1/);
        assert.deepEqual(await nodeState(node), before);
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): E2 · Nothing to move is said plainly",
    async run() {
      await withNode(async ({ rekey }) => {
        const result = rekey("--from", "q7", "--to", "c9");
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.trim(), "Nothing names q7 on this node.");
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): A preview on a node with no stores creates none",
    async run() {
      await withNode(async ({ env, paths, rekey }) => {
        const result = rekey("--from", "q7", "--to", "c9");
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.trim(), "Nothing names q7 on this node.");
        assert.equal(await exists(paths.databasePath), false, "the preview created no projection store");
        assert.equal(await exists(effectsJournalPath({ env })), false, "the preview created no journal");
      }, { seed: false });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): E3 · A canonical id new to the node is pointed out, not refused",
    async run() {
      await withNode(async ({ rekey }) => {
        const result = rekey("--from", "a1", "--to", "n5");
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /n5 is new to this node/);
        assert.match(result.stdout, /move\s+work_items 42/);
        const known = rekey("--from", "a1", "--to", "c9");
        assert.doesNotMatch(known.stdout, /is new to this node/, "c9 holds a row, so it is known");
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): E4 · An apply leaves nothing to move and records what it did",
    async run() {
      await withNode(async ({ paths, rekey }) => {
        const applied = rekey("--from", "a1", "--to", "c9", "--apply");
        assert.equal(applied.status, 0, applied.stderr);
        const record = JSON.parse(await readFile(path.join(paths.meshRoot, "rekeys", "a1--c9.json"), "utf8"));
        const moves = record.plan.flatMap((section) => section.entries).filter((entry) => entry.kind === "move").map((entry) => `${entry.place} ${entry.key}`);
        for (const expected of ["work_items 42", "global_assignments as-1", "events.payload workspace-changed:a1:d1", "workspaces/ a1", "ask-requests r-1"]) assert.ok(moves.includes(expected), `the record lists the move ${expected}`);
        const losers = record.outcomes.flatMap((outcome) => outcome.losers);
        assert.deepEqual(losers.map((loser) => [loser.place, loser.row.ref, loser.row.title]), [["work_items", "43", "from"]]);
        const again = rekey("--from", "a1", "--to", "c9");
        assert.equal(again.status, 0, again.stderr);
        assert.match(again.stdout, /^Nothing names a1 on this node outside the history the rekey leaves\./);
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): E5 · A failed apply can be finished by running it again",
    async run() {
      await withNode(async ({ env, paths, projectRoot, rekey, json }) => {
        await chmod(paths.workspacesRoot, 0o555);
        const failed = rekey("--from", "a1", "--to", "c9", "--apply");
        assert.notEqual(failed.status, 0);
        assert.match(failed.stderr, /The files store failed part way/);
        assert.equal(await resolves(projectRoot, env), "a1");
        await chmod(paths.workspacesRoot, 0o755);
        const finished = rekey("--from", "a1", "--to", "c9", "--apply");
        assert.equal(finished.status, 0, finished.stderr);
        assert.equal(await resolves(projectRoot, env), "c9");
        const after = json.call({ rekey }, "--from", "a1", "--to", "c9");
        assert.equal(after.nothing, true);
        const left = after.stores.flatMap((section) => section.entries);
        assert.ok(left.every((entry) => entry.kind === "history"), "only the history the preview listed still names a1");
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): E6 · The output says what to do next",
    async run() {
      await withNode(async ({ rekey }) => {
        const result = rekey("--from", "a1", "--to", "c9", "--apply");
        assert.equal(result.status, 0, result.stderr);
        const lines = result.stdout.trim().split("\n");
        assert.match(lines.at(-2), /^Restart this node: quit the desktop app, then run `aof mesh desktop run`\.$/);
        assert.match(lines.at(-1), /^Rekey every worker before the control node/);
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): The JSON outcome carries the same plan",
    async run() {
      await withNode(async ({ rekey }) => {
        const result = rekey("--from", "a1", "--to", "c9", "--json");
        assert.equal(result.status, 0, result.stderr);
        const outcome = JSON.parse(result.stdout);
        assert.equal(outcome.ok, true);
        assert.equal(outcome.applied, false);
        assert.deepEqual(outcome.stores.map((section) => section.store), ["projection", "journal", "files"]);
      });
    },
  },

  // ── task 01: the apply refuses when it cannot be safe ───────────────────────────────────────
  {
    name: "mesh-rekey-verb (224/03): E7 · A running daemon refuses the apply but not the preview",
    async run() {
      await withNode(async (node) => {
        const holder = await holdLock(node.env);
        try {
          const before = await nodeState(node);
          const refused = node.json("--from", "a1", "--to", "c9", "--apply");
          assert.equal(refused.code, "rekey-daemon-running");
          assert.equal(refused.pid, holder.pid);
          assert.match(refused.error, new RegExp(`pid ${holder.pid}`));
          assert.deepEqual(await nodeState(node), before);
          const preview = node.rekey("--from", "a1", "--to", "c9");
          assert.equal(preview.status, 0, preview.stderr);
          assert.match(preview.stdout, /preview, nothing written/);
        } finally {
          holder.kill();
        }
      });
    },
  },
  {
    name: "mesh-rekey-verb (224/03): E8 · A blocker refuses the whole apply",
    async run() {
      await withNode(async (node) => {
        const store = await openGlobalWorkProjectionStore({ env: node.env });
        try {
          insertAssignment(store, assembleAssignmentRecord({ assignmentId: "as-9", itemRef: "42", workspaceId: "a1", targetNodeId: "node-a", issuer: "control", state: "running", now: AUGUST }));
        } finally {
          store.close();
        }
        const before = await nodeState(node);
        const refused = node.rekey("--from", "a1", "--to", "c9", "--apply");
        assert.notEqual(refused.status, 0);
        assert.match(refused.stderr, /as-9 for 42 is running under a1/);
        assert.deepEqual(await nodeState(node), before);
        assert.equal(await lockIsFree(node.env), true);
      });
    },
  },
  ...[
    { from: "c9", to: "c9", code: "rekey-same-id" },
    { from: "../a1", to: "c9", code: "rekey-id-invalid" },
    { from: "a1", to: "", code: "invalid-input" },
  ].map(({ from, to, code }) => ({
    name: `mesh-rekey-verb (224/03): E9 · A malformed pair of ids is refused before anything is read — ${JSON.stringify(from)} → ${JSON.stringify(to)}`,
    async run() {
      await withNode(async ({ root, json, rekey }) => {
        assert.equal(json.call({ rekey }, "--from", from, "--to", to).code, code);
        assert.equal(await stat(path.join(root, "home")).then(() => true, () => false), false, "nothing was read or created");
      }, { seed: false });
    },
  })),
  {
    name: "mesh-rekey-verb (224/03): The lock is released after a successful apply",
    async run() {
      await withNode(async ({ env, rekey }) => {
        const result = rekey("--from", "a1", "--to", "c9", "--apply");
        assert.equal(result.status, 0, result.stderr);
        assert.equal(await lockIsFree(env), true);
      });
    },
  },
];
