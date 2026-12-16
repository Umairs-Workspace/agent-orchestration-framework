import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { defaultApplication as application } from "aof/default-application";

const execute = promisify(execFile);
const item = "work/01_milestone_printing";
const lesson = `${item}/RETROSPECTIVE.md`;
const register = `${item}/ARCHITECTURE.md`;
const originalRegister = "## Fitness functions\n\n| ID | Invariant | Enforced by |\n| --- | --- | --- |\n";
const registration = 'import { writeFileSync } from "node:fs";\nwriteFileSync(".runner-started", "yes");\n';
const runner = ["--test", "--test-reporter=tap", "test/index.mjs"];
const engine = "export const print = job => job.logo ?? null;\n";
const client = name => JSON.stringify({ name, logo: `${name} logo` });
const proposal = {
  source: "01/R1",
  wording: "Keep Oak Library’s logo OUT of the shared engine.  Put it in their job.",
  cause: "The shared default includes one client's artwork.",
  scope: "Shared print engine",
  approach: "new",
  rationale: "No existing control checks the result of printing a job without artwork.",
  control: "01/FF-101",
  fitness: "| FF-101 | Artwork belongs to a job | test/print.test.mjs |",
  examples: { reject: "reject a shared logo", allow: "print the client artwork" },
  registration: { path: "test/index.mjs", content: registration + 'import "./print.test.mjs";\n' },
  check: {
    path: "test/print.test.mjs",
    content: `import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { print } from "../engine.mjs";
const job = JSON.parse(readFileSync("job.json", "utf8"));
test("reject a shared logo", () => assert.equal(print({}), null));
test("print the client artwork", () => assert.equal(print(job), job.logo));
`,
  },
};
const originalLesson = `---
doc: retrospective
promotionFrom: 1
---
### R1 · Keep client data in the print job
- **Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Promoted to:** none
- **What happened:** ${proposal.wording}
`;

