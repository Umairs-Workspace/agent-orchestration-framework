import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createItemTransitions } from "@aof/work/item-transitions";
import { setItemStatus } from "@aof/work/records";
import { prepareSpecClose, recoverSpecClose, withSpecClose } from "../src/acceptor/spec-close.mjs";
import { itemBoardKey } from "../src/store/board-links.mjs";
import { mutateBoardLifecycle } from "../src/store/board-publication.mjs";

const at = "2026-12-15T09:10:00Z";
const signOff = "## Sign-off\n\nRows 19, 7 matched. [Verify 48](runs/48.json)\n";
const draft = "# Export\n\n## Delivered\n\n### Export\nCSV rows follow display order.\n\n## Lessons\n\n### R1 · Check descending order\n";
async function fixture(t) {
  const workDir = await mkdtemp(path.join(tmpdir(), "aof-spec-close-test-"));
  t.after(() => rm(workDir, { recursive: true, force: true }));
  const item = { dir: path.join(workDir, "12_milestone_export"), ref: "12", type: "milestone" };
  await mkdir(item.dir);
  const spec = path.join(item.dir, "SPEC.md");
  const outcome = path.join(item.dir, "OUTCOME.md");
  const stage = path.join(item.dir, "execution", "spec-close.json");
  const source = "---\r\ntype: milestone\r\nnumber: 12\r\nslug: export\r\ntitle: Export\r\ndelivery: spec\r\nstatus: in-progress\r\nupdated: 2026-12-14\r\n---\r\n## Acceptance\r\nExport the current page.\r\n";
  await writeFile(spec, source);
  const prepare = (recheck = async () => {}) => prepareSpecClose({
    item, source, signOff, at, runId: "48", revision: "agreed", content: "tested", recheck,
    checks: [{ description: "CSV rows follow display order." }],
  });
  const close = async (specClose, effect = async () => []) => {
    const api = createItemTransitions({
      setItemStatus, applicableReactors: async () => [], reachableLoci: () => [],
      openEffectsJournal: async () => null, runEffectsEphemeral: effect,
    });
    return api.transitionItemStatus(item, { toStatus: "done", now: at, specClose }, { workspace: { workDir } });
  };
  return { item, source, spec, outcome, stage, prepare, close };
}

