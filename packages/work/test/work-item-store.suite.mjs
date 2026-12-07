import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { boardAccess, resolveWorkItemStore, bindWorkItemStore } from "../src/store/work-item-store.mjs";
import { createWorkReader } from "../src/read.mjs";
import { seedProject, selectBoard } from "../../../test/golden/fixtures/work-stream/file-adapter.mjs";
import { defaultApplication as application } from "aof/default-application";
import { createWorkEffects } from "../src/effects.mjs";
import { setItemStatus, typeHasRecordDoc } from "../src/records.mjs";
import { loadBoardDefinition } from "../src/store/board-definition.mjs";

function reader() {
  return createWorkReader({
    readCachedItemRows: async () => null,
    reportDegrade() {},
    isUnderMeshWorktreesRoot: () => false,
    isUnderMeshSessionWorktreesRoot: () => false,
    isUnderMeshDispatchWorktreesRoot: () => false,
  });
}

async function orchard(run, variation = {}) {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-store-"));
  try {
    seedProject(projectRoot, { variation });
    await run({ projectRoot, workDir: path.join(projectRoot, "wiki/work"), config: {} });
  } finally {
    // An armed board observation may still be finishing its first poll in the project.
    await rm(projectRoot, { recursive: true, force: true, maxRetries: 5 });
  }
}

async function commandContext(workspace) {
  const env = { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") };
  return {
    workspace: await application.loadWorkspace(workspace.projectRoot, undefined, { env }),
    globalWorkStoreOptions: { env }, effectsJournalOptions: { env },
  };
}

export const workItemStoreTests = [
  ...[
    ["work:promote", "promote", { slug: "queued" }],
    ["work:archive", "archive", { ref: "19" }],
    ["migrate:folder", "migrate", { folder: "source" }],
    ["work:prototype", "prototype", { slug: "fruit-crate" }],
    ["work:promote-finding", "promote-finding", { ref: "10", finding: { title: "Gap", remedy: "Fix it" } }],
    ["work:promote-gap", "promote-gap", { gap: { title: "Gap", dischargeCondition: "Fix it" } }],
    ["work:upgrade", "upgrade", { dryRun: true }],
  ].map(([command, operation, input]) => ({
    name: `208/03 ${command} reaches the selected operation without a tracking directory`,
    async run() {
      const answer = { provider: operation }, requests = [];
      const workspace = { workDir: "/missing-tracking-tree", config: {}, workItemStore: {
        async mutate(request) { requests.push(request); return answer; },
      } };
      const result = await application.invoke(command, input, { workspace });
      assert.strictEqual(result, answer);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].operation, operation);
      if (operation === "upgrade") assert.equal(requests[0].input.apply, false);
      else assert.deepEqual(requests[0].input, input);
    },
  })),
  {
    name: "208/02 replay resolves the event workspace and never mutates the draining workspace instead",
    async run() {
      const writes = [];
      const workspace = name => ({ projectRoot: `/${name}`, workDir: `/${name}/work`, workItemStore: {
        mutate: async request => { writes.push([name, request]); return { ref: request.ref, status: request.toStatus }; },
      } });
      const one = workspace("one"), two = workspace("two");
      let loads = 0;
      const effects = createWorkEffects(async () => ({ setItemStatus, typeHasRecordDoc,
        loadWorkspace: async root => { loads++; assert.ok([two.projectRoot, "/two/work/durable-home"].includes(root)); return two; },
      }));
      const apply = effects.events["run.started"][0].apply;
      const event = { payload: { ref: "42/00", itemDir: "/two/work/durable-home", itemType: "story", workspaceRoot: "/two" } };
      await apply(event, { workspace: one });
      await apply(event, { workspace: two });
      assert.equal(loads, 1, "replay loads its own workspace; the matching live context is reused");
      const unpublished = { payload: { ...event.payload, workspaceRoot: null } };
      await apply(unpublished, { workspace: one, trackingWorkspace: two });
      assert.equal(loads, 1, "runtime tracking context preserves the selected instance");
      await apply(unpublished, { workspace: one });
      assert.equal(loads, 2, "root-null replay resolves the item's owner, never the draining workspace");
      assert.deepEqual(writes.map(([name]) => name), ["two", "two", "two", "two"]);
      assert.ok(writes.every(([, request]) => request.documentHome === "durable-home"));
    },
  },
  ...[
    { ref: "11", from: "not-started", to: "in-progress" },
    { ref: "16", from: "paused", to: "active" },
  ].map(({ ref, from, to }) => ({
    name: `208/02 lifecycle ${ref} moves ${from} to ${to} through the assembled command and preserves record bytes`,
    run: () => orchard(async workspace => {
      const ctx = await commandContext(workspace);
      const snapshot = await resolveWorkItemStore(ctx.workspace).snapshot();
      const identity = snapshot.items.find(item => item.ref === ref);
      const record = await snapshot.read(ref);
      const file = path.join(workspace.workDir, identity.documentHome, record.recordDocument);
      const before = await readFile(file, "utf8");
      const result = await application.invoke("work:status", { ref, status: to, now: "2026-11-24T12:00:00Z" }, ctx);
      assert.equal(result.status, to);
      const found = await application.invoke("work:find", { query: ref }, ctx);
      assert.equal(found.rows[0].status, to);
      assert.equal(await readFile(file, "utf8"), before.replace(`status: ${from}`, `status: ${to}`).replace(/^updated:.*$/m, "updated: 2026-11-24"));
    }),
  })),
  ...[
    { ref: "11", status: "done", code: "status-edge-not-applicable" },
    { ref: "16", status: "blocked", code: "status-edge-not-applicable" },
    { ref: "11", status: "banana", code: "invalid-status" },
    { ref: "11", status: "not-started", ifApplicable: true },
  ].map(({ code, ...input }) => ({
    name: `208/02 refused or skipped ${input.ref} to ${input.status} preserves the record`,
    run: () => orchard(async workspace => {
      const ctx = await commandContext(workspace);
      const snapshot = await resolveWorkItemStore(ctx.workspace).snapshot();
      const identity = snapshot.items.find(item => item.ref === input.ref);
      const record = await snapshot.read(input.ref);
      const file = path.join(workspace.workDir, identity.documentHome, record.recordDocument);
      const before = await readFile(file, "utf8");
      if (code) await assert.rejects(application.invoke("work:status", input, ctx), { code });
      else assert.equal((await application.invoke("work:status", input, ctx)).moved, false);
      assert.equal(await readFile(file, "utf8"), before);
    }),
  })),
  {
    name: "208/02 E3 the selected file store checks a stale expected state at the write door",
    run: () => orchard(async workspace => {
      const store = resolveWorkItemStore(workspace);
      const snapshot = await store.snapshot();
      const identity = snapshot.items.find(item => item.ref === "11");
      const file = path.join(workspace.workDir, identity.documentHome, "CHORE.md");
      assert.equal((await snapshot.read("11")).metadata.status, "not-started");
      const blocked = (await readFile(file, "utf8")).replace("status: not-started", "status: blocked");
      await writeFile(file, blocked);
      await assert.rejects(store.mutate({ operation: "status", ref: "11", toStatus: "in-progress", expectFrom: "not-started" }), { code: "status-edge-not-applicable" });
      assert.equal(await readFile(file, "utf8"), blocked);
    }),
  },
  ...[
    { initial: "not-started", outcome: null, final: "in-progress" },
    { initial: "in-progress", outcome: "failed", final: "not-started" },
    { initial: "in-review", outcome: "failed", final: "in-review" },
    { initial: "in-review", outcome: "done", final: "in-review" },
  ].map(({ initial, outcome, final }) => ({
    name: `208/02 real run from ${initial}, completion ${outcome ?? "pending"}, leaves item ${final}`,
    run: () => orchard(async workspace => {
      const ctx = await commandContext(workspace);
      const started = await application.invoke("work:run-start", { ref: "10/00" }, ctx);
      if (outcome) await application.invoke("work:run-complete", { ref: "10/00", runId: started.runId, outcome, reason: "verification-stalled" }, ctx);
      const result = await application.invoke("work:find", { query: "10/00" }, ctx);
      assert.equal(result.rows[0].status, final);
    }, { items: { pick: { status: initial } } }),
  })),
  {
    name: "208/02 assembled direct and run transitions reach an injected writer without tracking files",
    run: () => orchard(async workspace => {
      const ctx = await commandContext(workspace);
      const identity = { ref: "42/00", parent: "42", number: "00", type: "story", slug: "opaque", documentHome: "durable-home" };
      await mkdir(path.join(workspace.workDir, identity.documentHome));
      let status = "not-started";
      const writes = [];
      ctx.workspace = { ...ctx.workspace, workItemStore: {
        snapshot: async () => ({ items: [identity], read: async () => ({ metadata: { status, title: "Opaque" }, fault: null }) }),
        mutate: async request => {
          writes.push(request);
          const from = status;
          status = request.toStatus;
          return { ref: identity.ref, status, ...(request.operation === "status" ? { from } : {}) };
        },
      } };
      const started = await application.invoke("work:run-start", { ref: identity.ref }, ctx);
      assert.equal(status, "in-progress");
      await application.invoke("work:run-complete", { ref: identity.ref, runId: started.runId, outcome: "failed", reason: "verification-stalled" }, ctx);
      assert.equal(status, "not-started");
      await application.invoke("work:status", { ref: identity.ref, status: "in-progress" }, ctx);
      assert.equal(status, "in-progress");
      assert.deepEqual(writes.map(request => request.operation), ["status", "rollback", "status"]);
      assert.deepEqual(writes[0].expectFrom, ["not-started", "blocked"]);
      assert.ok(writes.every(request => request.ref === identity.ref && request.documentHome === "durable-home" && !("dir" in request)));
      await assert.rejects(readFile(path.join(workspace.workDir, identity.documentHome, "STORY.md")), { code: "ENOENT" });
    }),
  },
  {
    name: "208/00 CLI selection preserves listings and refuses unknown providers before changing records",
    run: () => orchard(async workspace => {
      const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
      const invoke = () => spawnSync(process.execPath, [cli, "work", "list", "--json"], {
        cwd: workspace.projectRoot,
        env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") },
        encoding: "utf8",
        timeout: 30_000,
      });
      const implicit = invoke();
      assert.equal(implicit.status, 0, implicit.stderr);
      const config = path.join(workspace.projectRoot, ".aof/aof.config.json");
      await writeFile(config, JSON.stringify({ work: { store: "files" } }));
      const explicit = invoke();
      assert.equal(explicit.status, 0, explicit.stderr);
      assert.deepEqual(JSON.parse(explicit.stdout), JSON.parse(implicit.stdout));
      const record = path.join(workspace.workDir, "10_milestone_orchard/SPEC.md");
      const before = await readFile(record, "utf8");
      await writeFile(config, JSON.stringify({ work: { store: "typo" } }));
      const refused = invoke();
      assert.equal(refused.status, 1);
      const error = JSON.parse(refused.stdout);
      assert.equal(error.code, "work-store-unsupported");
      assert.match(error.error, /work\.store.*typo.*files/);
      assert.equal(await readFile(record, "utf8"), before);
    }),
  },
  {
    name: "208/00 duplicate refs preserve separate document metadata in compatibility reads",
    run: () => orchard(async workspace => {
      const snapshot = await resolveWorkItemStore(workspace).snapshot();
      assert.equal((await snapshot.read("11")).fault.kind, "ambiguous");
      const rows = await reader().findWorkCacheFirst(workspace, "11");
      assert.deepEqual(rows.map(row => row.title).sort(), ["duplicate", "labels"]);
      assert.notEqual(rows[0].dir, rows[1].dir);
    }, { duplicate: true }),
  },
  {
    name: "208/00 E1 · An existing workspace opens without a migration",
    run: () => orchard(async workspace => {
      const implicit = bindWorkItemStore(workspace);
      const explicit = bindWorkItemStore({ ...workspace, config: { work: { store: "files" } } });
      assert.equal(implicit.workItemStore, implicit.workItemStore);
      assert.notEqual(implicit.workItemStore, explicit.workItemStore);
      const read = reader();
      assert.deepEqual(await read.listStreamCacheFirst(implicit), await read.listStreamCacheFirst(explicit));
      assert.equal((await read.listStreamCacheFirst(implicit)).length, 14);
    }),
  },
  {
    name: "208/00 E2 · An unsupported selection names the configuration error; malformed selections are refused",
    run: () => orchard(async workspace => {
      const record = path.join(workspace.workDir, "10_milestone_orchard/SPEC.md");
      const before = await readFile(record, "utf8");
      for (const setting of ["typo", {}, true, "", "FILES", null]) {
        const configured = bindWorkItemStore({ ...workspace, config: { work: { store: setting } } });
        assert.equal(configured.projectRoot, workspace.projectRoot, "binding does not open tracking");
        await assert.rejects(reader().listStreamCacheFirst(configured), error =>
          error.code === "work-store-unsupported" && error.message.includes("work.store") &&
          error.message.includes(JSON.stringify(setting)) && error.message.includes("files"));
        assert.equal(await readFile(record, "utf8"), before);
      }
    }),
  },
  {
    name: "208/00 E3 · A nested story retains its parent and its dependency; old stream distinctions survive",
    run: () => orchard(async workspace => {
      const store = resolveWorkItemStore(workspace);
      const snapshot = await store.snapshot();
      const pack = snapshot.items.find(item => item.ref === "10/01");
      assert.equal(pack.parent, "10");
      assert.equal(pack.number, "01");
      assert.equal("dir" in pack, false);
      assert.equal(path.isAbsolute(pack.documentHome), false);
      const record = await snapshot.read(pack.ref);
      assert.equal(record.metadata.title, "pack");
      assert.deepEqual(record.metadata.depends, ["00"]);
      assert.equal(record.fault, null);
      assert.equal(snapshot.items.find(item => item.ref === "queued").number, null);
      assert.equal(snapshot.items.find(item => item.ref === "30").archived, true);
      assert.deepEqual((await snapshot.read("14")).metadata, {});
      assert.equal((await snapshot.read("16")).metadata.status, "paused");
      assert.equal(await snapshot.read("absent"), null);
      assert.equal((await store.snapshot()).fromMemo, true);
      await writeFile(path.join(workspace.workDir, pack.documentHome, "STORY.md"), "broken record");
      const changed = await store.snapshot();
      assert.notEqual(changed.token, snapshot.token);
      assert.equal((await changed.read(pack.ref)).fault.kind, "unparseable");
    }),
  },
  {
    name: "208/00 E4 · A caller can read an identity without visiting a directory",
    async run() {
      const item = { ref: "ticket:pear", type: "story", slug: "pear", number: "1", parent: null };
      const snapshot = { items: [item], read: async ref => ref === item.ref ? { metadata: { title: "Pear", status: "not-started" }, fault: null } : null };
      const workItemStore = { snapshot: async () => snapshot };
      const workspace = { projectRoot: "/unused", workItemStore, get workDir() { throw Error("tracking directory opened"); } };
      assert.equal(resolveWorkItemStore(workspace), workItemStore);
      assert.equal((await (await resolveWorkItemStore(workspace).snapshot()).read(item.ref)).metadata.title, "Pear");
      const rows = await reader().listStreamCacheFirst({ projectRoot: "/unused", workDir: "/unused/work", workItemStore });
      assert.equal(rows[0].title, "Pear");
      assert.equal(rows[0].dir, null);
    },
  },
];

