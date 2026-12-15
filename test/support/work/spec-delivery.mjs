// 236/06 · replay the same visible rows on both installed workflows. Only the
// provider runs are recorded fixtures. The CSV program, gate and acceptance run.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { defaultApplication as aof } from "aof/default-application";
import { defaultWorkspace as services } from "aof/workspace-services";
import { decisionNamed, readDecisions } from "@aof/contracts/decision-record";

const csv = reverse => `export function csv(rows) {
  const ids = rows.filter(row => row.visible).map(row => row.id)${reverse ? ".sort((a,b) => a-b)" : ""};
  return ["id", ...ids].join("\\n");
}
`;
const rows = [{ id: 19, visible: true }, { id: 12, visible: false }, { id: 7, visible: true }];
const expected = "id\n19\n7";
const check = `import { csv } from "../export.mjs";
const correct = csv(${JSON.stringify(rows)}) === ${JSON.stringify(expected)};
console.log((correct ? "ok" : "not ok") + " - export/order");
process.exitCode = correct ? 0 : 1;
`;

async function setup(root, env, runtime, targeted) {
  await mkdir(path.join(root, ".aof"), { recursive: true });
  await aof.assets.work.init.initWork({ targetDir: root, runtimes: [runtime] });
  await aof.assets.work.init.initConfig({ targetDir: root });
  const config = path.join(root, ".aof/aof.config.json");
  const data = JSON.parse(await readFile(config, "utf8"));
  data.work.test = { command: "node", deadlineMs: 60000, args: ["test/export.test.mjs"], selectArgs: ["{file}"],
    roots: ["test"], suiteSuffixes: [".test.mjs"], report: { format: "tap" } };
  if (targeted) data.work.test.gate = { allowTargeted: true, args: ["full-run-must-not-start.mjs"] };
  await writeFile(config, JSON.stringify(data));
  await mkdir(path.join(root, "test"));
  await writeFile(path.join(root, "test/export.test.mjs"), check);
  const workspace = await services.work.loadWorkspace(root, undefined, { env });
  const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } };
  const call = (id, input) => aof.invoke("work:" + id, input, ctx);
  return { workspace, call, test: input => aof.invoke("test", input, ctx) };
}

async function correction(call, item, runId, spec) {
  await call("feedback", { ref: item.ref, actor: "operator", note: "Keep descending display order." });
  const read = file => readFile(path.join(item.dir, file), "utf8");
  const { id } = JSON.parse(await read("FEEDBACK.ndjson"));
  const decision = [
    "## D1 · Which sort should the export use?", "- **Stage:** build",
    "- **Settles:** Visible rows in display order", "- **Decision:** Preserve displayed order.",
    "- **Evidence:** FEEDBACK.ndjson:1", "- **Why:** Sorting again reverses the displayed table.",
    "- **Assumption:** The caller supplies the displayed rows.", "- **Check:** Compare descending row IDs.",
    "- **Taken:** run " + runId, "",
  ].join("\n");
  await writeFile(path.join(item.dir, "DECISIONS.md"), decision);
  assert.equal(decisionNamed(readDecisions(await read("DECISIONS.md")), "D1").complete, true);
  const lesson = [
    "## R1 · Exercise a descending sort",
    "**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer",
    "**Promoted to:** none", "**Lesson:** Compare exported IDs with descending rows.",
    "**Refs:** FEEDBACK.ndjson:1 (" + id + ")", "",
  ].join("\n");
  if (spec) return "\n## Lessons\n#" + lesson;
  await writeFile(path.join(item.dir, "RETROSPECTIVE.md"), lesson);
  return "";
}

async function recoverLesson(workspace, ref, spec) {
  const { store } = await aof.knowledge.memory.localIndexing.reindex(null, {
    projectRoot: workspace.projectRoot, workDir: workspace.workDir,
  });
  // Reopen only the persisted index in a new process. Nothing from the
  // delivery session or the raw fixture records is passed to the reader.
  const query = `
    import { readFile } from "node:fs/promises";
    import { recall } from "${import.meta.resolve("@aof/knowledge/memory/local-retrieval")}";
    const loadIndex = async () => JSON.parse(await readFile(process.argv[1], "utf8"));
    const { records } = await recall("descending", { item: process.argv[2] }, { all: true }, { loadIndex });
    console.log(JSON.stringify(records.filter(r => r.recordType === "lesson")));
  `;
  const lessons = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", query, store, ref]));
  assert.deepEqual(lessons.map(r => r.id), ["R1"]);
  assert.ok(JSON.stringify(lessons[0]).includes(spec ? "OUTCOME.md" : "RETROSPECTIVE.md"));
}