test("236/04 E6 · an interruption before acceptance leaves only a proposal, and a retry signs once", async t => {
  const { item, spec, source, outcome, stage, prepare, close } = await fixture(t);
  await withSpecClose(item, async () => {
    const interrupted = await prepare(() => { throw new Error("interrupted"); });
    await assert.rejects(close(interrupted), /interrupted/);
  });
  assert.equal(await readFile(spec, "utf8"), source);
  await assert.rejects(readFile(outcome), { code: "ENOENT" });
  assert.equal(await recoverSpecClose(item), null);
  const { record } = await withSpecClose(item, async () => close(await prepare()));
  assert.deepEqual(record, { ref: "12", from: "in-progress", status: "done" });
  const signed = await readFile(spec, "utf8");
  assert.equal(signed.split("## Sign-off").length, 2);
  assert.ok(signed.startsWith(source.replace("in-progress", "done").replace("2026-12-14", "2026-12-15")));
  assert.doesNotMatch(signed, /(?<!\r)\n/u);
  const delivered = await readFile(outcome, "utf8");
  assert.match(delivered, /Accepted 12.*SPEC\.md#sign-off.*48.*agreed.*tested/u);
  assert.match(delivered, /## Delivered\s+### Export\s+CSV rows follow display order\./u);
  assert.equal(await recoverSpecClose(item), null);
  await assert.rejects(readFile(stage), { code: "ENOENT" });
});

test("236/04 E6 · after the status write a fresh reader can finish publication once and keep the draft", async t => {
  const { item, spec, outcome, stage, prepare, close } = await fixture(t);
  await writeFile(outcome, draft);
  await assert.rejects(close(await prepare(), async () => {
    assert.match(await readFile(spec, "utf8"), /status: done[\s\S]*## Sign-off/u);
    assert.equal(await readFile(outcome, "utf8"), draft);
    throw new Error("interrupted after status");
  }), /interrupted after status/);
  const pending = await readFile(stage);
  const recovered = await withSpecClose(item, () => recoverSpecClose(item));
  assert.equal(recovered.content, "tested");
  const accepted = await readFile(outcome, "utf8");
  assert.ok(accepted.includes(draft.slice(draft.indexOf("## Delivered"))));
  assert.ok(accepted.includes(recovered.receipt));
  assert.ok((await readFile(spec, "utf8")).includes(recovered.receipt));
  await writeFile(stage, pending); // Replay a crash after publication but before staging cleanup.
  assert.deepEqual(await recoverSpecClose(item), recovered);
  assert.equal(await readFile(outcome, "utf8"), accepted);
  assert.equal(await recoverSpecClose(item), null);
});

test("236/04 E4 · the writer refuses an edited SPEC even when the check returned successfully", async t => {
  const { item, source, spec, outcome, prepare, close } = await fixture(t);
  await assert.rejects(setItemStatus(item, "done"), { code: "spec-close-required" });
  const changed = source.replace("the current page", "all pages");
  const proposal = await prepare(() => writeFile(spec, changed));
  await assert.rejects(close(proposal), { code: "spec-close-conflict" });
  assert.equal(await readFile(spec, "utf8"), changed);
  await assert.rejects(readFile(outcome), { code: "ENOENT" });
});

test("236/04 E6 · a draft edit during publication is preserved and a stale receipt cannot replace it", async t => {
  const { item, outcome, stage, prepare, close } = await fixture(t);
  await assert.rejects(close(await prepare(), () => writeFile(outcome, draft)), { code: "spec-close-conflict" });
  await assert.rejects(recoverSpecClose(item), { code: "spec-close-conflict" });
  assert.equal(await readFile(outcome, "utf8"), draft);
  const staged = JSON.parse(await readFile(stage, "utf8"));
  staged.snapshot.body = "replacement";
  await writeFile(stage, JSON.stringify(staged));
  await assert.rejects(recoverSpecClose(item), { code: "spec-close-conflict" });
  assert.equal(await readFile(outcome, "utf8"), draft);
});

test("236/04 E6 · competing closes see the same owner's committed result without another sign-off", async t => {
  const { item, spec, outcome, prepare, close } = await fixture(t);
  const attempt = () => withSpecClose(item, async () => {
    if ((await readFile(spec, "utf8")).includes("status: done")) return "already accepted";
    await close(await prepare());
    return "accepted";
  });
  assert.deepEqual((await Promise.all([attempt(), attempt()])).sort(), ["accepted", "already accepted"]);
  assert.equal((await readFile(outcome, "utf8")).split("aof-spec-close:").length, 2);
  assert.equal((await readFile(spec, "utf8")).split("## Sign-off").length, 2);
});

test("236/04 E4 · a linked board refuses missing or stale sign-off before any remote status change", async t => {
  const { item, spec, source, prepare } = await fixture(t);
  const workDir = path.dirname(item.dir), documentHome = path.basename(item.dir);
  const key = await itemBoardKey(workDir, documentHome, { create: true });
  const deps = {
    workspace: { workDir }, board: {},
    links: { claim: fn => fn({ links: { [key]: { id: "export" } } }) },
    file: { snapshot: async () => ({
      items: [{ ...item, documentHome }], read: async () => ({ metadata: { status: "in-progress", delivery: "spec" } }),
    }) },
  };
  const request = { ref: item.ref, operation: "status", toStatus: "done" };
  await assert.rejects(mutateBoardLifecycle(deps, request), { code: "spec-close-required" });
  const specClose = await prepare(() => writeFile(spec, source + "\nEdited before publication.\n"));
  await assert.rejects(mutateBoardLifecycle(deps, { ...request, specClose }), { code: "spec-close-conflict" });
});