const selection = { manifest: ".aof/boards/team.yaml" };
const definition = {
  version: 1, board: { project: "Orchard" }, adapter: "./team.mjs",
  mappings: {
    types: { story: "Card" }, states: { story: { "not-started": "Ready" } },
    fields: { ref: "ref", title: "title", correlation: "key", membership: "lane" },
    relations: { parent: "parent", depends: "predecessor" }, order: "rank",
  },
  operations: { readItems: "listCards", readChanges: "getChanges", applyChanges: "apply" },
};

async function boardFixture(workspace, amend = value => value) {
  const boards = path.join(workspace.projectRoot, ".aof/boards");
  await mkdir(boards, { recursive: true });
  const raw = amend(structuredClone(definition));
  await writeFile(path.join(boards, "team.yaml"), typeof raw === "string" ? raw : JSON.stringify(raw));
  const imported = path.join(boards, "imported");
  await writeFile(path.join(boards, "team.mjs"), `
    import { appendFile } from "node:fs/promises";
    await appendFile(new URL("./imported", import.meta.url), "import\\n");
    export function listCards({ ids }, { definition }) {
      return {token:"c17", items: (!ids || ids.includes(71)) ? [{
        ref:"17/00", number:"00", id:71, revision:8, type:"story", slug:"pack", parent:"17",
        depends:["16"], title:definition.board.project, status:"not-started",
      }] : []};
    }
    export function getChanges(input) { return {input, changes:[{id:71,revision:9}], cursor:"c18"}; }
    export function apply(input) {
      return {input, results: input.changes.map(change => change.expectedRevision === 8 ?
        {id:71,revision:9,outcome:"applied"} : {id:71,outcome:"refused"})};
    }
  `);
  await writeFile(path.join(workspace.projectRoot, ".aof/aof.config.json"), JSON.stringify({ work: { store: selection } }));
  return { imported, boards, workspace: { ...workspace, config: { work: { store: selection } } } };
}

function publicBoardFind(workspace, ref) {
  const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
  return spawnSync(process.execPath, [cli, "work", "find", ref, "--json"], {
    cwd: workspace.projectRoot,
    env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") },
    encoding: "utf8",
    timeout: 30_000,
  });
}

workItemStoreTests.push(
  { name: "209/00 task01 · The packaged validator uses the public board schema", async run() {
    const publicSchema = new URL("../../../schemas/work-board.schema.json", import.meta.url);
    const packagedSchema = new URL("../src/store/work-board.schema.json", import.meta.url);
    assert.deepEqual(JSON.parse(await readFile(packagedSchema, "utf8")), JSON.parse(await readFile(publicSchema, "utf8")));
  } },
  { name: "209/00 task00 E1 · File selection does not execute an unselected board", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace);
    const reads = [];
    for (const work of [{}, { store: "files" }]) {
      await writeFile(path.join(fixture.boards, "../aof.config.json"), JSON.stringify({ work }));
      const result = publicBoardFind(workspace, "10");
      assert.equal(result.status, 0, result.stderr + result.stdout);
      reads.push(JSON.parse(result.stdout));
    }
    assert.deepEqual(reads[0], reads[1]);
    assert.equal(reads[0][0].ref, "10");
    await assert.rejects(readFile(fixture.imported), { code: "ENOENT" });
  }) },
  { name: "209/00 task00 E2 · Two workspaces select independently and load only on the first store operation", run: () => orchard(async first => {
    const one = await boardFixture(first);
    await orchard(async second => {
      const two = await boardFixture(second, value => ({ ...value, board: { project: "Harbour" } }));
      const a = await commandContext(first);
      const b = await commandContext(second);
      await assert.rejects(readFile(one.imported), { code: "ENOENT" });
      await assert.rejects(readFile(two.imported), { code: "ENOENT" });
      const lookup = async ctx => (await application.invoke("work:find", { query: "17/00" }, ctx)).rows[0].title;
      assert.deepEqual([await lookup(a), await lookup(b), await lookup(a)], ["Orchard", "Harbour", "Orchard"]);
      assert.equal(await readFile(one.imported, "utf8"), "import\n");
      assert.equal(await readFile(two.imported, "utf8"), "import\n");
    });
  }) },
  { name: "209/00 task01 E3 · Duplicate YAML keys fail before import", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, () => "version: 1\nversion: 1\n");
    const result = publicBoardFind(workspace, "17/00");
    assert.equal(result.status, 1);
    assert.match(JSON.parse(result.stdout).error, /duplicated mapping key.*\n[\s\S]*version/i);
    await assert.rejects(readFile(fixture.imported), { code: "ENOENT" });
  }) },
  ...[
    ["unsupported schema version", value => { value.version = 2; }, /version/],
    ["missing relation", value => { delete value.mappings.relations.parent; }, /parent/],
    ["missing operation", value => { delete value.operations.readChanges; }, /readChanges/],
    ["attachment binding missing", value => { value.capabilities = { attachments: { paths: ["*.png"] } }; }, /copy/],
  ].map(([label, edit, message]) => ({
    name: `209/00 task01 · Reject ${label} before import`, run: () => orchard(async workspace => {
      const fixture = await boardFixture(workspace, value => { edit(value); return value; });
      await assert.rejects(resolveWorkItemStore(fixture.workspace).snapshot(), { code: "work-board-definition-invalid", message });
      await assert.rejects(readFile(fixture.imported), { code: "ENOENT" });
    }),
  })),
  ...["manifest", "adapter"].map(kind => ({
    name: `209/00 task01 E4 · Refuse a ${kind} symlink outside .aof`, run: () => orchard(async workspace => {
      const fixture = await boardFixture(workspace);
      const name = kind === "manifest" ? "team.yaml" : "team.mjs";
      const src = path.join(fixture.boards, name);
      const outside = path.join(workspace.projectRoot, name);
      const { rename, symlink } = await import("node:fs/promises");
      await rename(src, outside);
      await symlink(outside, src, "file");
      await assert.rejects(resolveWorkItemStore(fixture.workspace).snapshot(), { code: "work-board-definition-invalid", message: new RegExp(kind + " path") });
      await assert.rejects(readFile(fixture.imported), { code: "ENOENT" });
    }),
  })),
  { name: "209/00 task01 · Missing callable export is named before any mutation", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, value => { value.operations.applyChanges = "changeCards"; return value; });
    const store = resolveWorkItemStore(fixture.workspace);
    await assert.rejects(store.mutate({ operation: "status" }), { code: "work-board-definition-invalid", message: /applyChanges.*changeCards/ });
  }) },
  { name: "209/00 task02 E5 E6 · Public reads use project operation names and optional capabilities can be omitted", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace);
    const result = publicBoardFind(workspace, "17/00");
    assert.equal(result.status, 0, result.stderr + result.stdout);
    const [row] = JSON.parse(result.stdout);
    assert.equal(row.ref, "17/00");
    assert.equal(row.title, "Orchard");
    assert.equal(row.parent, "17");
    const store = resolveWorkItemStore(fixture.workspace);
    const snapshot = await store.snapshot();
    const record = await snapshot.read("17/00");
    assert.equal(record.boardId, 71);
    assert.equal(record.revision, 8);
    assert.deepEqual(record.metadata.depends, ["16"]);
    assert.deepEqual(await store.boardCapabilities(), { attachments: undefined, accessProbe: undefined, copyAttachment: undefined, dryRun: undefined, setup: undefined });
  }) },
  { name: "209/00 task02 · Selected IDs, cursors, guarded changes and refusals cross the bindings", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace);
    const store = resolveWorkItemStore(fixture.workspace);
    assert.equal((await store.readItems({ ids: [71] })).items[0].revision, 8);
    assert.deepEqual((await store.readItems({ ids: [72] })).items, []);
    const changes = await store.readChanges({ cursor: "c17" });
    assert.deepEqual(changes, { input: { cursor: "c17" }, changes: [{ id: 71, revision: 9 }], cursor: "c18" });
    const input = { changes: [
      { key: "k3", id: 71, expectedRevision: 8, title: "Changed", parent: "18" },
      { key: "k4", id: 71, expectedRevision: 7 },
    ] };
    assert.deepEqual(await store.applyChanges(input), {
      input, results: [{ id: 71, revision: 9, outcome: "applied" }, { id: 71, outcome: "refused" }],
    });
  }) },
);

function workDoc(type, number, slug, { parent, status = "in-progress", depends = [] } = {}) {
  return [
    "---", `type: ${type}`, `number: ${number}`, `slug: ${slug}`,
    ...(parent == null ? [] : [`parent: ${parent}`]),
    `status: ${status}`, `title: "${slug}"`, `depends: [${depends.join(", ")}]`, "schema: 1",
    "created: 2026-11-24", "updated: 2026-11-24", "---", "", "Decision lives here.", "",
  ].join("\n");
}