export async function walkExport(runtime, { spec = true, mistake = true, targeted = false } = {}) {
  const begin = performance.now();
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-export-")));
  const root = path.join(tmp, "repo");
  const git = (...args) => execFileSync("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@aof.local",
    "-c", "commit.gpgsign=false", ...args], { cwd: root });
  try {
    const { call, workspace, test } = await setup(root, { AOF_GLOBAL_HOME: path.join(tmp, "home") }, runtime, targeted);
    git("init", "-q", "-b", "main");
    const commit = () => { git("add", "."); git("commit", "-qm", "CSV export"); };
    commit();
    await call("insert-milestone", { slug: "export", at: 0, ...spec ? {} : { delivery: "acd" } });
    const [item] = await services.work.findWork(workspace.workDir, "export");
    const { ref, dir } = item;
    const read = file => readFile(path.join(dir, file), "utf8");
    const put = (file, body) => writeFile(path.join(dir, file), body);
    const source = await read("SPEC.md");
    assert.ok(source.includes(spec ? "## Acceptance" : "## Stories"));
    const objective = "Export visible IDs in displayed order.";
    await put("SPEC.md", source.split("## Objective")[0] + "## Objective\n" + objective
      + (spec ? "\n## Acceptance\n- [order] agent | " + objective : "\n## Stories") + "\n"
      + (targeted ? "\n## Testing\nRegression: targeted\nRationale: Check the export in display order.\n- Suite: test/export.test.mjs\n" : ""));
    const status = (status, owner = ref) => call("status", { ref: owner, status });
    await status("in-progress");
    if (!spec) {
      await call("insert-story", { slug: "ordering", at: 0, under: ref });
      const tasks = path.join(dir, "stories/00_story_ordering/tasks");
      await mkdir(tasks, { recursive: true });
      await writeFile(path.join(tasks, "00_export.feature"), [
        "@cli", "Feature: Filtered CSV", "  Rule: R1 · Preserve order", "    @executable",
        "    Scenario: E1 · Descending filtered rows", "      Given visible IDs 19 and 7 with ID 12 hidden",
        "      When I export the table", "      Then the IDs are 19 and 7 in that order", "",
      ].join("\n"));
      await status("in-progress", ref + "/00");
      if (targeted) commit();
    }
    const runs = aof.execution.runs;
    const loopRunId = randomUUID();
    const gates = [];
    let rejected;
    for (const incorrect of mistake ? [true, false] : [false]) {
      const lesson = rejected ? await correction(call, item, rejected, spec) : "";
      const { plan } = await call("assess", { ref });
      const start = phase => runs.startRun(item, {
        brief: { loop: { phase, scope: ref, loopRunId }, deliveryRevision: plan.assessed.revision },
      });
      const finish = (run, outcome = "done") => runs.completeRun(item, { runId: run.runId, outcome });
      const build = await start("build");
      await writeFile(path.join(root, "export.mjs"), csv(incorrect));
      if (incorrect) rejected = build.runId;
      await put("STATE.md", "# Export\n\n## Progress\nCompare the filtered CSV to descending rows.\n");
      if (!incorrect) await put("OUTCOME.md", "## Delivered\n### CSV export\n" + objective + "\n" + lesson);
      await finish(build);
      const verify = await start("verify");
      const program = await import(pathToFileURL(path.join(root, "export.mjs")) + "?" + build.runId);
      const observed = program.csv(rows);
      assert.equal(observed, incorrect ? "id\n7\n19" : expected);
      if (spec) {
        const observe = path.join(tmp, "checks.json");
        await writeFile(observe, JSON.stringify([{ id: "order", procedure: "Export descending rows with 12 hidden",
          observed, verdict: observed === expected ? "pass" : "fail" }]));
        await call("status", { ref, evidence: true, observe, run: verify.runId });
      } else {
        await put("VERIFICATION.md", "# CSV export\n\nE1 " + (incorrect ? "failed" : "passed") + " · " + observed.replaceAll("\n", ", ") + "\n");
        if (!incorrect) {
          await status("in-review", ref + "/00");
          await status("done", ref + "/00");
        }
      }
      await finish(verify, incorrect ? "failed" : "done");
      commit();
      const before = performance.now();
      if (targeted) {
        await assert.rejects(call("regression-gate", { ref }), e => e.code === "targeted-evidence-required");
        const result = await test({ files: ["test/export.test.mjs"], reason: "Verify order", item: ref });
        assert.equal(result.recorded?.verifiedCount, 1, JSON.stringify(result));
        if (spec) commit(); // publish the generated case evidence before the clean-tree check
      }
      const gate = await call("regression-gate", targeted ? { ref } : { ref, serial: true });
      if (targeted) {
        assert.equal(gate.scope, "targeted");
        assert.equal(gate.run, null);
        assert.equal(gate.satisfiesDoor, true);
        await writeFile(path.join(root, "export.mjs"), csv(true));
        await assert.rejects(status("done"), e => ["targeted-evidence-required", "spec-evidence-missing"].includes(e.code));
        await writeFile(path.join(root, "export.mjs"), csv(false));
      }
      gates.push([gate.result, Math.round(performance.now() - before)]);
      assert.doesNotMatch(gate.detail ?? "", /not launched/);
      assert.equal(gate.result, incorrect ? "red" : "green", gate.detail);
      if (incorrect) {
        await assert.rejects(status("done"), e => spec ? e.code === "spec-evidence-missing" : e.code === "plan-step-missing");
        assert.doesNotMatch(await read("SPEC.md"), /## Sign-off/);
      } else await status("done");
    }
    const elapsedMs = Math.round(performance.now() - begin);
    if (mistake) await recoverLesson(workspace, ref, spec);
    const files = await readdir(dir);
    if (spec) {
      const docs = files.filter(f => f.endsWith(".md") && f !== "REGRESSION.md").sort();
      assert.deepEqual(docs, [...mistake ? ["DECISIONS.md"] : [], "OUTCOME.md", "SPEC.md", "STATE.md"]);
      assert.equal(files.includes("stories"), false);
      assert.ok(files.includes("runs") && files.includes("execution"));
      assert.match(await read("STATE.md"), /descending rows/);
      assert.match(await read("SPEC.md"), /## Sign-off/);
      assert.equal((await read("OUTCOME.md")).includes("## Lessons"), mistake);
      const before = await Promise.all(docs.map(read));
      await call("insert-milestone", { slug: "policy", at: 1, delivery: "acd" });
      const [next] = await services.work.findWork(workspace.workDir, "policy");
      assert.match(await readFile(path.join(next.dir, "SPEC.md"), "utf8"), /delivery: acceptance-criteria[\s\S]*## Stories/);
      assert.deepEqual(await Promise.all(docs.map(read)), before);
    }
    return { runtime, spec, gates, elapsedMs };
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
