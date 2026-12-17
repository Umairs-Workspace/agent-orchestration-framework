import assert from "node:assert/strict";
import { mkdir, symlink, unlink } from "node:fs/promises";
import { defaultApplication as app } from "aof/default-application";
import { archiveGuidance, archiveProject } from "../support/archive-guidance.mjs";

const apply = (target, options = {}) => app.invoke("assets:apply", { target, ...options }, {});
const agents = "src/archive/AGENTS.md";
const operator = "Follow the archive team's conventions.\n";
const claudeFile = result => {
  assert.ok(result.actions, JSON.stringify(result.report));
  const rules = result.actions.filter(a => a.path.startsWith(".claude/rules/"));
  assert.equal(rules.length, 1);
  return rules[0].path;
};

export const guidanceRuleTests = [
  {
    name: "235/00 E2 · A single runtime lapse restores local recall until the reviewed rule is back",
    run: () => archiveProject(async ({ projectRoot, ctx, approve, act, file, read, write }) => {
      await approve();
      await write(agents, operator);
      const rule = claudeFile(await apply(projectRoot));
      const claudeText = await read(rule);
      const codexText = await read(agents);
      ctx.workspace.config.memory = { backend: "local", recall: { pick: { enabled: false } } };
      await app.invoke("memory", { verb: "ingest" }, ctx);
      async function check(claude, codex) {
        const result = await act("diagnose");
        assert.deepEqual(result.delivery, { claude, codex });
        const expected = claude === "current" ? codex : claude;
        assert.equal(result.diagnosis, expected);
        assert.equal(result.protected, expected === "current");
        const recall = await app.invoke("memory", { verb: "recall", query: "archive", block: true }, ctx);
        assert.deepEqual(recall.result.records.map(record => record.id), result.protected ? [] : ["R1"]);
      }
      await write(agents, codexText + "More operator notes.\n");
      await check("current", "current");
      await unlink(file(rule));
      await check("absent", "current");
      await write(rule, claudeText.replace("src/archive/**", "src/other/**"));
      await check("stale", "current");
      await write(rule, claudeText);
      await write(agents, codexText.replace(archiveGuidance.rule, "Obsolete.") + archiveGuidance.rule);
      await check("current", "stale");
      await write(agents, operator);
      await check("current", "absent");
      await write(agents, codexText);
      await check("current", "current");
    }),
  },
  {
    name: "235/00 E2 · Every selector must arrive, including shared Codex blocks and linked Claude files",
    run: () => archiveProject(async ({ projectRoot, approve, act, file, read, write }) => {
      await approve({ paths: ["src/archive/*.mjs", "src/archive/*.ts", "src/batch"] });
      const result = await apply(projectRoot);
      const rules = result.actions.filter(a => a.path.startsWith(".claude/rules/"));
      assert.equal(rules.length, 3);
      assert.deepEqual((await act("diagnose")).delivery, { claude: "current", codex: "current" });
      await unlink(file("src/batch/AGENTS.md"));
      assert.deepEqual((await act("diagnose")).delivery, { claude: "current", codex: "absent" });
      const rule = rules.at(-1).path;
      await write("copy.md", await read(rule));
      await unlink(file(rule));
      await symlink(file("copy.md"), file(rule), "file");
      assert.deepEqual((await act("diagnose")).delivery, { claude: "stale", codex: "absent" });
    }),
  },
  {
    name: "232/01 E1 · Applying a reviewed rule gives Claude and Codex scoped instructions without changing source configuration",
    run: () => archiveProject(async ({ projectRoot, approve, propose, read, write }) => {
      const config = await read(".aof/aof.config.json");
      await propose();
      const preview = await apply(projectRoot, { dryRun: true });
      assert.ok(preview.actions, JSON.stringify(preview.report));
      assert.ok(!preview.actions.some(a => a.resource?.kind === "rule"));
      await approve();
      await write(agents, operator);
      const result = await apply(projectRoot);
      const claude = await read(claudeFile(result));
      assert.match(claude, /src\/archive\/\*\*/);
      const codex = await read(agents);
      assert.ok(codex.startsWith(operator));
      for (const text of [claude, codex]) {
        assert.ok(text.includes(archiveGuidance.rule));
        assert.ok(text.includes("archive downloads"));
        assert.ok(text.includes("refine"));
        assert.ok(!text.includes("You copied our own manifest."));
      }
      await assert.rejects(read("AGENTS.md"), { code: "ENOENT" });
      assert.equal(await read(".aof/aof.config.json"), config);
    }),
  },
  {
    name: "232/01 E1 · A file glob loses precision on Codex and strict application stops before writing",
    run: () => archiveProject(async ({ projectRoot, approve, read }) => {
      const glob = "src/archive/*.mjs";
      await approve({ paths: [glob] });
      const strict = await apply(projectRoot, { strict: true });
      assert.equal(strict.mode, "strict-failed");
      assert.ok(strict.adapterWarnings.some(w => w.runtime === "codex" && w.kind === "rule"));
      await assert.rejects(read(agents), { code: "ENOENT" });
      const result = await apply(projectRoot);
      assert.ok((await read(claudeFile(result))).includes(glob));
      assert.ok((await read(agents)).includes(glob));
      await assert.rejects(read("AGENTS.md"), { code: "ENOENT" });
    }),
  },
  {
    name: "FF-23202 · 232/01 E2 · Repeated application and withdrawal preserve operator text around managed guidance",
    run: () => archiveProject(async ({ projectRoot, approve, act, read, write }) => {
      await write(agents, operator);
      const revision = await approve();
      const first = await apply(projectRoot);
      const content = await read(agents);
      await apply(projectRoot);
      assert.equal(await read(agents), content);
      await write(agents, content + "New operator note.\n");
      await act("revert", { revision, reason: "Supplier retired" });
      await apply(projectRoot);
      assert.equal(await read(agents), operator + "New operator note.\n");
      await assert.rejects(read(claudeFile(first)), { code: "ENOENT" });
    }),
  },
  {
    name: "FF-23202 · 232/01 E2 · Unowned and drifted Claude instructions cannot be taken over by guidance",
    run: () => archiveProject(async ({ projectRoot, approve, read, write, file, act }) => {
      const revision = await approve();
      const rule = claudeFile(await apply(projectRoot, { dryRun: true }));
      await write(rule, operator);
      for (const force of [false, true]) {
        await assert.rejects(apply(projectRoot, { force }));
        assert.equal(await read(rule), operator);
        await assert.rejects(read(agents), { code: "ENOENT" });
      }
      await unlink(file(rule));
      await apply(projectRoot);
      await write(rule, operator);
      await assert.rejects(apply(projectRoot, { force: true }));
      assert.equal(await read(rule), operator);
      await act("revert", { revision, reason: "Retire" });
      const preview = await apply(projectRoot, { force: true, dryRun: true });
      assert.ok(preview.actions.some(a => a.path === rule && ["conflict", "drift-warning"].includes(a.action)));
      assert.equal(await read(rule), operator);
    }),
  },
  {
    name: "FF-23202 · 232/01 E2 · A linked Claude rule directory cannot redirect project instructions",
    run: () => archiveProject(async ({ projectRoot, approve, file, read }) => {
      await approve();
      const rule = claudeFile(await apply(projectRoot, { dryRun: true }));
      await mkdir(file(".claude"));
      await mkdir(file("unowned"));
      await symlink(file("unowned"), file(".claude/rules"), "junction");
      await assert.rejects(apply(projectRoot));
      await assert.rejects(read(rule), { code: "ENOENT" });
    }),
  },
];