// `guard: "compare"` selects a board that cannot refuse a stale write (219/ADR-002): it accepts a
// write with no expected revision, and its feed also reports AOF's own writes. Every feed row says
// whether another identity made it (`foreign`), and `calls` logs writes, and reads by ID once
// `logReads` is set, in order.
async function publicationFixture(run, { attachments = false, child = false, boardMode = true, accessProbe = false, guard } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-publication-"));
  const workspace = { projectRoot: root, workDir: path.join(root, "wiki/work") };
  const boards = path.join(root, ".aof/boards");
  const stateFile = path.join(boards, "remote.json");
  const docHome = path.join(workspace.workDir, "17_milestone_orchard");
  const childHome = path.join(docHome, "stories/00_story_packing");
  try {
    await mkdir(child ? childHome : docHome, { recursive: true });
    await mkdir(boards, { recursive: true });
    await writeFile(path.join(docHome, "SPEC.md"), workDoc("milestone", "17", "orchard"));
    await writeFile(path.join(docHome, "ARCHITECTURE.md"), "Keep this decision.\n");
    const template = path.join(root, ".aof/templates/work/milestone");
    await mkdir(template, { recursive: true });
    for (const name of ["SPEC.md", "STATE.md"]) {
      const asset = new URL(`../../../.aof/templates/work/milestone/${name}`, import.meta.url);
      await writeFile(path.join(template, name), await readFile(asset));
    }
    if (child) await writeFile(path.join(childHome, "STORY.md"), workDoc("story", "00", "packing", { parent: "17" }));
    const manifest = structuredClone(definition);
    if (attachments) manifest.capabilities = { attachments: { paths: ["diagrams/**/*.png"], copy: "attach" } };
    if (accessProbe) manifest.capabilities = { ...manifest.capabilities, accessProbe: "probe" };
    if (guard) manifest.guard = guard;
    await writeFile(path.join(boards, "team.yaml"), JSON.stringify(manifest));
    await writeFile(path.join(root, ".aof/aof.config.json"), JSON.stringify({ work: { store: boardMode ? selection : "files" } }));
    await writeFile(stateFile, JSON.stringify({ items: [], writes: [], copies: [], reads: [], mode: null, feedWrites: guard === "compare", calls: [] }));
    await writeFile(path.join(boards, "team.mjs"), `
      import {readFile,writeFile} from "node:fs/promises";
      import {setTimeout as sleep} from "node:timers/promises";
      const file=new URL("./remote.json", import.meta.url);
      const read=async()=>JSON.parse(await readFile(file,"utf8"));
      const save=state=>writeFile(file,JSON.stringify(state));
      const feed=(state,event)=>(state.events??=[]).push({seq:(state.events.at(-1)?.seq??0)+1,...event});
      export async function listCards({ids,keys}) {
        let state=await read();
        if (state.mode === "slow-read" && ids) {
          if (state.logReads) { state.calls.push({op:"slow-read",ids}); await save(state); }
          await sleep(300);
          state=await read();
        }
        if (["read-timeout", "commit-unreadable"].includes(state.mode) && (ids || keys)) throw new Error("read timeout");
        const items=structuredClone(state.items.filter(item => (!ids || ids.includes(item.id)) && (!keys || keys.includes(item.key))));
        if (ids && state.logReads) {
          state.calls.push({op:"read",ids,revisions:items.map(item=>item.revision)});
          await save(state);
        }
        if (state.afterRead && ids) {
          const {id, values, foreign=true}=state.afterRead;
          state.afterRead=null;
          const item=state.items.find(row=>row.id===id);
          Object.assign(item, values, {revision:item.revision+1});
          feed(state,{id,revision:item.revision,foreign});
          await save(state);
        }
        return {items};
      }
      export async function getChanges({cursor}={}){
        const state=await read();
        (state.feedCursors??=[]).push(cursor??null);
        await save(state);
        if (state.mode === "slow-feed") await sleep(300);
        if (state.rejectCursor != null && cursor === state.rejectCursor) {
          state.rejectCursor=null;
          await save(state);
          return {changes:[],cursor,coverage:false};
        }
        const events=state.events??[];
        const after=cursor==null ? -1 : Number(String(cursor).slice(1));
        const position="c"+(events.length ? events.at(-1).seq : 0);
        return {changes:events.filter(event=>event.seq>after).map(({id,revision,deleted,foreign})=>({id,revision,deleted,foreign})),cursor:position,coverage:true};
      }
      export async function apply({changes}) {
        const state=await read();
        const results=[];
        for (const change of changes) {
          // \`modeRef\` confines a write mode to the changes for that one ref.
          const mode=state.modeRef == null || change.ref === state.modeRef ? state.mode : null;
          if (mode === "drop-write") {
            state.mode = null;
            await save(state);
            throw new Error("no reply");
          }
          state.writes.push(change);
          state.calls.push({op:"write",id:change.id??null,expectedRevision:change.expectedRevision});
          if (mode === "refuse-child" && change.ref === "17/00") {
            results.push({key:change.key,outcome:"refused",code:"fixture-refused"});
            continue;
          }
          const creating=change.id == null;
          if (mode === "refuse-create" && creating) {
            results.push({key:change.key,outcome:"refused",code:"fixture-unauthorised"});
            continue;
          }
          const item=creating ? {id:410+state.items.length,revision:7} : state.items.find(row=>row.id===change.id);
          if (!creating && change.expectedRevision !== undefined && item.revision!==change.expectedRevision) {
            results.push({key:change.key,id:change.id,outcome:"refused",code:"fixture-stale"});
            continue;
          }
          const {expectedRevision,correlationKey,key,...values}=change;
          Object.assign(item,values,{key:correlationKey ?? item.key,revision:item.revision+1});
          item.number=item.ref.split("/").at(-1);
          item.parent=state.items.find(row=>row.id===item.parentId)?.ref??null;
          item.depends=item.dependsIds.map(id=>state.items.find(row=>row.id===id)?.ref);
          item.slug=item.title;
          if (creating) state.items.push(item);
          if (mode === "wrong-values") item.title="unexpected";
          if (mode === "lose-partial-create" && creating) {
            item.title = "unexpected";
            state.mode = null;
            await save(state);
            throw new Error("reply lost");
          }
          if (state.feedWrites) feed(state,{id:item.id,revision:item.revision});
          if (mode === "slow-create") await sleep(4000);
          if (mode === "lose-reply" && !creating) {
            state.mode = null;
            await save(state);
            throw new Error("reply lost");
          }
          if ((mode === "lose-child" && item.ref === "17/00") || (mode === "lose-status" && !creating) || (mode === "lose-create" && creating)) {
            if (["lose-status", "lose-create"].includes(mode)) state.mode = "commit-unreadable";
            await save(state);
            throw new Error("reply lost");
          }
          results.push({key,id:item.id,revision:item.revision,outcome:"applied"});
        }
        await save(state);
        return {results};
      }
      // A board whose dry run refuses what Linear cannot carry: an issue (a chore) that depends on
      // a project (a milestone). Relations name the planned change they point at by its key.
      export function preview({changes}) {
        const byKey=new Map(changes.map(change=>[change.key,change]));
        return {results:changes.map(change=>({key:change.key,representable:true,
          refused:(change.dependsIds??[]).filter(key=>change.type==="chore"&&byKey.get(key)?.type==="milestone")
            .map(key=>({relation:"depends",key,reason:"an issue cannot depend on a project"}))}))};
      }
      export async function probe() {
        const state=await read();
        const refuse=(message,code,status)=>{ throw Object.assign(new Error(message),{code,status}); };
        if (state.mode==="probe-auth") refuse("Sign-in is unavailable; the request carried Authorization: Bearer eyJ0eXAiOiJKV1QifQ.eyJzdWIiOiJ1In0.c2ln", "azure-board-auth", 401);
        if (state.mode==="probe-403") refuse("GET returned HTTP 403.", "azure-board-http", 403);
        return {ok:true};
      }
      export async function attach({id,name,bytes,contentKey,expectedRevision}) {
        const state=await read();
        const item=state.items.find(row=>row.id===id);
        const linked=state.copies.find(copy=>copy.id===id&&copy.contentKey===contentKey);
        if (linked) return {outcome:"applied",id,revision:item.revision,url:linked.url};
        if (item.revision!==expectedRevision || state.mode==="unlinked") return {outcome:"unknown",id};
        const url="fixture:"+contentKey;
        state.copies.push({id,name,contentKey,url,text:bytes.toString()});
        item.revision++;
        await save(state);
        if (state.mode==="lose-attachment") throw new Error("attachment acknowledgement lost");
        return {outcome:"applied",id,revision:item.revision,url};
      }
    `);
    const state = async () => JSON.parse(await readFile(stateFile, "utf8"));
    const adjust = async change => { const next = await state(); change(next); await writeFile(stateFile, JSON.stringify(next)); };
    const context = async () => commandContext(workspace);
    const invoke = async (id, input) => application.invoke(id, input, await context());
    const publish = (ref = "17", descendants = false) => invoke("work:publish-board", { ref, refinementComplete: true, descendants });
    await run({ root, workspace, docHome, childHome, state, adjust, context, invoke, publish });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

workItemStoreTests.push(
  { name: "209/02 task00 E9 · Successful refine close publishes while unfinished refinement stays local", run: () => publicationFixture(async fixture => {
    const { invoke, state, publish, docHome, workspace, adjust } = fixture;
    const rows = (await invoke("work:find", { query: "17" })).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].dir, docHome);
    await assert.rejects(invoke("work:publish-board", { ref: "17" }), { code: "work-board-refinement-required" });
    assert.equal((await state()).writes.length, 0);
    const source = new URL("../../../packages/acd/assets/commands/refine.md", import.meta.url);
    const procedure = await readFile(source, "utf8");
    const trigger = procedure.indexOf("aof work publish-board <ref> --refinement-complete");
    assert.ok(trigger > procedure.indexOf("<progress_tracking>"));
    assert.ok(trigger < procedure.lastIndexOf("aof work run-complete <ref> --outcome done"));
    const reply = await publish();
    assert.deepEqual(reply.results, [{ ref: "17", id: 410, outcome: "verified" }]);
    assert.equal((await state()).writes.length, 1);
    const result = publicBoardFind(workspace, "17");
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(JSON.parse(result.stdout).length, 1);
    assert.equal(await readFile(path.join(docHome, "ARCHITECTURE.md"), "utf8"), "Keep this decision.\n");
    await adjust(state => { state.items = []; });
    const missing = (await invoke("work:find", { query: "17" })).rows[0];
    assert.equal(missing.boardId, 410);
    assert.match(missing.fault.message, /410.*17/);
    assert.equal(missing.dir, docHome);
    assert.equal(await readFile(path.join(docHome, "ARCHITECTURE.md"), "utf8"), "Keep this decision.\n");
  }) },
  { name: "209/02 task00 · File-mode refinement and ordinary promotion create no board items", run: async () => {
    await publicationFixture(async ({ publish, state }) => {
      assert.equal((await publish()).skipped, "local-file-mode");
      assert.equal((await state()).writes.length, 0);
    }, { boardMode: false });
    await publicationFixture(async ({ workspace, invoke, state }) => {
      const backlog = path.join(workspace.workDir, "backlog/chore_queued");
      await mkdir(backlog, { recursive: true });
      await writeFile(path.join(backlog, "CHORE.md"), "---\ntype: chore\nslug: queued\ntitle: queued\nstatus: not-started\ndepends: []\n---\n");
      await invoke("work:promote", { slug: "queued" });
      assert.equal((await state()).writes.length, 0);
    });
  } },
  { name: "209/02 task00 · The same board ID in two projects has two independent journals", run: () => publicationFixture(async a => {
    await publicationFixture(async b => {
      await a.publish();
      await b.publish();
      await a.invoke("work:status", { ref: "17", status: "in-review" });
      assert.equal((await a.state()).items[0].id, (await b.state()).items[0].id);
      assert.equal((await a.state()).items[0].status, "in-review");
      assert.equal((await b.state()).items[0].status, "in-progress");
    });
  }) },
  { name: "209/02 task01 E3 and E4 · A refused member resumes and a lost create response is read back once", run: () => publicationFixture(async fixture => {
    const { publish, state, adjust, workspace } = fixture;
    await adjust(state => { state.mode = "refuse-child"; });
    const first = await publish("17", true);
    assert.deepEqual(first.results.map(row => [row.ref, row.outcome]), [["17", "verified"], ["17/00", "pending"]]);
    await adjust(state => { state.mode = "lose-child"; });
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url)), "work", "publish-board", "17", "--refinement-complete", "--descendants", "--json"], {
      cwd: workspace.projectRoot, env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") }, encoding: "utf8", timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(JSON.parse(result.stdout).published, true);
    assert.deepEqual((await state()).items.map(({ id, parentId }) => [id, parentId]), [[410, null], [411, 410]]);
    assert.equal((await state()).writes.filter(change => change.ref === "17").length, 1);
    assert.equal((await state()).writes.filter(change => change.ref === "17/00").length, 2);
  }, { child: true }) },
  { name: "219/03 F-02 · A lost create found with other values is adopted and written again", run: () => publicationFixture(async ({ publish, state, adjust }) => {
    await adjust(state => { state.mode = "lose-partial-create"; });
    const first = await publish();
    assert.equal(first.published, false);
    assert.equal(first.results.at(-1).code, "work-board-values-unverified");
    const resumed = await publish();
    assert.equal(resumed.published, true, JSON.stringify(resumed.results));
    const items = (await state()).items;
    assert.equal(items.filter(item => item.ref === "17").length, 1, "the lost create is adopted, never created twice");
    assert.deepEqual(items.filter(item => item.title === "unexpected"), [], "the intended values replaced the partial ones");
  }) },
  { name: "209/02 task01 · Timed-out readback and unexpected values keep publication pending", run: () => publicationFixture(async ({ publish, state, adjust, docHome }) => {
    await adjust(state => { state.mode = "read-timeout"; });
    assert.equal((await publish()).published, false);
    assert.equal((await state()).writes.length, 0);
    await adjust(state => { state.mode = "wrong-values"; });
    assert.equal((await publish()).results[0].code, "work-board-values-unverified");
    assert.equal((await publish()).published, false);
    assert.equal((await state()).writes.length, 1);
    assert.ok(await readFile(path.join(docHome, "ARCHITECTURE.md")));
  }) },
  { name: "209/02 task01 · Concurrent processes issue a single create", run: () => publicationFixture(async ({ workspace, state, adjust }) => {
    await adjust(state => { state.mode = "slow-create"; });
    const { execFile } = await import("node:child_process");
    const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
    const run = () => new Promise((resolve, reject) => {
      execFile(process.execPath, [cli, "work", "publish-board", "17", "--refinement-complete", "--json"], {
        cwd: workspace.projectRoot, env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") }, timeout: 30_000,
      }, (error, stdout) => {
        try { resolve({ status: error?.code ?? 0, result: JSON.parse(stdout) }); }
        catch (parseError) { reject(error ?? parseError); }
      });
    });
    const responses = await Promise.all([run(), run()]);
    assert.ok(responses.some(r => r.status === 0));
    assert.ok(responses.every(r => r.status === 0 || r.result.code === "work-board-busy"));
    assert.equal((await state()).writes.length, 1);
  }) },
  { name: "209/02 task02 E5 · Inserting before linked work preserves its ID, rank and local documents", run: () => publicationFixture(async ({ publish, invoke, state, workspace }) => {
    await publish();
    await invoke("work:insert-milestone", { slug: "new-driver", at: "17", yes: true });
    const found = (await invoke("work:find", { query: "18" })).rows;
    assert.equal(found.length, 1);
    assert.equal(found[0].dir, path.join(workspace.workDir, "18_milestone_orchard"));
    assert.equal(await readFile(path.join(found[0].dir, "ARCHITECTURE.md"), "utf8"), "Keep this decision.\n");
    assert.deepEqual((await state()).items.map(({ id, ref, rank }) => [id, ref, rank]), [[410, "18", 18]]);
  }) },
  { name: "209/02 task02 E6 and E10 · Board lifecycle is guarded and archive belongs to files", run: () => publicationFixture(async ({ publish, invoke, state, adjust, context, docHome }) => {
    await publish();
    await invoke("work:status", { ref: "17", status: "in-review" });
    assert.equal((await state()).writes.at(-1).expectedRevision, 8);
    assert.match(await readFile(path.join(docHome, "SPEC.md"), "utf8"), /status: in-review.*Decision lives here\./s);
    await assert.rejects(invoke("work:status", { ref: "17", status: "not-started" }), { code: "status-edge-not-applicable" });
    const store = resolveWorkItemStore((await context()).workspace);
    await assert.rejects(store.mutate({ operation: "rollback", ref: "17", toStatus: "not-started" }), { code: "rollback-not-applicable" });
    await adjust(state => { state.mode = "lose-status"; });
    await assert.rejects(store.mutate({ operation: "status", ref: "17", toStatus: "done" }), { code: "work-board-readback-pending" });
    assert.match(await readFile(path.join(docHome, "SPEC.md"), "utf8"), /status: in-review/);
    await adjust(state => { state.mode = null; });
    assert.equal((await store.mutate({ operation: "status", ref: "17", toStatus: "done" })).status, "done");
    assert.equal((await state()).writes.filter(change => change.status === "done").length, 1);
    for (const args of [{ ref: "17" }, { done: true }, { done: true, yes: true }]) {
      await assert.rejects(invoke("work:archive", args), { code: "work-board-archive-local-only" });
    }
    assert.equal((await state()).items[0].status, "done");
    assert.equal(await readFile(path.join(docHome, "ARCHITECTURE.md"), "utf8"), "Keep this decision.\n");
  }) },
  { name: "209/02 task02 · An eligible local item still moves to archive", run: () => publicationFixture(async ({ invoke, workspace, docHome, state }) => {
    await writeFile(path.join(docHome, "SPEC.md"), workDoc("milestone", "17", "orchard", { status: "done" }));
    await invoke("work:archive", { ref: "17" });
    assert.equal(await readFile(path.join(workspace.workDir, "archive/17_milestone_orchard/ARCHITECTURE.md"), "utf8"), "Keep this decision.\n");
    assert.equal((await state()).writes.length, 0);
  }, { boardMode: false }) },
  { name: "209/02 task02 · A held item lock refuses file placement before its board writes", run: () => publicationFixture(async ({ root, publish, invoke, state, docHome }) => {
    await publish();
    const workspaceId = application.mesh.store.workspaceIdFor(root);
    await writeFile(path.join(root, ".aof/aof.config.json"), JSON.stringify({
      work: { store: selection }, mesh: { enabled: true, nodeId: "control-a", workspaceId },
    }));
    const { seedActive } = await import("../../../test/support/item-lock-fixture.mjs");
    const env = { ...process.env, AOF_GLOBAL_HOME: path.join(root, "home") };
    await seedActive({ home: env.AOF_GLOBAL_HOME, workspaceId, env }, { itemRef: "17", node: "board-worker" });
    const count = (await state()).writes.length;
    await assert.rejects(invoke("work:insert-milestone", { slug: "would-shift", at: "17", yes: true }), { code: "item-locked-by-assignment" });
    assert.equal((await state()).writes.length, count);
    assert.equal((await invoke("work:find", { query: "17" })).rows[0].dir, docHome);
    assert.equal((await invoke("work:find", { query: "18" })).rows.length, 0);
  }) },
  { name: "209/02 task02 · Preview is inert and moving a child preserves its verified board ID", run: () => publicationFixture(async fixture => {
    const { publish, invoke, state, workspace } = fixture;
    const newHome = path.join(workspace.workDir, "18_milestone_destination");
    await mkdir(newHome);
    await writeFile(path.join(newHome, "SPEC.md"), workDoc("milestone", "18", "destination"));
    await publish("17", true);
    await publish("18");
    const before = (await state()).writes.length;
    const plan = await invoke("work:renumber", { ref: "17/00", to: "18/00", dryRun: true });
    assert.equal(plan.to, "18/00");
    assert.equal((await state()).writes.length, before);
    assert.match(await readFile(path.join(fixture.childHome, "STORY.md"), "utf8"), /parent: 17/);
    await invoke("work:renumber", { ref: "17/00", to: "18/00" });
    const moved = (await state()).items.find(row => row.id === 411);
    assert.equal(moved.parentId, 412);
    assert.equal(moved.ref, "18/00");
    assert.match(await readFile(path.join(newHome, "stories/00_story_packing/STORY.md"), "utf8"), /parent: 18/);
  }, { child: true }) },
  { name: "209/02 task03 E7 and E8 · Eligible copies recover by content and optional attachment support can be absent", run: async () => {
    const seed = async ({ root, docHome }, withSymlink) => {
      const diagrams = path.join(docHome, "diagrams");
      await mkdir(diagrams);
      await writeFile(path.join(diagrams, "flow.png"), "flow");
      await writeFile(path.join(diagrams, "draft.txt"), "draft");
      if (withSymlink) {
        const { symlink } = await import("node:fs/promises");
        const outside = path.join(root, "outside.png");
        await writeFile(outside, "never copy");
        await symlink(outside, path.join(diagrams, "escape.png"), "file");
      }
    };
    await publicationFixture(async fixture => {
      await seed(fixture, true);
      await fixture.adjust(state => { state.mode = "lose-attachment"; });
      await assert.rejects(fixture.publish(), /acknowledgement lost/);
      const retry = await fixture.publish();
      assert.equal(retry.published, true);
      assert.deepEqual((await fixture.state()).copies.map(({ name, text }) => [name, text]), [["flow.png", "flow"]]);
      assert.equal(await readFile(path.join(fixture.docHome, "diagrams/flow.png"), "utf8"), "flow");
    }, { attachments: true });
    await publicationFixture(async fixture => {
      await seed(fixture, false);
      assert.equal((await fixture.publish()).published, true);
      assert.equal((await fixture.state()).copies.length, 0);
    });
  } },
  { name: "209/02 task03 · An uploaded artifact without a verified relation stays pending", run: () => publicationFixture(async ({ docHome, publish, adjust }) => {
    await mkdir(path.join(docHome, "diagrams"));
    await writeFile(path.join(docHome, "diagrams/flow.png"), "flow");
    await adjust(state => {state.mode = "unlinked";});
    assert.equal((await publish()).results[0].code, "work-board-attachment-unverified");
  }, { attachments: true }) },
);

