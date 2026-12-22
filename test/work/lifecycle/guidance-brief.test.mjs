import assert from "node:assert/strict";
import { defaultApplication as app } from "aof/default-application";
import { archiveGuidance, archiveProject } from "../../support/archive-guidance.mjs";

const ref = "03/01";
const parent = "work/03_milestone_integration";
const story = parent + "/stories/01_story_connector";
const command = app.getCommand("guardrail");
const integration = body => archiveProject(async fx => {
  await fx.write(parent + "/SPEC.md", "---\ntype: milestone\nnumber: 03\ntitle: Integration\nstatus: in-progress\nschema: 1\n---\n");
  const draft = (extra = "files: [src/archive/connector.mjs]") => fx.write(story + "/STORY.md",
    "---\ntype: story\nnumber: 01\nparent: 03\ntitle: Replace archive connector\nstatus: in-progress\nschema: 1\n" + extra + "\n---\n");
  await draft();
  const invoke = (action, options) => app.invoke("guardrail", command.cli.argv([action, ref], { phase: "build", ...options }), fx.ctx);
  const cite = async (revision, extra = {}) => {
    await fx.write("citation.json", JSON.stringify({ lesson: "01/R1", revision, kind: "peer-implementation",
      source: "supplier/archive/download.go#Batch", claim: archiveGuidance.claim, ...extra }));
    return invoke("evidence", { input: "citation.json" });
  };
  await body({ ...fx, draft, brief: options => invoke("brief", options), cite });
});

