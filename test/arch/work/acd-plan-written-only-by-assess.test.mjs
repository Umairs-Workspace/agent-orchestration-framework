// FF-22902 (milestone 229 / ADR-002) — A PLAN IS WRITTEN ONLY THROUGH THE ASSESS WRITER.
//
// "Only the assess writer writes `execution/plan.json`, and it calls `validatePlan` before writing."
//
// The writer is `packages/work/src/plan-store.mjs` (`writePlan`), and its one caller among the
// runtime modules is the assessment, `packages/work/src/commands/assess.mjs`. Three legs:
//   1. no runtime module other than the store names the plan's file AND writes a file — the store
//      is where `PLAN_FILE` meets `writeFile`;
//   2. no runtime module other than the assessment imports the store's writer;
//   3. inside `writePlan`, `validatePlan` is called before `writeFile`, and a plan that earns a
//      finding is refused before anything is written (proved by running it).
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writePlan } from "@aof/work/plan-store";
import { readSrcFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const STORE = "packages/work/src/plan-store.mjs";
const ASSESS = "packages/work/src/commands/assess.mjs";

const runtimeModules = async () => (await readSrcFiles(repoRoot, { runtime: "node" }))
  .filter((file) => /\.(?:mjs|js|cjs)$/u.test(file.path))
  .map((file) => ({ ...file, rel: path.relative(repoRoot, file.path).replaceAll("\\", "/") }));

export const acdPlanWrittenOnlyByAssessTests = [
  {
    name: "arch/229 FF-22902: only the plan store names the plan's file and writes",
    run: async () => {
      const offenders = [];
      let scanned = 0;
      for (const file of await runtimeModules()) {
        scanned += 1;
        if (file.rel === STORE) continue;
        const text = await readFile(file.path, "utf8");
        const namesPlan = /["'`]plan\.json["'`]|\bPLAN_FILE\b/u.test(text);
        const writes = /\b(?:writeFile|writeText|writeFileSync|appendFile|rename|renameSync)\s*\(/u.test(text);
        if (namesPlan && writes) offenders.push(file.rel);
      }
      assert.ok(scanned > 100, `non-vacuous: ${scanned} runtime modules scanned`);
      assert.deepEqual(offenders, [], "a plan is written through @aof/work/plan-store, never beside it");
    },
  },
  {
    name: "arch/229 FF-22902: only the assessment imports the plan store's writer",
    run: async () => {
      const importers = [];
      for (const file of await runtimeModules()) {
        if (file.rel === STORE) continue;
        const text = await readFile(file.path, "utf8");
        if (/import\s*\{[^}]*\bwritePlan\b[^}]*\}\s*from\s*["'][^"']*plan-store(?:\.mjs)?["']/u.test(text)) importers.push(file.rel);
      }
      assert.deepEqual(importers, [ASSESS]);
    },
  },
  {
    name: "arch/229 FF-22902: writePlan validates before it writes, and refuses an invalid plan writing nothing",
    run: async () => {
      const source = await readFile(path.join(repoRoot, STORE), "utf8");
      const body = source.slice(source.indexOf("export async function writePlan"));
      const validated = body.indexOf("validatePlan(");
      const written = body.indexOf("writeText(");
      assert.ok(validated !== -1 && written !== -1 && validated < written, "validatePlan is called before atomic writeText");

      const dir = await mkdtemp(path.join(os.tmpdir(), "aof-plan-writer-"));
      try {
        const plan = { schema: 1, item: "1", type: "chore", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, range: null, steps: [{ step: "deploy", required: true, source: "default", reason: null, budget: { attempts: 3 } }] };
        await assert.rejects(writePlan(dir, plan), (error) => error.code === "plan-invalid");
        assert.deepEqual(await readdir(dir), [], "nothing was written");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  },
];