// 209/03 — a linked milestone 17 with stories 17/01 and 17/02, and an independent milestone 18
// with story 18/00, all published to the fixture board. `teammate` edits the board outside AOF and
// appends the revision to the fixture's change feed.
async function conflictFixture(run, { primed = true, ...options } = {}) {
  return publicationFixture(async fixture => {
    const { workspace, docHome, publish, state, adjust, context } = fixture;
    for (const [number, slug] of [["01", "sorting"], ["02", "packing"]]) {
      const dir = path.join(docHome, `stories/${number}_story_${slug}`);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, "STORY.md"), workDoc("story", number, slug, { parent: "17" }));
    }
    const harbour = path.join(workspace.workDir, "18_milestone_harbour");
    await mkdir(path.join(harbour, "stories/00_story_crates"), { recursive: true });
    await writeFile(path.join(harbour, "SPEC.md"), workDoc("milestone", "18", "harbour"));
    await writeFile(path.join(harbour, "stories/00_story_crates/STORY.md"), workDoc("story", "00", "crates", { parent: "18" }));
    assert.equal((await publish("17", true)).published, true);
    assert.equal((await publish("18", true)).published, true);
    const item = async ref => (await state()).items.find(row => row.ref === ref);
    const teammate = (ref, values = {}, { deleted = false, feed = true, foreign = true } = {}) => adjust(next => {
      const target = next.items.find(row => row.ref === ref);
      const seq = (next.events?.at(-1)?.seq ?? 0) + 1;
      if (deleted) {
        next.items = next.items.filter(row => row !== target);
        if (feed) (next.events ??= []).push({ seq, id: target.id, revision: target.revision + 1, deleted: true, foreign });
        return;
      }
      Object.assign(target, values);
      target.revision += 1;
      if (feed) (next.events ??= []).push({ seq, id: target.id, revision: target.revision, foreign });
    });
    // Each call loads the workspace afresh, as a restarted daemon or a new CLI process would.
    const store = async () => resolveWorkItemStore((await context()).workspace);
    const poll = async () => (await store()).pollChanges();
    const conflicts = async () => (await store()).boardConflicts();
    const journal = async () => {
      const dir = path.join(workspace.projectRoot, ".aof/board-state");
      const { readdir } = await import("node:fs/promises");
      const name = (await readdir(dir)).find(file => file.endsWith(".json"));
      return JSON.parse(await readFile(path.join(dir, name), "utf8"));
    };
    const halt = async ref => application.loop.cycle.boardConflictHalt(ref, await context());
    if (primed) await poll();
    await run({ ...fixture, item, teammate, store, poll, conflicts, journal, halt });
  }, options);
}

const resyncCommand = 'aof work board resync 17/02';

workItemStoreTests.push(
  { name: "209/03 task00 E1 · A state change with no pending edit records a stop", run: () => conflictFixture(async ({ item, teammate, poll, conflicts, invoke }) => {
    const before = await item("17/02");
    await teammate("17/02", { status: "done" });
    const result = await poll();
    assert.deepEqual(result.conflicts, [{ ref: "17/02", id: before.id, revision: before.revision + 1, deleted: false }]);
    assert.deepEqual(await conflicts(), result.conflicts);
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error =>
      error.code === "work-board-conflict" && error.message.includes(resyncCommand) && error.message.includes(String(before.id)));
  }) },
  { name: "209/03 task00 E2 · AOF's own acknowledged write is not an external edit", run: () => conflictFixture(async ({ item, invoke, adjust, poll, journal, halt }) => {
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    const written = await item("17/02");
    await adjust(next => { (next.events ??= []).push({ seq: (next.events.at(-1)?.seq ?? 0) + 1, id: written.id, revision: written.revision }); });
    assert.deepEqual((await poll()).conflicts, []);
    assert.equal(Object.values((await journal()).links).find(entry => entry.ref === "17/02").revision, written.revision);
    assert.equal(await halt("17"), null);
  }) },
  { name: "209/03 task00 E3 · A comment on a linked item does not stop the workflow", run: () => conflictFixture(async ({ item, teammate, poll, journal }) => {
    await teammate("17/02", { comment: "Looks good" });
    assert.deepEqual((await poll()).conflicts, []);
    assert.equal(Object.values((await journal()).links).find(entry => entry.ref === "17/02").revision, (await item("17/02")).revision);
  }) },
  { name: "209/03 task00 E13 · A reorder on the board stops the workflow", run: () => conflictFixture(async ({ item, teammate, poll }) => {
    await teammate("17/02", { rank: 99 });
    const { id, revision } = await item("17/02");
    assert.deepEqual((await poll()).conflicts, [{ ref: "17/02", id, revision, deleted: false }]);
  }) },
  { name: "209/03 task00 E4 · A repeated observation keeps the one stop", run: () => conflictFixture(async ({ item, teammate, adjust, poll, conflicts }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    const { id, revision } = await item("17/02");
    await adjust(next => { next.events.push({ seq: next.events.at(-1).seq + 1, id, revision }); });
    await poll();
    assert.deepEqual(await conflicts(), [{ ref: "17/02", id, revision, deleted: false }]);
  }) },
  ...[
    ["the title", () => ({ title: "renamed" }), true],
    ["the state", () => ({ status: "done" }), true],
    ["the parent link", async item => ({ parentId: (await item("18")).id }), true],
    ["a dependency link", async item => ({ dependsIds: [(await item("17/01")).id] }), true],
    ["the order", () => ({ rank: 99 }), true],
    ["a tag", () => ({ tags: ["urgent"] }), false],
    ["a field AOF does not map", () => ({ colour: "red" }), false],
    ["an attachment", () => ({ attachments: ["photo.png"] }), false],
    ["the state, to the value AOF already intends", async item => ({ status: (await item("17/02")).status }), false],
  ].map(([change, values, recorded]) => ({
    name: `209/03 task00 [outline] a teammate changing ${change} is ${recorded ? "recorded" : "not recorded"} as a stop`,
    run: () => conflictFixture(async ({ item, teammate, poll }) => {
      await teammate("17/02", await values(item));
      assert.equal((await poll()).conflicts.length, recorded ? 1 : 0);
    }),
  })),
  { name: "209/03 task00 · The feed position advances only after its observations are saved", run: () => conflictFixture(async ({ teammate, adjust, poll, state, journal }) => {
    const saved = (await journal()).feed.cursor;
    await teammate("17/02", { status: "done" });
    await adjust(next => { next.mode = "read-timeout"; });
    await assert.rejects(poll());
    assert.equal((await journal()).feed.cursor, saved);
    await adjust(next => { next.mode = null; });
    assert.equal((await poll()).conflicts.length, 1);
    assert.deepEqual((await state()).feedCursors.slice(-2), [saved, saved]);
  }) },

  { name: "209/03 task01 E5 · The stop survives a restart and refuses the next status change", run: () => conflictFixture(async ({ item, teammate, poll, invoke, state, docHome }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    const { id, revision } = await item("17/02");
    const writes = (await state()).writes.length;
    const story = path.join(docHome, "stories/02_story_packing/STORY.md");
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error =>
      error.code === "work-board-conflict" && error.message.includes("17/02") &&
      error.message.includes(String(id)) && error.message.includes(`revision ${revision}`));
    assert.equal((await state()).writes.length, writes);
    assert.match(await readFile(story, "utf8"), /status: in-progress/);
  }) },
  { name: "209/03 task01 E6 · A stale write is classified and recorded as a stop", run: () => conflictFixture(async ({ item, teammate, invoke, conflicts, docHome }) => {
    await teammate("17/02", { status: "done" }, { feed: false });
    const { id, revision } = await item("17/02");
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), { code: "work-board-conflict" });
    assert.deepEqual(await conflicts(), [{ ref: "17/02", id, revision, deleted: false }]);
    assert.match(await readFile(path.join(docHome, "stories/02_story_packing/STORY.md"), "utf8"), /status: in-progress/);
  }) },
  { name: "209/03 task01 · A stale write caused by an untracked change is retried under the new revision", run: () => conflictFixture(async ({ item, teammate, invoke, conflicts }) => {
    await teammate("17/02", { comment: "Noted" }, { feed: false });
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    assert.equal((await item("17/02")).status, "in-review");
    assert.equal((await item("17/02")).comment, "Noted");
    assert.deepEqual(await conflicts(), []);
  }) },
  { name: "209/03 task01 E7 · Only the workflows that contain the item halt", run: () => conflictFixture(async ({ item, teammate, poll, halt, invoke }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    const { id, revision } = await item("17/02");
    const held = await halt("17");
    assert.deepEqual(held.act, { act: "halt", stop: "board-conflict", ref: "17", producer: "work-store:work-board-conflict" });
    assert.deepEqual(held.details, { conflict: "17/02", boardId: id, revision, resync: resyncCommand });
    assert.equal(await halt("18"), null);
    await invoke("work:status", { ref: "18/00", status: "in-review" });
    assert.equal((await item("18/00")).status, "in-review");
  }) },
  { name: "209/03 task01 · A board conflict is the operator's stop", async run() {
    const { OPERATOR_STOPS, REPAIRABLE_STOPS, decideHaltRepair, mapStoreRefusal } = await import("@aof/work-loop/engine");
    assert.ok(OPERATOR_STOPS.includes("board-conflict"));
    assert.ok(!REPAIRABLE_STOPS.includes("board-conflict"));
    assert.equal(decideHaltRepair({ stop: "board-conflict", repairOn: true, priorRepair: null }), "stop");
    assert.deepEqual(mapStoreRefusal({ code: "work-board-conflict" }), { stop: "board-conflict", producer: "work-store:work-board-conflict" });
  } },
  { name: "209/03 task01 [outline] The stop is checked at each door into the workflow", run: () => conflictFixture(async ({ teammate, poll, halt, invoke, item, context, workspace }) => {
    await teammate("17/02", { title: "renamed upstream" });
    await poll();
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), { code: "work-board-conflict" });
    await invoke("work:status", { ref: "17/01", status: "in-review" });
    assert.equal((await item("17/01")).status, "in-review");
    assert.equal((await halt("17")).act.stop, "board-conflict");
    assert.equal((await halt("17/02")).act.stop, "board-conflict");
    assert.equal(await halt("18"), null);
    const ctx = await context();
    await assert.rejects(application.loop.work.dispatch.resolveDispatchLane(workspace.projectRoot, "17/03", { workspace: ctx.workspace }),
      error => error.code === "work-board-conflict" && error.message.includes("17/02"));
    assert.equal((await invoke("work:find", { query: "17/02" })).rows.length, 1);
    assert.equal((await (await resolveWorkItemStore(ctx.workspace).snapshot()).read("17/02")).metadata.title, "packing");
  }) },

  { name: "209/03 task02 E8 · An unchanged board resumes polling without a stop", run: () => conflictFixture(async ({ adjust, poll, journal, state }) => {
    const saved = (await journal()).feed.cursor;
    await adjust(next => { next.rejectCursor = saved; });
    assert.deepEqual((await poll()).conflicts, []);
    assert.deepEqual((await state()).feedCursors.slice(-2), [saved, null], "the rejected position is replaced by a fresh read");
    await poll();
    assert.equal((await state()).feedCursors.at(-1), (await journal()).feed.cursor);
  }) },
  { name: "209/03 task02 E9 · A change made while the feed was lost is still found", run: () => conflictFixture(async ({ adjust, teammate, poll, journal, item }) => {
    const saved = (await journal()).feed.cursor;
    await adjust(next => { next.rejectCursor = saved; });
    await teammate("17/01", { title: "retitled" }, { feed: false });
    const { id, revision } = await item("17/01");
    assert.deepEqual((await poll()).conflicts, [{ ref: "17/01", id, revision, deleted: false }]);
  }) },
  { name: "209/03 task02 · A change between the startup comparison and the next poll is not missed", run: () => conflictFixture(async ({ adjust, poll, item, journal }) => {
    assert.equal((await journal()).feed, undefined, "no usable feed position yet");
    const { id } = await item("17/01");
    // The edit lands after the comparison has read 17/01 and after the feed position was taken.
    await adjust(next => { next.afterRead = { id, values: { title: "late" } }; });
    assert.deepEqual((await poll()).conflicts, []);
    const { revision } = await item("17/01");
    assert.deepEqual((await poll()).conflicts, [{ ref: "17/01", id, revision, deleted: false }]);
  }, { primed: false }) },
  { name: "209/03 task02 · A deleted linked item seen in the feed is a stop", run: () => conflictFixture(async ({ item, teammate, poll, docHome }) => {
    const { id } = await item("17/02");
    await teammate("17/02", {}, { deleted: true });
    const [conflict] = (await poll()).conflicts;
    assert.deepEqual({ ref: conflict.ref, id: conflict.id, deleted: conflict.deleted }, { ref: "17/02", id, deleted: true });
    assert.match(await readFile(path.join(docHome, "stories/02_story_packing/STORY.md"), "utf8"), /Decision lives here\./);
  }) },

  { name: "209/03 task03 E10 · Resync restores tracked values and leaves other board content alone", run: () => conflictFixture(async ({ item, teammate, poll, invoke, state, conflicts, halt }) => {
    await teammate("17/02", { status: "done", title: "renamed", comment: "Keep this", colour: "red" });
    await poll();
    const before = await item("17/02");
    const result = await invoke("work:resync-board", { ref: "17/02" });
    const after = await item("17/02");
    assert.deepEqual(result, { ref: "17/02", id: before.id, revision: before.revision + 1, resynced: true });
    assert.equal((await state()).writes.at(-1).expectedRevision, before.revision);
    assert.deepEqual([after.status, after.title, after.rank, after.parentId], ["in-progress", "packing", 2, (await item("17")).id]);
    assert.deepEqual([after.comment, after.colour], ["Keep this", "red"]);
    assert.deepEqual(await conflicts(), []);
    assert.equal(await halt("17"), null);
  }) },
  { name: "209/03 task03 E11 · A second edit during resync leaves the workflow stopped", run: () => conflictFixture(async ({ item, teammate, poll, invoke, adjust, conflicts }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    const { id } = await item("17/02");
    await adjust(next => { next.afterRead = { id, values: { title: "edited mid-resync" } }; });
    await assert.rejects(invoke("work:resync-board", { ref: "17/02" }), { code: "work-board-conflict" });
    assert.deepEqual(await conflicts(), [{ ref: "17/02", id, revision: (await item("17/02")).revision, deleted: false }]);
    assert.equal((await item("17/02")).title, "edited mid-resync");
  }) },
  { name: "209/03 task03 E12 · A deleted item is not recreated by resync", run: () => conflictFixture(async ({ teammate, poll, invoke, state, conflicts }) => {
    await teammate("17/02", {}, { deleted: true });
    await poll();
    const writes = (await state()).writes.length;
    await assert.rejects(invoke("work:resync-board", { ref: "17/02" }), error =>
      error.code === "work-board-conflict" && /deleted on the board/.test(error.message) && !/recycle bin/i.test(error.message) &&
      error.message.includes(resyncCommand));
    assert.equal((await state()).writes.length, writes);
    assert.equal((await conflicts())[0].deleted, true);
  }) },
  { name: "209/03 task03 · The workflow continues after a verified resync", run: () => conflictFixture(async ({ teammate, poll, invoke, halt }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    assert.equal((await halt("17")).act.stop, "board-conflict");
    await invoke("work:resync-board", { ref: "17/02" });
    assert.equal(await halt("17"), null);
    await invoke("work:status", { ref: "17/02", status: "in-review" });
  }) },
  ...[
    ["is applied", "revision 8 with AOF's values", null, "cleared"],
    ["is applied", "revision 8 with a different title", "wrong-values", "kept"],
    ["gets no reply", "revision 8 with AOF's values", "lose-reply", "cleared"],
    ["gets no reply", "revision 7 unchanged", "drop-write", "kept"],
  ].map(([write, readback, mode, outcome]) => ({
    name: `209/03 task03 [outline] a resync write that ${write} with a readback of ${readback} leaves the stop ${outcome}`,
    run: () => conflictFixture(async ({ teammate, poll, invoke, adjust, conflicts }) => {
      await teammate("17/02", { status: "done" });
      await poll();
      await adjust(next => { next.mode = mode; });
      const resync = invoke("work:resync-board", { ref: "17/02" });
      if (outcome === "cleared") assert.equal((await resync).resynced, true);
      else await assert.rejects(resync, { code: "work-board-conflict" });
      await adjust(next => { next.mode = null; });
      assert.equal((await conflicts()).length, outcome === "cleared" ? 0 : 1);
    }),
  })),
  { name: "209/03 task03 [outline] Resync refuses when there is nothing to recover", run: () => conflictFixture(async ({ invoke, state }) => {
    const writes = (await state()).writes.length;
    assert.deepEqual(await invoke("work:resync-board", { ref: "17/01" }), { ref: "17/01", id: (await state()).items.find(row => row.ref === "17/01").id, resynced: false, reason: "no-conflict" });
    assert.equal((await state()).writes.length, writes);
    await assert.rejects(invoke("work:resync-board", { ref: "99" }), { code: "ref-not-found" });
  }) },
  { name: "209/03 task03 [outline] Resync is a skip in local file mode", run: () => publicationFixture(async ({ invoke }) => {
    assert.deepEqual(await invoke("work:resync-board", { ref: "17" }), { ref: "17", resynced: false, skipped: "local-file-mode" });
  }, { boardMode: false }) },
);

