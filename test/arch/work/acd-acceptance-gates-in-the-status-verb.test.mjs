// FF-22802 — milestone 228 / ADR-002. "The move to done reaches the sign-off reader for a story and the scoped
// audit for a milestone. The sign-off grammar has one home."
//
// TWO LEGS, because the invariant is two claims.
//
// THE GRAMMAR HAS ONE HOME. `packages/work/src/uat-signoff.mjs` is the only source file that spells the sign-off
// heading. A second module that read the block would be a second grammar, and the first time the two disagreed a
// signed task would refuse in one place and accept in another. Every other source module that needs the heading
// takes it from the reader's export, so the scan below finds exactly one file.
//
// THE DOOR REACHES BOTH GATES. Driven through the SHIPPED status verb with planted collaborators, never by
// grepping for a call: a story whose `@uat` task is unsigned is refused `uat-unsigned` on its move to `done`, and a
// milestone's move to `done` hands its own ref to the audit and is refused `audit-red` on any error it finds, save the
// evidence sweep's floor for a milestone with no register (ADR-002 §2, amended at build). Removing either gate from
// the verb reds the matching case.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createItemStatusCommand } from "@aof/work/commands/item-status";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HOME = "packages/work/src/uat-signoff.mjs";
const NEEDLE = ["User", "sign-off"].join(" ");

async function sourceFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await sourceFiles(full)));
    else if (entry.name.endsWith(".mjs")) out.push(full);
  }
  return out;
}

async function packageSources() {
  const files = [];
  for (const name of await readdir(path.join(root, "packages"))) {
    const src = path.join(root, "packages", name, "src");
    try {
      files.push(...(await sourceFiles(src)));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  return files;
}

// The shipped verb over planted collaborators: the item the resolver answers is the only thing on disk it reads.
function plantedVerb({ item, auditItem = async () => ({ findings: [] }) }) {
  const transitions = [];
  const { itemStatusCommand } = createItemStatusCommand({
    resolveItem: async () => item,
    resolveItemExact: async () => item,
    requireLocalCheckout: () => {},
    transitionItemStatus: async (target, { toStatus }) => {
      transitions.push(toStatus);
      return { record: { ref: target.ref, status: toStatus, from: target.status }, effects: [] };
    },
    renderWithPropagationWarnings: (text) => text,
    threadPropagationWarnings: (result) => result,
    doctorWork: async () => [],
    headCommit: async () => "c".repeat(40),
    buildNotifyEnvelope: () => ({}),
    notify: async () => {},
    auditItem,
  });
  return { itemStatusCommand, transitions };
}

async function refusal(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return assert.fail("expected a refusal");
}

export const archTests = [
  {
    name: "arch/228 FF-22802 (1): the sign-off grammar has one home — only the reader module spells the heading",
    async run() {
      const spelling = [];
      for (const file of await packageSources()) {
        if ((await readFile(file, "utf8")).includes(NEEDLE)) spelling.push(path.relative(root, file).split(path.sep).join("/"));
      }
      assert.deepEqual(spelling, [HOME], "exactly one source module spells the sign-off heading");
    },
  },
  {
    name: "arch/228 FF-22802 (2): a story's move to done reaches the sign-off reader, and an unsigned @uat task refuses it",
    async run() {
      const tmp = await mkdtemp(path.join(os.tmpdir(), "aof-ff22802-"));
      try {
        const milestoneDir = path.join(tmp, "wiki", "work", "9_milestone_m");
        const dir = path.join(milestoneDir, "stories", "01_story_s");
        await mkdir(path.join(dir, "tasks"), { recursive: true });
        await writeFile(path.join(dir, "tasks", "02_x.feature"), "Feature: x\n\n  @uat\n  Scenario: a person accepts it\n    Given a step\n", "utf8");
        await writeFile(path.join(milestoneDir, "VERIFICATION.md"), "# V\n\n## User sign-off\n\n", "utf8");
        const item = { ref: "9/01", type: "story", status: "in-review", parent: "9", dir };
        const { itemStatusCommand, transitions } = plantedVerb({ item });
        const ctx = { workspace: { projectRoot: tmp, workDir: path.join(tmp, "wiki", "work"), config: {} } };
        const error = await refusal(itemStatusCommand.run({ ref: "9/01", status: "done" }, ctx));
        assert.equal(error.code, "uat-unsigned");
        assert.deepEqual(error.detail.unsigned, ["9/01 task 02"]);
        assert.deepEqual(transitions, [], "nothing was written");

        await writeFile(path.join(milestoneDir, "VERIFICATION.md"), "# V\n\n## User sign-off\n\n- **9/01 task 02 — a person accepts it: PASS** (operator)\n", "utf8");
        const moved = await itemStatusCommand.run({ ref: "9/01", status: "done" }, ctx);
        assert.deepEqual(moved.uatSignOff.signed, ["9/01 task 02"]);
        assert.deepEqual(transitions, ["done"]);
      } finally {
        await rm(tmp, { recursive: true, force: true });
      }
    },
  },
  {
    name: "arch/228 FF-22802 (3): a milestone's move to done runs its own scoped audit, and every error refuses it but the no-register floor",
    async run() {
      const tmp = await mkdtemp(path.join(os.tmpdir(), "aof-ff22802-"));
      try {
        const dir = path.join(tmp, "wiki", "work", "9_milestone_m");
        await mkdir(dir, { recursive: true });
        const item = { ref: "9", type: "milestone", status: "in-review", parent: null, dir };
        const asked = [];
        const red = { severity: "error", code: "evidence-contradicted", message: "FF-901 failed", path: "wiki/work/9_milestone_m/ARCHITECTURE.md" };
        const registry = { severity: "error", code: "audit-escalation-undeclared", message: "no auditor record", path: ".aof/controls" };
        const noRegister = { severity: "warn", code: "evidence-no-register", message: "9 declares no fitness register", path: "wiki/work/9_milestone_m/ARCHITECTURE.md" };
        const floor = { severity: "error", code: "audit-ran-on-nothing", message: "the evidence sweep read 0", path: "9" };
        let findings = [red, registry];
        const { itemStatusCommand, transitions } = plantedVerb({ item, auditItem: async (ref) => { asked.push(ref); return { findings }; } });
        const ctx = { workspace: { projectRoot: tmp, workDir: path.join(tmp, "wiki", "work"), config: {} } };
        const error = await refusal(itemStatusCommand.run({ ref: "9", status: "done", gateOverride: "arch fixture" }, ctx));
        assert.deepEqual(asked, ["9"], "the audit was scoped to the milestone's own ref");
        assert.equal(error.code, "audit-red");
        assert.deepEqual(error.detail.errors.map((finding) => finding.code), ["evidence-contradicted", "audit-escalation-undeclared"], "every error refuses, wherever it is anchored");
        assert.deepEqual(transitions, [], "nothing was written");

        // The one exception: the evidence sweep's floor for a milestone with no register is that warning's own fact.
        findings = [noRegister, floor];
        const moved = await itemStatusCommand.run({ ref: "9", status: "done", gateOverride: "arch fixture" }, ctx);
        assert.deepEqual(moved.audit.explained.map((finding) => finding.code), ["audit-ran-on-nothing"]);
        assert.deepEqual(transitions, ["done"]);

        // …and only with the warning that explains it: the same floor finding alone still refuses.
        findings = [floor];
        assert.equal((await refusal(itemStatusCommand.run({ ref: "9", status: "done", gateOverride: "arch fixture" }, ctx))).code, "audit-red");
      } finally {
        await rm(tmp, { recursive: true, force: true });
      }
    },
  },
];