export const guidanceBriefTests = [
  {
    name: "232/02 · a build brief finds a prior incident by story path before any rule is approved",
    run: () => integration(async ({ write, brief, draft }) => {
      const old = "work/02_milestone_panel";
      await write(old + "/SPEC.md", "---\ntype: milestone\nnumber: 02\nstatus: done\n---\n");
      await write(old + "/stories/04_story_viewers/STORY.md",
        "---\ntype: story\nparent: 02\nnumber: 04\nstatus: done\nreads:\n  - src/archive/connector.mjs\n---\n");
      const lesson = ["## R1 · Check access", "**Kind:** mistake · **Stage:** build",
        "**What happened:** 02/04 broke the shared page.", "**Lesson:** Check a viewer.",
        "**Refs:** test/shell.mjs", ""].join("\n");
      await write(old + "/RETROSPECTIVE.md", lesson + lesson.replace("R1", "R2").replace("02/04", "02/040") +
        lesson.replace("R1", "R3").replace("build", "refine"));
      const result = await brief();
      assert.deepEqual(result.matches, []);
      assert.deepEqual(result.relatedLessons.map(row => row.source), ["02/R1"]);
      assert.match(result.text, /advisory only[\s\S]*Check a viewer.*test\/shell.mjs/u);
      assert.equal((await brief({ phase: "review" })).relatedLessons, undefined);
      await draft("files: [src/archive/connector.mjs.bak]\nreads: [src/archive/connector.mjs]");
      assert.equal((await brief()).relatedLessons, undefined);
      assert.equal((await brief({ area: "src/archive/connector.mjs" })).relatedLessons[0].source, "02/R1");
    }),
  },
  {
    name: "234/00 · a twice-resumed gate gives one result and its guidance, with no credit for an orphan",
    run: () => integration(async ({ approve, ctx, write }) => {
      const revision = await approve({ paths: ["work"], phases: ["verify"], decisions: ["launch a counted regression gate"] });
      const { appendRegressionRow, parseRegressionRows, regressionLaunchRows } =
        await import("../../../packages/work/src/regression-record.mjs");
      const at = n => "2026-12-20T15:0" + n + ":00.000Z";
      const row = (n, result, commit = "a") => ({ commit: commit.repeat(40), instant: at(n), scope: "all",
        result, detail: n ? "resumed from " + at(n - 1) + ": 1 of 2 units re-run" : "not finished: reader" });
      const preview = async rows => {
        const log = rows.reduce((text, r) => appendRegressionRow(text, r), null);
        await write(parent + "/REGRESSION.md", log);
        assert.equal(regressionLaunchRows(parseRegressionRows(log)).length, rows[0].instant === at(0) ? 1 : 0);
        return (await app.invoke("guardrail", { action: "evaluate", source: "03" }, ctx)).packet;
      };
      const start = row(0, "not-finished"), midway = row(1, "not-finished");
      for (const result of ["green", "red"]) {
        const packet = await preview([start, midway, row(2, result)]);
        assert.deepEqual(packet.checks.map(c => [c.instant, c.result]), [[at(2), result]]);
        assert.equal(packet.gateGuidance[0].revision, revision);
        assert.equal(packet.earlier[0].id, "01/R1");
        assert.ok(!packet.gaps.some(g => g.includes("REGRESSION.md") || g.includes("No executed checks")));
      }
      for (const rows of [[start, midway], [row(1, "green")], [start, row(2, "green")], [start, row(1, "green", "b")]]) {
        const packet = await preview(rows);
        assert.equal(packet.checks.length, 0);
        assert.equal(packet.gateGuidance, undefined);
      }
    }),
  },
  {
    name: "232/02 and 234/00 · verification and evaluation retain an approved launch rule outside the product areas",
    run: () => integration(async ({ approve, ctx, brief, write, read }) => {
      const revision = await approve({ paths: ["work"], phases: ["verify"], decisions: ["launch a counted regression gate"] });
      const verify = source => app.invoke("guardrail", { action: "brief", source, phase: "verify" }, ctx);
      assert.deepEqual((await brief({ phase: "verify" })).matches, []);
      assert.equal((await verify("03")).matches[0].revision, revision);
      const preview = async () => (await app.invoke("guardrail", { action: "evaluate", source: "03" }, ctx)).packet;
      assert.equal((await preview()).gateGuidance, undefined);
      const { appendRegressionRow } = await import("../../../packages/work/src/regression-record.mjs");
      await write(parent + "/REGRESSION.md", appendRegressionRow(null, { commit: "a".repeat(40),
        instant: "2026-12-19T17:48:39.347Z", scope: "all", result: "red", detail: "reader check" }));
      const packet = await preview();
      assert.equal(packet.gateGuidance[0].revision, revision);
      assert.equal(packet.earlier[0].id, "01/R1");
      assert.equal(packet.checks[0].result, "red");
      const spec = parent + "/SPEC.md";
      await write(spec, await read(spec) + "## Testing\nRegression: targeted\nRationale: One reader\n- Suite: test/reader.test.mjs\n");
      assert.deepEqual((await verify("03")).matches, []);
    }),
  },
  {
    name: "FF-23203 · 232/02 E2 · Reassess the discovered boundary, require decision, area and phase together",
    run: () => integration(async ({ approve, draft, brief, act }) => {
      const revision = await approve({ paths: ["src/archive/**/*.mjs", "src/archive/*.mjs"] });
      await draft("files: [docs/readme.md]");
      assert.equal((await brief()).text, "");
      assert.equal((await brief({ area: "src/archives/api.mjs" })).text, "");
      assert.equal((await brief({ area: "src/archive/api.md" })).text, "");
      const discovered = await brief({ phase: "refine", area: "src/archive/peer/api.mjs" });
      assert.equal(discovered.matches.length, 1);
      assert.match(discovered.text, /01\/R1 matches replace archive connector in src\/archive\/\*\*\/\*\.mjs during refine/);
      await draft("files: [src/archive/api.mjs]\ndecisions: [document archive downloadsX]");
      assert.equal((await brief()).text, "");
      await draft();
      assert.equal((await brief({ phase: "review" })).text, "");
      const match = await brief({ decision: "archive downloads" });
      assert.equal(match.matches.length, 1);
      assert.equal(match.text.split(archiveGuidance.rule).length, 2);
      await act("revert", { revision, reason: "Retired interface" });
      assert.equal((await brief()).text, "");
    }),
  },
  {
    name: "FF-23203 · 232/02 E3 · Direct entry and status retain independent evidence until a reviewer can assess it",
    run: () => integration(async ({ approve, ctx, cite, read }) => {
      const revision = await approve();
      const unresolved = await app.invoke("work:build", { ref: "99" }, ctx);
      assert.equal(unresolved.command, "/aof:build 99");
      assert.equal(unresolved.guidance, undefined);
      const direct = async phase => {
        const id = "work:" + phase;
        const result = await app.invoke(id, { ref }, ctx);
        return app.getCommand(id).cli.render(result);
      };
      for (const phase of ["build", "refine", "status"]) assert.match(await direct(phase), /Missing independent evidence/);
      const supplied = await cite(revision);
      assert.equal(supplied.matches[0].evidence.claim, archiveGuidance.claim);
      await cite(revision);
      assert.equal(JSON.parse(await read(story + "/execution/guidance-evidence.json")).length, 1);
      for (const phase of ["build", "refine", "status"]) {
        const text = await direct(phase);
        assert.match(text, /supplier\/archive\/download.go#Batch/);
        assert.match(text, /review/i);
        assert.doesNotMatch(text, /Missing independent evidence/);
      }
    }),
  },
  {
    name: "FF-23203 · 232/02 E4 · Reject a copied fixture, a different claim and a stale citation",
    run: () => integration(async ({ approve, act, brief, cite }) => {
      const revision = await approve();
      await assert.rejects(cite(revision, { kind: "local-fixture", source: "our-manifest.json" }), /peer-implementation/);
      await assert.rejects(cite(revision, { claim: "The API is fast." }), /No matching/);
      assert.equal((await brief()).matches[0].evidence, null);
      await cite(revision);
      await act("revert", { revision, reason: "Supplier changed" });
      const next = await approve({ question: "Does the new endpoint behave the same way?" });
      assert.notEqual(next, revision);
      await assert.rejects(cite(revision), /No matching/);
      assert.equal((await brief()).matches[0].evidence, null);
      await cite(next, { kind: "observed-interaction", source: "exchange 44 with the supplier" });
      assert.equal((await brief()).matches[0].evidence.kind, "observed-interaction");
    }),
  },
];