workItemStoreTests.push(
  { name: "209/03 task00 · The armed observation polls the board without a pending edit", run: () => conflictFixture(async ({ teammate, context, conflicts }) => {
    const { setTimeout: sleep } = await import("node:timers/promises");
    const reports = [];
    const handle = resolveWorkItemStore((await context()).workspace).observe({ boardPollIntervalMs: 20, reportDegrade: (...args) => reports.push(args) });
    try {
      await teammate("17/02", { status: "done" });
      for (let tries = 0; tries < 100 && (await conflicts()).length === 0; tries++) await sleep(20);
      assert.equal((await conflicts())[0]?.ref, "17/02");
      assert.deepEqual(reports, []);
    } finally {
      await handle.dispose();
    }
  }) },
  { name: "209/03 task00 · A status change made while a poll reads the board is applied and is not a conflict", run: () => conflictFixture(async ({ adjust, poll, invoke, item, conflicts }) => {
    await adjust(next => { next.mode = "slow-feed"; });
    const polling = poll();
    await new Promise(resolve => setTimeout(resolve, 50));
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    await polling;
    await adjust(next => { next.mode = null; });
    assert.equal((await item("17/02")).status, "in-review");
    assert.deepEqual(await conflicts(), []);
    await poll();
    assert.deepEqual(await conflicts(), []);
  }) },
  { name: "209/03 task03 · The public CLI refuses the conflicted status change and resyncs the item", run: () => conflictFixture(async ({ teammate, poll, workspace }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
    const aof = (...args) => spawnSync(process.execPath, [cli, "work", ...args, "--json"], {
      cwd: workspace.projectRoot, encoding: "utf8", timeout: 30_000,
      env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") },
    });
    const refused = aof("status", "17/02", "in-review");
    assert.notEqual(refused.status, 0);
    assert.match(refused.stdout + refused.stderr, /work-board-conflict/);
    assert.match(refused.stdout + refused.stderr, /aof work board resync 17\/02/);
    const resynced = aof("resync-board", "17/02");
    assert.equal(resynced.status, 0, resynced.stderr);
    assert.equal(JSON.parse(resynced.stdout).resynced, true);
    assert.equal(aof("status", "17/02", "in-review").status, 0);
  }) },
);

workItemStoreTests.push(
  ...[
    [null, { ok: true, stage: "board", manifest: ".aof/boards/team.yaml" }, 0],
    ["probe-auth", { ok: false, stage: "sign-in", code: "azure-board-auth", status: 401 }, 1],
    ["probe-403", { ok: false, stage: "board", code: "azure-board-http", status: 403 }, 1],
  ].map(([mode, expected, exit]) => ({
    name: `209/04 [outline] board-access answers ${expected.stage} ${expected.ok ? "ok" : "failed"} and exits ${exit} when the probe ${mode ?? "passes"}`,
    run: () => publicationFixture(async ({ adjust, invoke, workspace }) => {
      await adjust(next => { next.mode = mode; });
      const result = await invoke("work:board-access", {});
      for (const [key, value] of Object.entries(expected)) assert.equal(result[key], value, key);
      assert.doesNotMatch(JSON.stringify(result), /eyJ0eXAi|Bearer eyJ/, "no credential in the answer");
      const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
      const spawned = spawnSync(process.execPath, [cli, "work", "board", "access", "--json"], {
        cwd: workspace.projectRoot, encoding: "utf8", timeout: 30_000,
        env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") },
      });
      assert.equal(spawned.status, exit, spawned.stderr);
      assert.equal(JSON.parse(spawned.stdout).stage, expected.stage);
      assert.doesNotMatch(spawned.stdout + spawned.stderr, /eyJ0eXAi/);
    }, { accessProbe: true }),
  })),
  { name: "209/04 [outline] board-access skips a definition that declares no access probe", run: () => publicationFixture(async ({ invoke }) => {
    assert.deepEqual(await invoke("work:board-access", {}), { ok: true, skipped: "no-access-probe", manifest: ".aof/boards/team.yaml" });
  }) },
  { name: "209/04 [outline] board-access fails at the definition, naming its key, when the manifest is invalid", run: () => publicationFixture(async ({ invoke, root }) => {
    const file = path.join(root, ".aof/boards/team.yaml");
    const manifest = JSON.parse(await readFile(file, "utf8"));
    delete manifest.operations;
    await writeFile(file, JSON.stringify(manifest));
    const result = await invoke("work:board-access", {});
    assert.equal(result.ok, false);
    assert.equal(result.stage, "definition");
    assert.equal(result.code, "work-board-definition-invalid");
    assert.match(result.message, /operations/);
  }) },
  { name: "209/04 [outline] board-access is a skip in local file mode", run: () => publicationFixture(async ({ invoke }) => {
    assert.deepEqual(await invoke("work:board-access", {}), { ok: true, skipped: "local-file-mode" });
  }, { boardMode: false }) },
);

// milestone 219 / story 00 — a board that cannot refuse a stale write is still guarded. `compare`
// is the conflict fixture over a board declaring `guard: compare`; on it 17/02 plays L-411.

// The interval the workspace's observation arms, caught at the timer it sets.
async function armedInterval(workspace, options = {}) {
  const { setTimeout: sleep } = await import("node:timers/promises");
  const intervals = [];
  const original = globalThis.setInterval;
  globalThis.setInterval = (handler, ms, ...rest) => { intervals.push(ms); return original(handler, ms, ...rest); };
  const handle = resolveWorkItemStore(workspace).observe({ ...options, reportDegrade() {} });
  try {
    for (let tries = 0; tries < 400 && intervals.length === 0; tries++) await sleep(5);
  } finally {
    globalThis.setInterval = original;
    await handle.dispose();
  }
  // The armed observation polls once at once; let that poll finish with the project it reads.
  await sleep(100);
  return intervals[0];
}

const declaring = edit => value => { edit(value); return value; };
const compare = (run, options = {}) => conflictFixture(run, { ...options, guard: "compare" });
const entryFor = async (journal, ref) => Object.values((await journal()).links).find(entry => entry.ref === ref);
const story02 = docHome => path.join(docHome, "stories/02_story_packing/STORY.md");