async function printingService(body) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-print-"));
  const cwd = path.join(root, "project");
  // The fictional operator works in a separate project, even when AOF drives this suite.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("AOF_")));
  env.AOF_GLOBAL_HOME = path.join(root, "home");
  const git = (...args) => execute("git", args, { cwd, env });
  const write = (file, data) => writeFile(path.join(cwd, file), data);
  const read = file => readFile(path.join(cwd, file), "utf8");
  try {
    for (const dir of [item, ".aof", "test"]) await mkdir(path.join(cwd, dir), { recursive: true });
    await write(".aof/aof.config.json", JSON.stringify({
      memory: { backend: "none" },
      work: { dir: "./work", test: {
        command: "node", args: runner, selectArgs: ["{file}"], roots: ["test"],
        deadlineMs: 15000, report: { format: "tap" },
      } },
    }));
    await write(`${item}/SPEC.md`, "---\ntype: milestone\nnumber: 01\nslug: printing\ntitle: Printing\nstatus: done\n---\n");
    await write(register, originalRegister);
    await write(lesson, originalLesson);
    await write("proposal.json", JSON.stringify(proposal));
    await write("engine.mjs", engine);
    await write("job.json", client("Oak Library"));
    await write(proposal.registration.path, registration);
    await git("init", "-q");
    await git("add", ".");
    const commit = () => git("-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "Print jobs");
    await commit();
    const ctx = { workspace: await application.loadWorkspace(cwd, undefined, { env }), env, globalWorkStoreOptions: { env } };
    const command = application.getCommand("guardrail");
    const act = (action, options = {}) => application.invoke(command.id, command.cli.argv([action, "01/R1"], options), ctx);
    const propose = () => act("propose", { input: "proposal.json" });
    await body({ root, cwd, env, read, write, git, commit, act, propose });
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
}

export const guardrailTests = [
  {
    name: "231/00 E1 E3 · Propose twice, defer and decline without changing the printing service",
    run: () => printingService(async ({ act, propose, read, git }) => {
      assert.deepEqual((await act("inspect")).controls, []);
      const first = await propose();
      const { revision, history } = await propose();
      assert.ok(revision);
      assert.equal(revision, first.revision);
      assert.deepEqual(history, first.history);
      const review = await act("inspect");
      assert.equal(review.status, "proposed");
      for (const [field, value] of Object.entries(proposal)) assert.deepEqual(review.proposal[field], value, field);
      await act("defer", { revision, reason: "Wait for the print team" });
      await act("decline", { revision, reason: "The contract is changing" });
      const decision = await act("inspect");
      assert.equal(decision.status, "declined");
      assert.equal(decision.protected, false);
      assert.deepEqual(decision.history.slice(-2).map(change => change.reason), ["Wait for the print team", "The contract is changing"]);
      assert.equal((await git("diff", "HEAD")).stdout, "");
      await assert.rejects(read(proposal.check.path), { code: "ENOENT" });
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });
    }),
  },
  {
    name: "231/00 E5 E6 · A verified print check survives a fresh checkout and a renamed library, then can be reverted",
    run: () => printingService(async ({ root, cwd, env, act, propose, read, write, git, commit }) => {
      const { revision } = await propose();
      const approved = await act("approve", { revision });
      assert.equal(approved.protected, false);
      assert.equal(await read(lesson), originalLesson);
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });

      // The project reviewer lands the exact edits outside the guardrail command.
      for (const edit of [proposal.check, proposal.registration]) await write(edit.path, edit.content);
      await write(register, originalRegister + proposal.fitness + "\n");
      const proof = await act("verify", { revision, run: true });
      assert.equal(proof.protected, true, JSON.stringify(proof));
      assert.equal(await read(".runner-started"), "yes");
      const repeated = await propose();
      assert.equal(repeated.revision, revision);
      assert.deepEqual(repeated.history, proof.history);
      assert.equal((await act("inspect")).protected, true);
      assert.equal(await read(lesson), originalLesson.replace("none", "control:01/FF-101"));

      await git("add", ".aof", "work", "test");
      await commit();
      const fresh = path.join(root, "fresh");
      await git("clone", "-q", "--no-local", cwd, fresh);
      const config = JSON.parse(await readFile(path.join(fresh, ".aof/aof.config.json"), "utf8"));
      assert.equal(config.memory.backend, "none");
      const run = () => execute(process.execPath, config.work.test.args, { cwd: fresh, env });
      for (const library of ["Oak Library", "Birch Library"]) {
        await writeFile(path.join(fresh, "job.json"), client(library));
        await writeFile(path.join(fresh, "engine.mjs"), engine);
        const { stdout } = await run();
        assert.match(stdout, /ok \d+ - print the client artwork/);
        const embedded = engine.replace("null", JSON.stringify(`${library} logo`));
        await writeFile(path.join(fresh, "engine.mjs"), embedded);
        await assert.rejects(run(), error => {
          assert.equal(error.code, 1);
          assert.match(error.stdout, /not ok \d+ - reject a shared logo/);
          assert.ok(error.stdout.includes(`${library} logo`));
          return true;
        });
      }

      // Each missing piece alone invalidates the earlier proof.
      await write(proposal.registration.path, registration);
      assert.equal((await act("inspect")).protected, false, "disabled registration");
      await write(proposal.registration.path, proposal.registration.content);
      await write(register, originalRegister);
      assert.equal((await act("inspect")).protected, false, "missing fitness row");
      await write(register, originalRegister + proposal.fitness + "\n");
      await unlink(path.join(cwd, proposal.check.path));
      assert.equal((await act("inspect")).protected, false, "missing check");
      await write(proposal.registration.path, registration);
      await write(register, originalRegister);
      const reverted = await act("revert", { revision, reason: "Printing moved to another project" });
      assert.equal(reverted.status, "reverted");
      assert.equal(reverted.protected, false);
      assert.equal(await read(lesson), originalLesson);
      assert.deepEqual(reverted.history.slice(0, proof.history.length), proof.history);
      assert.equal(reverted.history.at(-1).reason, "Printing moved to another project");
    }),
  },
];
