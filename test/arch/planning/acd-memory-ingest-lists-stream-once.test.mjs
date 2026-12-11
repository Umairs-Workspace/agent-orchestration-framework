import { defaultApplication as _aofApplication } from "aof/default-application";
// milestone 160 / story 10 — FF-16012: memory ingest lists the stream once, whatever its size.
// Moved here from `acd-tune-corpus-declares-its-reads.test.mjs` when 228/04 deleted `work:tune` and
// its corpus: this control tests memory ingest (`localIndexing.reindex`), which survives, and had only
// shared that file with the corpus's three cases.
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import fsPromises from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";

export const archTests = [
  {
    name: "FF-16012 160/10 Memory ingest lists the stream as often for one item as for twelve",
    run: async () => {
      const listingsFor = async (items) => withStream(items, async ({ cwd, workDir }) => {
        await mkdir(path.join(cwd, ".aof"), { recursive: true });
        await writeFile(path.join(cwd, ".aof", "aof.config.json"), JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" } }), "utf8");
        for (let at = 1; at <= items; at += 1) {
          const number = String(at).padStart(2, "0");
          const runId = "20261011T100000000Z-0000";
          await mkdir(path.join(workDir, `${number}_milestone_item-${number}`, "runs"), { recursive: true });
          await writeFile(path.join(workDir, `${number}_milestone_item-${number}`, "runs", `${runId}.json`), JSON.stringify({ runId, itemRef: number, state: "done", attempt: 1, outcome: "done", sessionId: `s-${number}`, brief: {}, createdAt: "2026-10-11T10:00:00.000Z", updatedAt: "2026-10-11T11:00:00.000Z" }), "utf8");
        }
        const ctx = {
          workDir,
          projectRoot: cwd,
          configMemory: { backend: "local" },
          loadWorkspace: async () => ({ config: { name: "fixture", memory: { backend: "local" } }, configPath: path.join(cwd, ".aof", "aof.config.json"), projectRoot: cwd, workDir }),
        };
        let records = [];
        const listings = await countingListings(workDir, async () => { ({ records } = await _aofApplication.knowledge.memory.localIndexing.reindex(null, ctx)); });
        const runs = records.filter((record) => record.recordType === "run");
        assert.equal(runs.length, items, `every milestone's run was indexed (${runs.length} of ${items})`);
        assert.ok(runs.every((record) => record.text.includes("the matched agent")), `every run was matched against its milestone's snapshot: ${runs.map((record) => record.text).join(" | ")}`);
        return listings;
      });
      const one = await listingsFor(1);
      const twelve = await listingsFor(12);
      assert.equal(twelve, one, `a stream of 1 item was listed ${one} times and a stream of 12 items ${twelve} times`);
    },
  },
];

// ── FF-16012's helpers ───────────────────────────────────────────────────────────────────────

// A stream of `count` milestones, each with one observability snapshot.
async function withStream(count, body) {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "aof-160-10-"));
  try {
    const workDir = path.join(cwd, "wiki", "work");
    for (let at = 1; at <= count; at += 1) {
      const number = String(at).padStart(2, "0");
      const snapshot = path.join(workDir, `${number}_milestone_item-${number}`, "observability", "snapshots", "2026-08-31T00-00-00-000Z");
      await mkdir(snapshot, { recursive: true });
      await writeFile(path.join(snapshot, "report.md"), "# observed\n", "utf8");
      await writeFile(path.join(snapshot, "agents.json"), JSON.stringify({ agents: [{ sessionId: `s-${number}`, attributedTo: number }] }), "utf8");
    }
    return await body({ cwd, workDir });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

// How many times the stream root is listed while `run` runs: every listing of the stream starts with one
// `readdir` with directory entries of its root. The store also performs a recursive stat
// digest walk and a bare existence probe; those are not repeated identity enumerations.
async function countingListings(workDir, run) {
  const original = fsPromises.readdir;
  let listings = 0;
  fsPromises.readdir = function countedReaddir(dir, ...rest) {
    if (path.resolve(String(dir)) === path.resolve(workDir) && rest[0]?.withFileTypes === true && rest[0]?.recursive !== true) listings += 1;
    return original.call(this, dir, ...rest);
  };
  syncBuiltinESMExports();
  try {
    await run();
    return listings;
  } finally {
    fsPromises.readdir = original;
    syncBuiltinESMExports();
  }
}