workItemStoreTests.push(
  { name: "219/00 task00 E1 · Existing definitions load as provider-guarded with the current interval", async run() {
    for (const board of ["azure", "alternate"]) {
      const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-definition-"));
      try {
        const selection = selectBoard(projectRoot, board);
        const workspace = { projectRoot, workDir: path.join(projectRoot, "wiki/work"), config: { work: { store: selection } } };
        const loaded = await loadBoardDefinition(workspace, selection.manifest);
        assert.deepEqual([loaded.definition.guard, loaded.definition.poll, loaded.definition.capabilities?.dryRun], [undefined, undefined, undefined], board);
        assert.equal(loaded.guard, "provider", board);
        assert.equal(await armedInterval(workspace), 5_000, board);
      } finally {
        await rm(projectRoot, { recursive: true, force: true, maxRetries: 5 });
      }
    }
  } },
  { name: "219/00 task00 E2 · A declared poll interval is the interval the observation arms", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, declaring(value => { value.guard = "compare"; value.poll = { intervalMs: 30_000 }; }));
    assert.equal(await armedInterval(fixture.workspace), 30_000);
  }) },
  { name: "219/00 task00 E3 · An unknown guard is refused", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, declaring(value => { value.guard = "optimistic"; }));
    await assert.rejects(resolveWorkItemStore(fixture.workspace).snapshot(), { code: "work-board-definition-invalid", message: /\/guard: / });
  }) },
  { name: "219/00 task00 E4 · A dry-run capability must name an export", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, declaring(value => { value.capabilities = { dryRun: "previewChanges" }; }));
    await assert.rejects(resolveWorkItemStore(fixture.workspace).snapshot(), { code: "work-board-definition-invalid", message: /dryRun.*previewChanges/ });
  }) },
  ...[
    ["absent", "none", 5_000],
    ["30000", "none", 30_000],
    ["30000", "50", 50],
  ].map(([declared, explicit, interval]) => ({
    name: `219/00 task00 [outline] declared ${declared}, explicit ${explicit}: the observation polls every ${interval} ms`,
    run: () => orchard(async workspace => {
      const fixture = await boardFixture(workspace, declaring(value => { if (declared !== "absent") value.poll = { intervalMs: Number(declared) }; }));
      assert.equal(await armedInterval(fixture.workspace, explicit === "none" ? {} : { boardPollIntervalMs: Number(explicit) }), interval);
    }),
  })),
  ...[
    ["guard: provider", value => { value.guard = "provider"; }, null],
    ["guard: compare", value => { value.guard = "compare"; }, null],
    ["poll.intervalMs: 0", value => { value.poll = { intervalMs: 0 }; }, /\/poll\/intervalMs: /],
    ['poll.intervalMs: "30s"', value => { value.poll = { intervalMs: "30s" }; }, /\/poll\/intervalMs: /],
    ["poll with a key other than intervalMs", value => { value.poll = { intervalMs: 30_000, every: "30s" }; }, /\/poll: /],
    ["capabilities.dryRun naming an exported function", value => { value.capabilities = { dryRun: "previewChanges" }; }, "dryRun"],
  ].map(([declaration, edit, outcome]) => ({
    name: `219/00 task00 [outline] a definition declaring ${declaration} is ${outcome instanceof RegExp ? "refused" : "loaded"}`,
    run: () => orchard(async workspace => {
      const fixture = await boardFixture(workspace, declaring(edit));
      await writeFile(path.join(fixture.boards, "team.mjs"), "\nexport function previewChanges({ changes }) { return { results: changes.map(() => ({ representable: true })) }; }\n", { flag: "a" });
      const store = resolveWorkItemStore(fixture.workspace);
      if (outcome instanceof RegExp) {
        await assert.rejects(store.snapshot(), { code: "work-board-definition-invalid", message: outcome });
        return;
      }
      assert.equal((await store.snapshot()).source, "board");
      const { dryRun } = await store.boardCapabilities();
      if (outcome === "dryRun") assert.deepEqual(await dryRun({ changes: [{}] }), { results: [{ representable: true }] });
      else assert.equal(dryRun, undefined);
    }),
  })),
  { name: "219/00 task00 · The published schema copy matches the package schema", async run() {
    const published = await readFile(new URL("../../../schemas/work-board.schema.json", import.meta.url), "utf8");
    assert.equal(await readFile(new URL("../src/store/work-board.schema.json", import.meta.url), "utf8"), published);
  } },

  { name: "219/00 task01 E5 · A tracked change seen before the write stops the workflow and nothing is written", run: () => compare(async ({ item, teammate, adjust, invoke, state, conflicts, docHome }) => {
    const before = await item("17/02");
    await teammate("17/02", { title: "retitled" }, { feed: false });
    await adjust(next => { next.logReads = true; next.calls = []; });
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error =>
      error.code === "work-board-conflict" && error.message.includes("17/02") &&
      error.message.includes(String(before.id)) && error.message.includes(`revision ${before.revision + 1}`));
    assert.deepEqual((await state()).calls, [{ op: "read", ids: [before.id], revisions: [before.revision + 1] }]);
    assert.deepEqual(await conflicts(), [{ ref: "17/02", id: before.id, revision: before.revision + 1, deleted: false }]);
    assert.match(await readFile(story02(docHome), "utf8"), /status: in-progress/);
  }) },
  { name: "219/00 task01 E6 · An untracked change is acknowledged and the write goes ahead once", run: () => compare(async ({ item, teammate, adjust, invoke, state, journal, docHome }) => {
    const before = await item("17/02");
    await teammate("17/02", { comment: "Looks good" }, { feed: false });
    await adjust(next => { next.logReads = true; next.calls = []; });
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    const read = { op: "read", ids: [before.id] };
    assert.deepEqual((await state()).calls, [
      { ...read, revisions: [before.revision + 1] }, { ...read, revisions: [before.revision + 1] },
      { op: "write", id: before.id }, { ...read, revisions: [before.revision + 2] },
    ]);
    assert.equal(Object.hasOwn((await state()).writes.at(-1), "expectedRevision"), false);
    const after = await item("17/02");
    assert.deepEqual([after.status, after.comment], ["in-review", "Looks good"]);
    const entry = await entryFor(journal, "17/02");
    assert.deepEqual([entry.revision, entry.acknowledged.status], [after.revision, "in-review"]);
    assert.match(await readFile(story02(docHome), "utf8"), /status: in-review/);
  }) },
  { name: "219/00 task01 E7 · A write is acknowledged only when its readback matches", run: () => compare(async ({ item, adjust, invoke, journal, docHome }) => {
    const before = await entryFor(journal, "17/02");
    await adjust(next => { next.mode = "wrong-values"; });
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), { code: "work-board-values-unverified" });
    const after = await entryFor(journal, "17/02");
    assert.deepEqual([after.revision, after.acknowledged], [before.revision, before.acknowledged]);
    assert.equal((await item("17/02")).title, "unexpected");
    assert.match(await readFile(story02(docHome), "utf8"), /status: in-progress/);
  }) },
  ...[
    ["revision 6", async () => {}, "writes once and acknowledges the verified readback"],
    ["revision 7 with a new title", ({ teammate }) => teammate("17/02", { title: "renamed" }, { feed: false }), "writes nothing and records a stop at revision 7"],
    ["revision 7 with only a comment", ({ teammate }) => teammate("17/02", { comment: "noted" }, { feed: false }), "acknowledges 7, reads again and writes once"],
    ["revision 7 with only a comment, then 8 on the second read", async ({ teammate, adjust, item }) => {
      await teammate("17/02", { comment: "noted" }, { feed: false });
      const { id } = await item("17/02");
      await adjust(next => { next.afterRead = { id, values: { comment: "noted again" } }; });
    }, "writes nothing more and reports the change pending after its one retry"],
    ["no answer from the board", ({ adjust }) => adjust(next => { next.mode = "read-timeout"; }), "writes nothing and reports work-board-readback-pending"],
    ["the item deleted", ({ teammate }) => teammate("17/02", {}, { deleted: true, feed: false }), "writes nothing and records a stop naming L-411 as deleted"],
  ].map(([found, arrange, action]) => ({
    name: `219/00 task01 [outline] a read before the write that finds ${found}: AOF ${action}`,
    run: () => compare(async fixture => {
      const { item, invoke, state, conflicts, journal } = fixture;
      const { id, revision } = await item("17/02");
      const writes = (await state()).writes.length;
      await arrange(fixture);
      const moving = invoke("work:status", { ref: "17/02", status: "in-review" });
      if (action.startsWith("writes once") || action.startsWith("acknowledges 7")) {
        await moving;
        assert.equal((await state()).writes.length - writes, 1);
        assert.equal((await entryFor(journal, "17/02")).revision, (await item("17/02")).revision);
        return;
      }
      if (action.includes("records a stop")) {
        await assert.rejects(moving, { code: "work-board-conflict" });
        const deleted = action.includes("deleted");
        assert.deepEqual(await conflicts(), [{ ref: "17/02", id, revision: deleted ? revision : revision + 1, deleted }]);
      } else {
        await assert.rejects(moving, action.includes("readback-pending")
          ? { code: "work-board-readback-pending" } : { code: "work-board-refused", message: /pending/ });
        assert.deepEqual(await conflicts(), []);
      }
      assert.equal((await state()).writes.length, writes, "nothing was written");
    }),
  })),
  { name: "219/00 task01 · A create on a compare board is still found again by its correlation key", run: () => publicationFixture(async ({ publish, adjust, state }) => {
    await adjust(next => { next.mode = "lose-create"; });
    const lost = await publish();
    assert.deepEqual([lost.published, lost.results[0].code], [false, "work-board-readback-pending"]);
    await adjust(next => { next.mode = null; });
    const retried = await publish();
    assert.equal(retried.published, true);
    const items = (await state()).items.filter(row => row.ref === "17");
    assert.equal(items.length, 1, "the board holds exactly one item for 17");
    assert.equal(retried.results[0].id, items[0].id);
    assert.equal((await state()).writes.length, 1, "the retry found the create by its key and sent no second one");
  }, { guard: "compare" }) },
  { name: "219/00 task01 · Resync on a compare board reads, writes without an expected revision and verifies", run: () => compare(async ({ item, teammate, poll, adjust, invoke, state, conflicts }) => {
    await teammate("17/02", { status: "done" });
    await poll();
    const before = await item("17/02");
    await adjust(next => { next.logReads = true; next.calls = []; next.mode = "wrong-values"; });
    await assert.rejects(invoke("work:resync-board", { ref: "17/02" }), { code: "work-board-conflict" });
    assert.equal((await conflicts()).length, 1, "a readback without AOF's values leaves the stop");
    await adjust(next => { next.calls = []; next.mode = null; });
    const read = (await item("17/02")).revision;
    const result = await invoke("work:resync-board", { ref: "17/02" });
    assert.deepEqual(result, { ref: "17/02", id: before.id, revision: read + 1, resynced: true });
    assert.deepEqual((await state()).calls, [
      { op: "read", ids: [before.id], revisions: [read] }, { op: "write", id: before.id }, { op: "read", ids: [before.id], revisions: [read + 1] },
    ]);
    assert.deepEqual(await conflicts(), []);
  }) },
  { name: "219/00 task01 · The read before the write happens inside the journal's write claim", run: () => compare(async ({ adjust, state, invoke, poll, item, journal, conflicts }) => {
    const { setTimeout: sleep } = await import("node:timers/promises");
    await adjust(next => { next.mode = "slow-read"; next.logReads = true; next.calls = []; });
    const moving = invoke("work:status", { ref: "17/02", status: "in-review" });
    for (let tries = 0; tries < 400 && (await state()).calls.length === 0; tries++) await sleep(5);
    assert.equal((await state()).calls[0]?.op, "slow-read", "the status change is reading the board");
    const cursors = (await state()).feedCursors.length;
    await assert.rejects(poll(), { code: "work-board-busy" });
    assert.equal((await state()).feedCursors.length, cursors + 1, "the poll read the board without the claim");
    await moving;
    await adjust(next => { next.mode = null; });
    assert.deepEqual((await poll()).conflicts, [], "classified once the status change released the claim");
    assert.equal((await entryFor(journal, "17/02")).revision, (await item("17/02")).revision);
    assert.deepEqual(await conflicts(), []);
  }) },

  { name: "219/00 task02 E8 · A teammate's edit inside the write window is latched although the values match", run: () => compare(async ({ item, adjust, invoke, poll, docHome }) => {
    const before = await item("17/02");
    await adjust(next => { next.afterRead = { id: before.id, values: { status: "done" } }; });
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    const written = await item("17/02");
    assert.deepEqual([written.revision, written.status], [before.revision + 2, "in-review"], "AOF's verified write overwrote the edit");
    assert.deepEqual((await poll()).conflicts, [{ ref: "17/02", id: before.id, revision: before.revision + 1, deleted: false }]);
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "done" }), { code: "work-board-conflict" });
    assert.match(await readFile(story02(docHome), "utf8"), /status: in-review/);
  }) },
  { name: "219/00 task02 E9 · AOF's own write seen in the feed is not a teammate's edit", run: () => compare(async ({ item, invoke, poll, state }) => {
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    const { id, revision } = await item("17/02");
    assert.ok((await state()).events.some(event => event.id === id && event.revision === revision && !event.foreign));
    assert.deepEqual((await poll()).conflicts, []);
  }) },
  { name: "219/00 task02 E10 · A teammate's later edit to the value AOF intends is acknowledged, as on Azure", run: () => compare(async ({ item, teammate, invoke, poll, journal }) => {
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    await teammate("17/02", { status: "in-review" });
    assert.deepEqual((await poll()).conflicts, []);
    assert.equal((await entryFor(journal, "17/02")).revision, (await item("17/02")).revision);
  }) },
  ...[
    [7, "another identity", "AOF's values", true],
    [7, "AOF", "AOF's values", false],
    [9, "another identity", "AOF's values", false],
    [9, "another identity", "a different title", true],
    [9, "AOF", "a different title", true],
    [6, "another identity", "AOF's values", false],
  ].map(([revision, actor, values, recorded]) => ({
    name: `219/00 task02 [outline] a change at revision ${revision} by ${actor}, with the board showing ${values}, is ${recorded ? "recorded" : "not recorded"}`,
    run: () => compare(async ({ item, adjust, teammate, invoke, poll }) => {
      const read = await item("17/02");
      const foreign = actor === "another identity";
      // AOF reads at `read` (6); an edit lands at 7 before its write is acknowledged at 8.
      await adjust(next => { next.afterRead = { id: read.id, values: { status: "done" }, foreign: revision === 7 && foreign }; });
      await invoke("work:status", { ref: "17/02", status: "in-review" });
      assert.equal((await item("17/02")).revision, read.revision + 2);
      if (revision === 9) await teammate("17/02", values === "AOF's values" ? { comment: "later" } : { title: "renamed" }, { foreign });
      if (revision === 6) await adjust(next => { next.events.push({ seq: next.events.at(-1).seq + 1, id: read.id, revision: read.revision, foreign }); });
      assert.equal((await poll()).conflicts.length, recorded ? 1 : 0);
    }),
  })),
  { name: "219/00 task02 · A foreign change on a provider-guarded board changes nothing", run: () => conflictFixture(async ({ item, invoke, teammate, poll, journal }) => {
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    await teammate("17/02", { comment: "seen" }, { foreign: true });
    const { revision } = await item("17/02");
    assert.deepEqual((await poll()).conflicts, []);
    const entry = await entryFor(journal, "17/02");
    assert.equal(entry.revision, revision);
    assert.equal(entry.writeWindows, undefined, "a provider board keeps no write window");
  }) },
  { name: "219/00 task02 · An overwritten edit is still caught after a restart", run: () => compare(async ({ item, adjust, invoke, poll, journal }) => {
    const before = await item("17/02");
    await adjust(next => { next.afterRead = { id: before.id, values: { title: "teammate's" } }; });
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    assert.deepEqual((await entryFor(journal, "17/02")).writeWindows, [{ from: before.revision, to: before.revision + 2 }], "the window is durable");
    // `poll` loads the workspace afresh, as the restarted daemon does.
    assert.deepEqual((await poll()).conflicts, [{ ref: "17/02", id: before.id, revision: before.revision + 1, deleted: false }]);
  }) },

  { name: "219/00 task03 E11 · A provider-guarded status change sends one guarded write and no read before it", run: () => conflictFixture(async ({ item, adjust, invoke, state, journal }) => {
    const before = await item("17/02");
    await adjust(next => { next.logReads = true; next.calls = []; });
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    assert.deepEqual((await state()).calls, [
      { op: "write", id: before.id, expectedRevision: before.revision },
      { op: "read", ids: [before.id], revisions: [before.revision + 1] },
    ]);
    assert.equal((await entryFor(journal, "17/02")).revision, before.revision + 1);
  }) },
  { name: "219/00 task03 E12 · A deleted item's message names the board, not a provider", run: () => compare(async ({ item, teammate, invoke, state }) => {
    const { id } = await item("17/02");
    await teammate("17/02", {}, { deleted: true, feed: false });
    const writes = (await state()).writes.length;
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error => {
      assert.equal(error.code, "work-board-conflict");
      assert.equal(error.message, `Board item ${id} linked to 17/02 was deleted on the board. Restore it there before running "${resyncCommand}".`);
      return true;
    });
    assert.equal((await state()).writes.length, writes);
  }) },
  ...[
    ["compare", "a status change for 17/02", ({ invoke }) => invoke("work:status", { ref: "17/02", status: "in-review" })],
    ["provider", "a status change for 17/02", ({ invoke }) => invoke("work:status", { ref: "17/02", status: "in-review" })],
    ["compare", `"${resyncCommand}"`, ({ invoke }) => invoke("work:resync-board", { ref: "17/02" })],
    ["provider", "a reindex that moves 17/02", ({ invoke }) => invoke("work:insert-milestone", { slug: "new-driver", at: "17", yes: true })],
  ].map(([guard, door, enter]) => ({
    name: `219/00 task03 [outline] ${door} on a ${guard} board names the deleted item the same way`,
    run: () => conflictFixture(async fixture => {
      await fixture.teammate("17/02", {}, { deleted: true });
      await fixture.poll();
      await assert.rejects(enter(fixture), error =>
        error.code === "work-board-conflict" && /linked to 17\/02 was deleted on the board/.test(error.message) &&
        error.message.includes(resyncCommand) && !/recycle bin/i.test(error.message));
    }, guard === "compare" ? { guard } : {}),
  })),
);

