import { defaultApplication as _aofApplication } from "aof/default-application";
// Integration coverage for milestone 05 (work-memory): the REAL wired stack —
// seam → backend registry (a lazy dynamic import of the `local` glue) → local
// backend → on-disk index — exercised through `runMemory` exactly as the CLI does.
//
// The isolated story suites each prove their half against a stub/fixture (that is
// what made them parallelise); this file closes the seam NONE of them cross: the
// configured `local` backend, resolved through the real registry, reindexing the
// real stream to a temp store and answering recall/brief/status/ingest. It also
// retires the indexing suite's tautological "ingest == reindex" assertion by
// driving `ingest` through the actual verb here.
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createLocalBackend } from "@aof/knowledge/memory/local-backend";
import { createGraphifyBackend } from "@aof/knowledge/memory/graphify-backend";
const runMemory = _aofApplication.knowledge.work.memory.runMemory;
const resolveConfiguredBackend = _aofApplication.knowledge.work.memory.resolveConfiguredBackend;
const memoryIndexPath = _aofApplication.knowledge.memory.localIndexing.memoryIndexPath;

const REPO_ROOT = path.resolve(new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const WORK_DIR = path.join(REPO_ROOT, "wiki", "work");
const CONFIG = { memory: { backend: "local" } };

// A run harness mirroring `workMemoryCommand`: the REAL registry (so `local` is a
// genuine lazy import of the glue), a temp projectRoot (so the derived index and
// the .gitignore mutation never touch the repo), the real stream as workDir.
async function runReal(argv) {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-mem-int-"));
  const out = [];
  const ctx = { workDir: WORK_DIR, projectRoot, configMemory: CONFIG.memory };
  const outcome = await runMemory(argv, {
    config: CONFIG,
    resolveBackend: (cfg) => resolveConfiguredBackend(cfg),
    ctx,
    log: (line) => out.push(line)
  });
  return { outcome, output: out.join("\n"), projectRoot, ctx };
}

// Reuse one temp store across a sequence of verbs (reindex then read it back).
async function runRealIn(ctx, argv) {
  const out = [];
  const outcome = await runMemory(argv, {
    config: CONFIG,
    resolveBackend: (cfg) => resolveConfiguredBackend(cfg),
    ctx,
    log: (line) => out.push(line)
  });
  return { outcome, output: out.join("\n") };
}

async function freshCtx() {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-mem-int-"));
  return { workDir: WORK_DIR, projectRoot, configMemory: CONFIG.memory };
}

export const memoryIntegrationTests = [
  {
    name: "233/02 E2: local and graphify recall rank effective clauses even with a stale ADR index",
    run: async () => {
      const root = await mkdtemp(path.join(os.tmpdir(), "aof-recall-"));
      try {
        const workDir = path.join(root, "wiki", "work");
        const ctx = { projectRoot: root, workDir };
        const { parseArchitecture } = _aofApplication.knowledge.memory.localIndexing;
        const heading = "## ADR-001 · Connector";
        const original = heading + "\n**Decision:** Bind by manifest name.\nRemain client neutral.";
        const summary = "Bind at server level. Remain client neutral.";
        const successor = { decision: "01/ADR-001", text: heading + "\n" + summary, summary };
        const [target] = parseArchitecture(original, { item: "01", itemSlug: "tools", workRelPath: "01_tools/ARCHITECTURE.md" });
        target.origin = ["wiki/planning/tools.md"];
        const [other] = parseArchitecture(heading + "\n**Decision:** Audit requests.", {
          item: "02", itemSlug: "audit", workRelPath: "02_audit/ARCHITECTURE.md"
        });
        let published;
        const currentDecisions = async dir => {
          assert.equal(dir, workDir);
          return published ? [successor] : [];
        };
        const local = createLocalBackend({ memoryIndexPath, currentDecisions });
        const graph = createGraphifyBackend({ currentDecisions });
        await mkdir(path.join(root, ".aof"));
        for (const [backend, file] of [[local.default, memoryIndexPath(root)], [graph.default, graph.graphifyIndexPath(root)]]) {
          const store = JSON.stringify({ records: [other, target] });
          await writeFile(file, store);
          published = false;
          const before = await backend.recall("manifest", {}, { limit: 1 }, ctx);
          assert.match(before.text, /Bind by manifest name/);
          published = true;
          const after = await backend.recall("server", {}, { limit: 1 }, ctx);
          const [hit] = after.records;
          assert.ok(hit.score > 0);
          assert.equal(hit.source, target.source);
          assert.deepEqual(hit.origin, target.origin);
          assert.equal(hit.text, successor.text);
          assert.match(after.text, /Bind at server level. Remain client neutral/);
          assert.doesNotMatch(after.text, /manifest/);
          assert.equal(await readFile(file, "utf8"), store);

          // A fresh parse still sees the historical clause. Even a built graph
          // must not let that clause contribute to the content score.
          const fresh = parseArchitecture(original, { item: "01", itemSlug: "tools", workRelPath: "01_tools/ARCHITECTURE.md" });
          const result = await backend.recall("manifest", {}, {}, {
            ...ctx, records: [...fresh, other], normalizedGraph: { nodes: [{ id: "adr", sourceFile: "ARCHITECTURE.md" }] }
          });
          assert.equal(result.records[0].score, 0);
          assert.equal(result.records[0].summary, summary);
          assert.equal(result.records[1].summary, other.summary);
          if (backend.name === "graphify") assert.equal(result.graphSignal, graph.GRAPH_SIGNAL_RANKED);
        }
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    }
  },
  {
    name: "memory-integration: reindex through the real registry writes the index and reports a positive count",
    run: async () => {
      const ctx = await freshCtx();
      const { outcome } = await runRealIn(ctx, ["reindex", "--all"]);
      assert.equal(outcome.ok, true, "reindex succeeds");
      assert.ok(existsSync(memoryIndexPath(ctx.projectRoot)), "the derived index was written to the temp store");
      assert.ok(outcome.result.recordCount > 0, "the real stream yields at least one record");
    }
  },
  {
    name: "memory-integration: status (real backend) agrees with the reindex it just built",
    run: async () => {
      const ctx = await freshCtx();
      const reindex = await runRealIn(ctx, ["reindex", "--all"]);
      const status = await runRealIn(ctx, ["status"]);
      assert.equal(status.outcome.result.backend, "local", "status reports the local backend");
      assert.equal(
        status.outcome.result.recordCount,
        reindex.outcome.result.recordCount,
        "status record count matches the index just built"
      );
      // SUMMED OVER THE WHOLE SPLIT, not over two named keys. This asserted
      // `lessons + adrs === recordCount`, true when those were the only record types the
      // indexer emitted. Story 80 added `capability` and `gap` and the face was never
      // widened, so a real defect — `status` reporting a split that does not account for
      // its own index — surfaced here as an arithmetic failure that read like a fixture
      // problem. Summing every count key means the NEXT record type cannot go unreported
      // without failing this row, which is the property worth holding.
      const split = Object.entries(status.outcome.result)
        .filter(([key, value]) => typeof value === "number" && key !== "recordCount");
      assert.ok(split.length >= 3, `non-vacuity: status reports a per-type split (${split.map(([k]) => k).join(", ")})`);
      assert.equal(
        split.reduce((sum, [, value]) => sum + value, 0),
        status.outcome.result.recordCount,
        `every record is accounted for in the type split — ${JSON.stringify(Object.fromEntries(split))} against ${status.outcome.result.recordCount}`
      );
    }
  },
  {
    name: "memory-integration: ingest --all (the verb) produces the same index as reindex",
    run: async () => {
      const ctx = await freshCtx();
      await runRealIn(ctx, ["reindex", "--all"]);
      const afterReindex = JSON.parse(await readFile(memoryIndexPath(ctx.projectRoot), "utf8"));
      // Drive the ALIAS through the actual `ingest` verb (not a second reindex call).
      const ingest = await runRealIn(ctx, ["ingest", "--all"]);
      assert.equal(ingest.outcome.ok, true, "ingest succeeds");
      const afterIngest = JSON.parse(await readFile(memoryIndexPath(ctx.projectRoot), "utf8"));
      assert.deepEqual(
        afterIngest.records.map((r) => r.source).sort(),
        afterReindex.records.map((r) => r.source).sort(),
        "ingest reproduces the exact reindex record set"
      );
    }
  },
  {
    name: "memory-integration: recall through the real stack surfaces a prior lesson first (the objective)",
    run: async () => {
      const ctx = await freshCtx();
      await runRealIn(ctx, ["reindex", "--all"]);
      const { outcome } = await runRealIn(ctx, ["recall", "requiring grep fitness function smell", "--limit", "3"]);
      assert.equal(outcome.ok, true);
      assert.ok(outcome.result.records.length > 0, "recall returns hits");
      const top = outcome.result.records[0];
      assert.equal(top.recordType, "lesson", "a distilled lesson ranks #1 for a 'how do I' query (the F1 fix)");
      assert.ok(top.score >= outcome.result.records[outcome.result.records.length - 1].score, "highest-score-first");
    }
  },
  {
    name: "memory-integration: brief is retired — the real stack refuses it as an unknown verb and reaches no backend",
    run: async () => {
      const ctx = await freshCtx();
      await runRealIn(ctx, ["reindex", "--all"]);
      const refused = await runRealIn(ctx, ["brief"]);
      assert.equal(refused.outcome.ok, false, "brief is no longer a verb");
      assert.equal(refused.outcome.exitCode, 1, "…and the refusal exits non-zero");
    }
  },
  {
    name: "memory-integration: a bad --limit falls back to the default rather than returning zero/short results",
    run: async () => {
      const ctx = await freshCtx();
      await runRealIn(ctx, ["reindex", "--all"]);
      const bad = await runRealIn(ctx, ["recall", "architecture", "--limit", "abc"]);
      const negative = await runRealIn(ctx, ["recall", "architecture", "--limit", "-1"]);
      assert.ok(bad.outcome.result.records.length > 0, "a non-numeric --limit does not silently return 0 hits");
      assert.ok(bad.outcome.result.records.length <= 5, "it falls back to the default limit of 5");
      assert.ok(negative.outcome.result.records.length > 0, "a negative --limit does not drop the last record to nothing");
    }
  }
];