// milestone 219 / story 02 — an operator can move an existing stream onto the selected board.
// `streamFixture` lays out a stream beside the publication fixture's milestone 17 (orchard): each
// spec row is `[ref, type, slug, { depends, status, archived }]`, a backlog row has a slug ref,
// and a stream without 17 removes it. The board maps every type the stream uses except `unmapped`.
const RECORD_DOCS = { milestone: "SPEC.md", story: "STORY.md", chore: "CHORE.md", spike: "SPIKE.md" };
const GOVERNED = Object.fromEntries(["not-started", "in-progress", "blocked", "in-review", "done"].map(status => [status, status]));
const E1_STREAM = [
  ["16", "milestone", "harvest"], ["17", "milestone", "orchard"],
  ["17/00", "story", "sorting"], ["17/01", "story", "packing", { depends: ["00"] }],
  ["18", "chore", "crates", { depends: ["17"] }], ["dark-mode", "chore", "dark-mode"],
];

function recordDoc(type, number, slug, { parent, status = "in-progress", depends = [] } = {}) {
  return [
    "---", `type: ${type}`, ...(number == null ? [] : [`number: ${number}`]), `slug: ${slug}`,
    ...(parent == null ? [] : [`parent: ${parent}`]),
    `status: ${status}`, `title: "${slug}"`, `depends: [${depends.join(", ")}]`, "schema: 1",
    "created: 2026-12-04", "updated: 2026-12-04", "---", "", "Decision lives here.", "",
  ].join("\n");
}

async function streamFixture(run, { stream = E1_STREAM, unmapped = [], states = {}, dryRun = false } = {}) {
  return publicationFixture(async fixture => {
    const { workspace, docHome, root } = fixture;
    const homes = new Map();
    if (!stream.some(([ref]) => ref === "17")) await rm(docHome, { recursive: true, force: true });
    for (const [ref, type, slug, options = {}] of stream) {
      const [top, child] = ref.split("/");
      const backlog = !/^\d+$/.test(top);
      const dir = child != null ? path.join(homes.get(top), "stories", `${child}_${type}_${slug}`)
        : backlog ? path.join(workspace.workDir, "backlog", `${type}_${slug}`)
          : path.join(workspace.workDir, options.archived ? "archive" : "", `${top}_${type}_${slug}`);
      homes.set(ref, dir);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, RECORD_DOCS[type]), recordDoc(type, backlog ? null : child ?? top, slug, {
        parent: child == null ? undefined : top, status: options.status ?? (backlog ? "not-started" : "in-progress"), depends: options.depends,
      }));
    }
    const manifestFile = path.join(root, ".aof/boards/team.yaml");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    const types = [...new Set([...stream.map(([, type]) => type), "milestone", "story", "chore"])].filter(type => !unmapped.includes(type));
    manifest.mappings.types = Object.fromEntries(types.map(type => [type, type]));
    manifest.mappings.states = Object.fromEntries(types.map(type => [type, states[type] ?? GOVERNED]));
    if (dryRun) manifest.capabilities = { ...manifest.capabilities, dryRun: "preview" };
    await writeFile(manifestFile, JSON.stringify(manifest));
    const publishStream = (input = {}) => fixture.invoke("work:board-publish-stream", input);
    const order = result => result.rows.map(row => row.ref);
    const row = (result, ref) => result.rows.find(candidate => candidate.ref === ref);
    const boardItem = async ref => (await fixture.state()).items.find(item => item.ref === ref);
    const boardFiles = async () => {
      const { readdir } = await import("node:fs/promises");
      const found = [];
      const walk = async dir => {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
          if (entry.isDirectory()) await walk(path.join(dir, entry.name));
          else if (entry.name === ".aof-board-key") found.push(path.relative(workspace.workDir, dir));
        }
      };
      await walk(workspace.workDir);
      return found.sort();
    };
    const journal = async () => {
      const { readdir } = await import("node:fs/promises");
      const dir = path.join(root, ".aof/board-state");
      const name = (await readdir(dir).catch(() => [])).find(file => file.endsWith(".json"));
      return name == null ? null : JSON.parse(await readFile(path.join(dir, name), "utf8"));
    };
    const entryOf = async ref => Object.values((await journal())?.links ?? {}).find(entry => entry.ref === ref);
    const store = async () => resolveWorkItemStore((await fixture.context()).workspace);
    const teammate = (ref, values) => fixture.adjust(next => {
      const target = next.items.find(item => item.ref === ref);
      Object.assign(target, values, { revision: target.revision + 1 });
      (next.events ??= []).push({ seq: (next.events.at(-1)?.seq ?? 0) + 1, id: target.id, revision: target.revision, foreign: true });
    });
    await run({ ...fixture, homes, publishStream, order, row, boardItem, boardFiles, journal, entryOf, store, teammate });
  });
}

workItemStoreTests.push(
  { name: "219/02 task00 E1 · Every live and backlog item is listed in publication order with its relations", run: () => streamFixture(async ({ publishStream, order, row, state, journal, boardFiles }) => {
    const plan = await publishStream({ dryRun: true });
    assert.deepEqual(order(plan), ["16", "17", "17/00", "17/01", "18", "dark-mode"]);
    assert.deepEqual(plan.rows.map(candidate => candidate.action), Array(6).fill("create"));
    assert.deepEqual([row(plan, "17/01").parent, row(plan, "17/01").depends], ["17", ["17/00"]]);
    assert.deepEqual([row(plan, "18").parent, row(plan, "18").depends], [null, ["17"]]);
    assert.deepEqual(plan.unrepresentable, []);
    assert.deepEqual((await state()).writes, [], "the board receives reads only");
    assert.equal(await journal(), null, "the publication journal is unchanged");
    assert.deepEqual(await boardFiles(), [], "no board key is written");
  }) },
  { name: "219/02 task00 E2 · An item published at its refinement close is listed as a verify", run: () => streamFixture(async ({ publish, publishStream, row }) => {
    assert.equal((await publish("17")).published, true);
    const plan = await publishStream({ dryRun: true });
    assert.deepEqual([row(plan, "17").action, row(plan, "17").id], ["verify", 410]);
    assert.equal(row(plan, "17/00").action, "create");
  }) },
  { name: "219/02 task00 E3 · A dependency is published before its dependent, whatever the stream order", run: () => streamFixture(async ({ publishStream, order }) => {
    const listed = order(await publishStream({ dryRun: true }));
    assert.deepEqual(listed, ["19", "16", "17", "17/00", "17/01", "18", "dark-mode"]);
  }, { stream: [["16", "milestone", "harvest", { depends: ["19"] }], ...E1_STREAM.slice(1, 5), ["19", "milestone", "cellar"], E1_STREAM[5]] }) },
  ...[
    ["has no board key and no board item", async () => {}, "create"],
    ["has a board key, and the board holds an item with that key the journal has no ID for", async ({ homes, adjust }) => {
      const key = "4b2c6a3e-0d6f-4f7e-9a51-2c0e1b7d9f10";
      await writeFile(path.join(homes.get("17"), ".aof-board-key"), key + "\n");
      await adjust(next => { next.items.push({ id: 499, revision: 7, key, ref: "17", type: "milestone", title: "orchard", status: "in-progress" }); });
    }, "link"],
    ["is linked and acknowledged", async ({ publish }) => { await publish("17"); }, "verify"],
    ["is linked and has a stop recorded", async ({ publish, teammate, store }) => {
      await publish("17");
      await teammate("17", { title: "renamed" });
      await (await store()).pollChanges();
    }, "blocked"],
  ].map(([given, arrange, action]) => ({
    name: `219/02 task00 [outline] item 17 that ${given} is listed as ${action}`,
    run: () => streamFixture(async fixture => {
      await arrange(fixture);
      const planned = fixture.row(await fixture.publishStream({ dryRun: true }), "17");
      assert.equal(planned.action, action);
      if (action === "link") assert.equal(planned.id, 499);
    }),
  })),
  ...[
    ["16, 17, 17/00", [["16", "milestone", "harvest"], ["17", "milestone", "orchard"], ["17/00", "story", "sorting"]], ["16", "17", "17/00"]],
    ["16 depending on 17, 17", [["16", "milestone", "harvest", { depends: ["17"] }], ["17", "milestone", "orchard"]], ["17", "16"]],
    ["17/01 depending on 17/00, 17/00, 17", [["17", "milestone", "orchard"], ["17/00", "story", "sorting"], ["17/01", "story", "packing", { depends: ["00"] }]], ["17", "17/00", "17/01"]],
    ["backlog dark-mode, 16", [["16", "milestone", "harvest"], ["dark-mode", "chore", "dark-mode"]], ["16", "dark-mode"]],
    ["16 depending on 17, 17 depending on 16", [["16", "milestone", "harvest", { depends: ["17"] }], ["17", "milestone", "orchard", { depends: ["16"] }]], null],
  ].map(([items, stream, expected]) => ({
    name: `219/02 task00 [outline] a stream holding ${items} is ordered ${expected ? expected.join(", ") : "nowhere: the cycle is refused"}`,
    run: () => streamFixture(async ({ publishStream, order }) => {
      if (expected) return assert.deepEqual(order(await publishStream({ dryRun: true })), expected);
      await assert.rejects(publishStream({ dryRun: true }), error =>
        error.code === "work-board-dependency-cycle" && /16/.test(error.message) && /17/.test(error.message));
    }, { stream }),
  })),
  ...[
    ["--dry-run", "local file mode"],
    ["", "local file mode"],
  ].map(([flags, mode]) => ({
    name: `219/02 task00 [outline] "aof work publish-stream ${flags}" in ${mode} answers a skip and writes nothing`,
    run: () => publicationFixture(async ({ workspace, state }) => {
      const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
      const answer = spawnSync(process.execPath, [cli, "work", "board", "publish", ...(flags ? [flags] : []), "--json"], {
        cwd: workspace.projectRoot, encoding: "utf8", timeout: 30_000,
        env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") },
      });
      assert.equal(answer.status, 0, answer.stderr);
      const result = JSON.parse(answer.stdout);
      assert.deepEqual([result.skipped, result.dryRun, result.rows], ["local-file-mode", flags === "--dry-run", []]);
      assert.deepEqual((await state()).writes, []);
    }, { boardMode: false }),
  })),
  { name: '219/02 task00 [outline] "aof work publish-stream --json" in board mode answers one JSON row per item with its action and outcome', run: () => streamFixture(async ({ workspace }) => {
    const cli = fileURLToPath(new URL("../../core/bin/aof.mjs", import.meta.url));
    const answer = spawnSync(process.execPath, [cli, "work", "board", "publish", "--json"], {
      cwd: workspace.projectRoot, encoding: "utf8", timeout: 30_000,
      env: { ...process.env, AOF_GLOBAL_HOME: path.join(workspace.projectRoot, "home") },
    });
    assert.equal(answer.status, 0, answer.stderr);
    const result = JSON.parse(answer.stdout);
    assert.equal(result.published, true);
    assert.deepEqual(result.rows.map(row => [row.ref, row.action, row.outcome]),
      ["16", "17", "17/00", "17/01", "18", "dark-mode"].map(ref => [ref, "create", "verified"]));
  }) },

  { name: "219/02 task01 E4 · An unmapped type refuses the whole run before any write", run: () => streamFixture(async ({ publishStream, state, journal, boardFiles }) => {
    const plan = await publishStream({ dryRun: true });
    assert.deepEqual(plan.unrepresentable.map(gap => [gap.ref, gap.reason]), [["18", "type"]]);
    await assert.rejects(publishStream(), error => error.code === "work-board-unrepresentable" && /\b18\b/.test(error.message));
    assert.deepEqual((await state()).writes, []);
    assert.equal(await journal(), null);
    assert.deepEqual(await boardFiles(), []);
  }, { stream: [...E1_STREAM.slice(0, 4), ["18", "spike", "crates"], E1_STREAM[5]], unmapped: ["spike"] }) },
  { name: "219/02 task01 E5 · A dependency on an archived item is left off and listed", run: () => streamFixture(async ({ publishStream, row, boardItem, entryOf, homes }) => {
    assert.deepEqual(row(await publishStream({ dryRun: true }), "17").leftOff, [{ ref: "12", reason: "12 is archived" }]);
    const result = await publishStream();
    assert.equal(result.published, true);
    assert.deepEqual(row(result, "17").leftOff, [{ ref: "12", reason: "12 is archived" }]);
    assert.deepEqual((await boardItem("17")).dependsIds, []);
    assert.deepEqual((await entryOf("17")).leftOff, ["12"]);
    assert.match(await readFile(path.join(homes.get("17"), "SPEC.md"), "utf8"), /depends: \[12\]/);
  }, { stream: [["12", "milestone", "cellar", { archived: true }], ["16", "milestone", "harvest"], ["17", "milestone", "orchard", { depends: ["12"] }], ["dark-mode", "chore", "dark-mode"]] }) },
  // A story's bare `depends:` names a sibling, so no local story can name a milestone; the board's
  // refusal is exercised on what Linear also cannot carry, a chore (an issue) on a milestone (a project).
  { name: "219/02 task01 E6 · A dependency the board's own dry run refuses is left off and listed", run: () => streamFixture(async ({ publishStream, row, boardItem }) => {
    const reason = "an issue cannot depend on a project";
    assert.deepEqual(row(await publishStream({ dryRun: true }), "18").leftOff, [{ ref: "17", reason }]);
    const result = await publishStream();
    assert.equal(result.published, true);
    assert.deepEqual(row(result, "18").leftOff, [{ ref: "17", reason }]);
    assert.deepEqual((await boardItem("18")).dependsIds, []);
    assert.deepEqual((await boardItem("17/01")).dependsIds, [(await boardItem("17/00")).id], "a relation the board carries is kept");
  }, { dryRun: true }) },
  ...[
    ["a type the definition does not map", { stream: [...E1_STREAM.slice(0, 4), ["18", "spike", "crates"]], unmapped: ["spike"] }, ["refused", "18", "type"]],
    ["a status the definition does not map for its type", { stream: [...E1_STREAM.slice(0, 4), ["18", "chore", "crates", { status: "blocked" }]], states: { chore: { "in-progress": "Doing", "not-started": "Todo" } } }, ["refused", "18", "status"]],
    ["a dependency on an archived item", { stream: [["12", "milestone", "cellar", { archived: true }], ["17", "milestone", "orchard"], ["18", "chore", "crates", { depends: ["12"] }]] }, ["left off", "18", "12"]],
    ["a dependency on a ref nothing in the stream holds", { stream: [["17", "milestone", "orchard"], ["18", "chore", "crates", { depends: ["99"] }]] }, ["left off", "18", "99"]],
    ["a relation the board's dryRun says it cannot carry", { dryRun: true }, ["left off", "18", "17"]],
    ["a definition with no dryRun and only mapped types and statuses", {}, ["published"]],
  ].map(([gap, options, [answer, ref, detail]]) => ({
    name: `219/02 task01 [outline] a stream holding ${gap}: the run ${answer === "refused" ? "is refused before any write" : answer === "left off" ? "publishes the item and lists it as left off" : "publishes every item"}`,
    run: () => streamFixture(async ({ publishStream, row, state, journal }) => {
      if (answer === "refused") {
        await assert.rejects(publishStream(), error => error.code === "work-board-unrepresentable" &&
          error.detail.unrepresentable.some(found => found.ref === ref && found.reason === detail) &&
          error.message.includes(ref) && (detail !== "status" || error.message.includes("blocked")));
        assert.deepEqual((await state()).writes, []);
        assert.equal(await journal(), null);
        return;
      }
      const result = await publishStream();
      assert.equal(result.published, true);
      if (answer === "left off") assert.deepEqual(row(result, ref).leftOff.map(off => off.ref), [detail]);
      else assert.ok(result.rows.every(candidate => candidate.outcome === "verified" && candidate.leftOff.length === 0));
    }, options),
  })),
  { name: "219/02 task01 · A left-off dependency stays off when the item is next written", run: () => streamFixture(async ({ publishStream, invoke, teammate, store, state, boardItem }) => {
    assert.equal((await publishStream()).published, true);
    await invoke("work:status", { ref: "17", status: "in-review" });
    await teammate("17", { title: "renamed" });
    await (await store()).pollChanges();
    assert.equal((await invoke("work:resync-board", { ref: "17" })).resynced, true);
    const writes = (await state()).writes.filter(change => change.ref === "17");
    assert.equal(writes.length, 3, "create, status and resync");
    assert.ok(writes.every(change => change.dependsIds.length === 0), "no write adds a relation for 12");
    assert.deepEqual([(await boardItem("17")).status, (await boardItem("17")).title], ["in-review", "orchard"]);
  }, { stream: [["12", "milestone", "cellar", { archived: true }], ["17", "milestone", "orchard", { depends: ["12"] }]] }) },

  { name: "219/02 task02 E7 · A run interrupted after a create resumes from the journal", run: () => streamFixture(async ({ publishStream, row, order, adjust, state }) => {
    await adjust(next => { next.mode = "lose-create"; next.modeRef = "17/00"; });
    const stopped = await publishStream();
    assert.equal(stopped.published, false);
    assert.deepEqual(order(stopped), ["16", "17", "17/00"], "the run stops at the item it cannot verify");
    assert.equal(row(stopped, "17/00").code, "work-board-readback-pending");
    await adjust(next => { next.mode = null; next.modeRef = null; });
    const resumed = await publishStream();
    assert.equal(resumed.published, true);
    assert.deepEqual([row(resumed, "17/00").action, row(resumed, "17/00").outcome], ["link", "verified"]);
    const refs = (await state()).items.map(item => item.ref).sort();
    assert.deepEqual(refs, ["16", "17", "17/00", "17/01", "18", "dark-mode"], "exactly one board item for each ref");
  }) },
  { name: "219/02 task02 E8 · A repeated complete run creates nothing", run: () => streamFixture(async ({ publishStream, state }) => {
    assert.equal((await publishStream()).published, true);
    const writes = (await state()).writes.length;
    const again = await publishStream();
    assert.equal(again.published, true);
    assert.deepEqual(again.rows.map(row => [row.action, row.outcome]), Array(6).fill(["verify", "verified"]));
    assert.deepEqual(again.newlyPublished, [], "nothing published anew");
    assert.equal((await state()).writes.length, writes, "no create is sent");
  }) },
  { name: "219/02 task02 E9 · A recorded stop halts the run at that item", run: () => streamFixture(async ({ publishStream, teammate, store, state, order, row }) => {
    await publishStream({ dryRun: false });
    await teammate("17", { title: "renamed" });
    await (await store()).pollChanges();
    const writes = (await state()).writes.length;
    const result = await publishStream();
    assert.equal(result.published, false);
    assert.deepEqual(order(result), ["16", "17"]);
    assert.equal(row(result, "17").code, "work-board-conflict");
    assert.equal(row(result, "17").resync, "aof work board resync 17");
    assert.equal((await state()).writes.length, writes, "none of the items after 17 is published");
  }) },
  ...[
    ["the board answers nothing to the create", "lose-create", async () => {}, "link"],
    ["the readback shows a different title", "wrong-values", ({ adjust }) => adjust(next => { next.items.find(item => item.ref === "17/00").title = "sorting"; }), "verify"],
    ["the board refuses the create as unauthorised", "refuse-create", async () => {}, "create"],
  ].map(([event, mode, recover, action]) => ({
    name: `219/02 task02 [outline] the run reaches 17/00 and ${event}; the next run publishes it and the items after it`,
    run: () => streamFixture(async fixture => {
      const { publishStream, adjust, row, state } = fixture;
      await adjust(next => { next.mode = mode; next.modeRef = "17/00"; });
      const stopped = await publishStream();
      assert.equal(stopped.published, false);
      assert.equal(row(stopped, "17/00").outcome, "pending");
      assert.equal(row(stopped, "17/01"), undefined);
      await adjust(next => { next.mode = null; next.modeRef = null; });
      await recover(fixture);
      const resumed = await publishStream();
      assert.equal(resumed.published, true);
      assert.deepEqual([row(resumed, "17/00").action, row(resumed, "17/00").outcome], [action, "verified"]);
      assert.equal((await state()).items.filter(item => item.ref === "17/00").length, 1);
    }),
  })),
  { name: "219/02 task02 · Publication runs inside the journal's write claim", run: () => streamFixture(async ({ publishStream, publish, invoke, adjust, state, entryOf, homes }) => {
    const { setTimeout: sleep } = await import("node:timers/promises");
    assert.equal((await publish("16")).published, true);
    await adjust(next => { next.mode = "slow-create"; });
    const running = publishStream();
    for (let tries = 0; tries < 400 && (await entryOf("17"))?.pending == null; tries++) await sleep(10);
    assert.ok((await entryOf("17"))?.pending, "publication holds the claim while 17's create is in flight");
    const writes16 = (await state()).writes.filter(change => change.ref === "16").length;
    await assert.rejects(invoke("work:status", { ref: "16", status: "in-review" }), { code: "work-board-busy" });
    await adjust(next => { next.mode = null; });
    assert.equal((await running).published, true);
    assert.equal((await state()).writes.filter(change => change.ref === "16").length, writes16, "nothing is written twice for 16");
    assert.match(await readFile(path.join(homes.get("16"), "SPEC.md"), "utf8"), /status: in-progress/);
  }) },

  { name: "219/02 task03 E10 · Promoting a published backlog item updates the same board item", run: () => streamFixture(async ({ publishStream, invoke, boardItem, entryOf }) => {
    assert.equal((await publishStream()).published, true);
    const backlog = await boardItem("dark-mode");
    assert.deepEqual([backlog.membership, backlog.rank], ["backlog", null]);
    const promoted = await invoke("work:promote", { slug: "dark-mode" });
    assert.equal(promoted.created.ref, "19");
    const item = await boardItem("19");
    assert.deepEqual([item.id, item.membership, item.rank], [backlog.id, "active", 19]);
    assert.equal((await entryOf("19")).revision, item.revision, "verified");
  }) },
  { name: "219/02 task03 E11 · Promoting into the middle of the stream updates every moved item", run: () => streamFixture(async ({ publishStream, invoke, state, journal }) => {
    assert.equal((await publishStream()).published, true);
    const before = new Map((await state()).items.map(item => [item.ref, item.id]));
    await invoke("work:promote", { slug: "dark-mode", at: "17", yes: true });
    const after = new Map((await state()).items.map(item => [item.ref, item]));
    for (const [from, to] of [["dark-mode", "17"], ["17", "18"], ["17/00", "18/00"], ["17/01", "18/01"], ["18", "19"]]) {
      assert.equal(after.get(to)?.id, before.get(from), `${from} became ${to} on the same board item`);
    }
    assert.deepEqual(["16", "17", "18", "19"].map(ref => after.get(ref).rank), [16, 17, 18, 19]);
    assert.equal(after.get("17").membership, "active");
    const links = Object.values((await journal()).links);
    assert.ok(links.every(entry => entry.pending == null && entry.revision === after.get(entry.ref).revision), "every moved item is verified");
  }) },
  ...[
    ["was never published", "promoted locally with no board write"],
    ["is published and acknowledged", "promoted, its board item verified"],
    ["is published and has a stop recorded", "refused with work-board-conflict"],
    ["is published and its board update fails", "promoted locally, naming work-board-placement-pending"],
  ].map(([given, answer]) => ({
    name: `219/02 task03 [outline] backlog item dark-mode that ${given} is ${answer}`,
    run: () => streamFixture(async ({ publishStream, invoke, adjust, teammate, store, state, boardItem, workspace }) => {
      if (given !== "was never published") assert.equal((await publishStream()).published, true);
      if (given.includes("stop")) {
        await teammate("dark-mode", { title: "renamed" });
        await (await store()).pollChanges();
      }
      if (given.includes("fails")) await adjust(next => { next.mode = "lose-status"; });
      const writes = (await state()).writes.length;
      const promoting = invoke("work:promote", { slug: "dark-mode" });
      const promotedHome = path.join(workspace.workDir, "19_chore_dark-mode");
      const { existsSync } = await import("node:fs");
      if (given === "was never published") {
        assert.equal((await promoting).created.ref, "19");
        assert.equal((await state()).writes.length, writes);
      } else if (given.includes("acknowledged")) {
        await promoting;
        assert.deepEqual([(await boardItem("19")).membership, (await boardItem("19")).rank], ["active", 19]);
      } else if (given.includes("stop")) {
        await assert.rejects(promoting, { code: "work-board-conflict" });
        assert.equal(existsSync(promotedHome), false, "nothing moves");
        assert.equal((await state()).writes.length, writes);
      } else {
        await assert.rejects(promoting, error => error.code === "work-board-placement-pending" && error.detail.created.ref === "19");
        assert.equal(existsSync(promotedHome), true, "promoted locally");
      }
    }),
  })),
  { name: "219/02 task03 · A promoted item's board update is recovered by the next stream publication", run: () => streamFixture(async ({ publishStream, invoke, adjust, state, row, boardItem }) => {
    assert.equal((await publishStream()).published, true);
    const id = (await boardItem("dark-mode")).id;
    await adjust(next => { next.mode = "lose-status"; });
    await assert.rejects(invoke("work:promote", { slug: "dark-mode" }), { code: "work-board-placement-pending" });
    await adjust(next => { next.mode = null; });
    const recovered = await publishStream();
    assert.equal(recovered.published, true);
    assert.equal(row(recovered, "19").outcome, "verified");
    const items = (await state()).items.filter(item => item.id === id);
    assert.deepEqual(items.map(item => [item.ref, item.membership, item.rank]), [["19", "active", 19]]);
    assert.equal((await state()).items.length, 6, "no second item is created");
  }) },
);

// milestone 219 / story 04 — a definition may declare that only control nodes reach its board.
workItemStoreTests.push(
  { name: "219/04 task00 E1 · A control-only definition loads and reads as control", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, declaring(value => { value.access = "control"; }));
    assert.equal(await boardAccess(fixture.workspace), "control");
    assert.equal((await loadBoardDefinition(fixture.workspace, selection.manifest)).access, "control");
  }) },
  { name: "219/04 task00 E2 · Existing definitions stay reachable from any node", async run() {
    for (const board of ["azure", "alternate"]) {
      const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-access-"));
      try {
        const store = selectBoard(projectRoot, board);
        assert.equal(await boardAccess({ projectRoot, workDir: path.join(projectRoot, "wiki/work"), config: { work: { store } } }), "any", board);
      } finally {
        await rm(projectRoot, { recursive: true, force: true });
      }
    }
  } },
  { name: "219/04 task00 E3 · An unknown access value is refused", run: () => orchard(async workspace => {
    const fixture = await boardFixture(workspace, declaring(value => { value.access = "workers"; }));
    await assert.rejects(boardAccess(fixture.workspace), { code: "work-board-definition-invalid", message: /\/access: / });
    await assert.rejects(resolveWorkItemStore(fixture.workspace).snapshot(), { code: "work-board-definition-invalid", message: /\/access: / });
  }) },
  ...[
    ["files", null, "none"],
    ["a manifest declaring access: control", value => { value.access = "control"; }, "control"],
    ["a manifest declaring no access", value => value, "any"],
    ["a manifest that fails validation", value => { value.access = "workers"; }, "the refusal"],
  ].map(([store, edit, access]) => ({
    name: `219/04 task00 [outline] a workspace whose work.store is ${store} answers ${access} without importing the adapter`,
    run: () => orchard(async workspace => {
      if (edit == null) return assert.equal(await boardAccess(workspace), "none");
      const fixture = await boardFixture(workspace, declaring(edit));
      if (access === "the refusal") await assert.rejects(boardAccess(fixture.workspace), { code: "work-board-definition-invalid" });
      else assert.equal(await boardAccess(fixture.workspace), access);
      await assert.rejects(readFile(fixture.imported), { code: "ENOENT" }, "no adapter module is imported");
    }),
  })),
);
