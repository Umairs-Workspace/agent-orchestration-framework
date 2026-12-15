import assert from "node:assert/strict";
import path from "node:path";
import { withExamplesProject, mapOf, R, E, Q, QUESTIONS } from "../examples/doctor-examples-lane.test.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { readDecisions, decisionNamed, decisionSummary } from "@aof/contracts/decision-record";
import { artifactEntry } from "@aof/work/artifacts";

const template = new URL("../../packages/acd/assets/templates/milestone/DECISIONS.md", import.meta.url);
const installed = new URL("../../.aof/templates/work/milestone/DECISIONS.md", import.meta.url);

export const workDecisionsTests = [{
  name: "213/01 doctor keeps an open question open beside a decision register",
  run: () => withExamplesProject({ examples: { enabled: true }, milestone: "7", story: "2" }, async fx => {
    const text = await readFile(template, "utf8");
    const file = path.join(fx.milestone.dir, "DECISIONS.md");
    await writeFile(file, text);
    await fx.writeMap(fx.s04, mapOf(R(1, E(1)), QUESTIONS(Q(2, "business", "open"))));
    const doctor = () => fx.cli("work", "doctor", fx.s04.ref, "--json").json;
    const complete = doctor();
    assert.ok(complete.findings.some(row => row.code === "example-question-open" && row.message.includes("Q2")));
    assert.ok(complete.findings.every(row => !row.code.startsWith("decision-") && row.code !== "example-provenance-unanchored"));
    await writeFile(file, text + "\n" + text + "\n## D3 · Missing a decision\n");
    const incomplete = doctor();
    assert.equal(incomplete.healthy, false);
    assert.ok(incomplete.findings.some(row => row.code === "decision-duplicate" && row.message.includes("D1")));
    assert.ok(incomplete.findings.some(row => row.code === "decision-incomplete" && row.message.includes("D3")));
  }),
}, {
  name: "213/01 a decision has five required fields and at least one evidence pointer",
  async run() {
    const source = await readFile(template, "utf8");
    const entry = text => decisionNamed(readDecisions(text), "D1");
    const full = entry(source);
    assert.equal(full.settles, "7/2 Q2");
    assert.equal(full.complete, true);
    for (const key of ["settles", "decision", "evidence", "why", "taken"]) {
      const omitted = source.replace(new RegExp(`^- \\*\\*${key}:\\*\\*.*$`, "imu"), "");
      assert.deepEqual(entry(omitted).missing, [key]);
    }
    for (const [value, pointers] of [["", []], ["none", []], ["none — nothing in the record bore on it", []],
      [" ; ", []], ["SPEC.md#scope;", ["SPEC.md#scope"]], ["SPEC.md#scope; session abc 2026-11-29", ["SPEC.md#scope", "session abc 2026-11-29"]]]) {
      const result = entry(source.replace("- **Evidence:** SPEC.md#scope", "- **Evidence:** " + value));
      assert.deepEqual(result.evidence, pointers);
      assert.equal(result.complete, pointers.length > 0);
    }
    assert.deepEqual(entry(source.replace(/^- \*\*Decision:\*\*.*$/mu, "- **Decision:** ")).missing, ["decision"]);
    assert.deepEqual(readDecisions(source), readDecisions(source.replaceAll("\n", "\r\n")));
  },
}, {
  name: "213/01 unique positive D identifiers resolve, comments and duplicate headings do not",
  run() {
    for (const id of ["D1", "D12", "D0", "D01", "d1", "F1"]) {
      const register = readDecisions(`## ${id} · question`);
      assert.equal(Boolean(decisionNamed(register, id)), ["D1", "D12"].includes(id));
    }
    const duplicate = readDecisions("## D2 · First\n## D2 · Second");
    assert.deepEqual(duplicate.duplicates, ["D2"]);
    assert.equal(decisionNamed(duplicate, "D2"), null);
    for (const text of ["", "a document", "<!--\n## D1 · hidden", "<!--\n## D1 · hidden\n-->"]) {
      assert.deepEqual(readDecisions(text), { entries: [], duplicates: [] });
    }
  },
}, {
  name: "213/01 the installed milestone template and artifact resolve to the documented register",
  async run() {
    assert.deepEqual(artifactEntry("DECISIONS"), { name: "DECISIONS", file: "DECISIONS.md" });
    const source = await readFile(template, "utf8");
    assert.ok(source.startsWith("---\ndoc: decisions\n---"));
    assert.ok((await readFile(installed, "utf8")).endsWith(source));
    assert.equal(decisionNamed(readDecisions(source), "D1").complete, true);
  },
}];

import { compareDecisionRevision, decisionRevision, readDecisionRevision } from "@aof/work/decision-review";
import { decisionsLane } from "../../packages/work/src/doctor/decisions.mjs";

const choice = (id, stage, taken = "session sample 2026-12-12", decision = "Allow five loans") => [
  "## " + id + " · Loan limit?",
  "- **Settles:** 7/2 Q1", "- **Decision:** " + decision, "- **Evidence:** SPEC.md#loans",
  "- **Why:** lower latency", "- **Taken:** " + taken, ...(stage ? ["- **Stage:** " + stage] : []), "",
].join("\n");
const first = choice("D1"), second = choice("D2", "refine");
const adr = "## ADR-001 · Storage\nDecision text\n", other = "## ADR-002 · Cache\nAlternatives considered\n";
const revision = (decisions = first, architecture = "", runs = []) => decisionRevision({ owner: "7", architecture, decisions, runs });
const clean = current => ({ ...current, kind: "decision-review", verdict: "clean" });

const orderDecision = [
  "## D1 · Which sort should the export check exercise?",
  "- **Stage:** verify",
  "- **Settles:** Visible loans in display order",
  "- **Decision:** Exercise a descending sort.",
  "- **Evidence:** SPEC.md#acceptance",
  "- **Why:** The default sort can hide an ordering defect.",
  "- **Assumption:** Storage and display order differ.",
  "- **Check:** Compare row ids on screen with insertion order before downloading.",
  "- **Taken:** run 20261214T100000000Z-0001",
  "",
].join("\n");

workDecisionsTests.push({
  name: "236/01 E1 · inspection distinguishes a choice, its assumption, the proposed check and its evidence",
  run() {
    const register = readDecisions(orderDecision);
    const entry = decisionNamed(register, "D1");
    assert.equal(entry.complete, true);
    assert.equal(entry.question, "Which sort should the export check exercise?");
    assert.equal(entry.stage, "verify");
    assert.equal(entry.decision, "Exercise a descending sort.");
    assert.deepEqual(entry.evidence, ["SPEC.md#acceptance"]);
    assert.equal(entry.why, "The default sort can hide an ordering defect.");
    assert.equal(entry.taken, "run 20261214T100000000Z-0001");
    assert.equal(entry.assumption, "Storage and display order differ.");
    assert.equal(entry.check, "Compare row ids on screen with insertion order before downloading.");
    assert.deepEqual(decisionSummary(register), { count: 1, activeIds: ["D1"], assumptionIds: ["D1"] });
    const confirmed = readDecisions(orderDecision + "- **Resolution:** run 48 check 1; export.csv\n");
    assert.deepEqual(decisionNamed(confirmed, "D1").resolution, ["run 48 check 1", "export.csv"]);
    assert.deepEqual(decisionSummary(confirmed), { count: 1, activeIds: ["D1"], assumptionIds: [] });
  },
}, {
  name: "236/01 E2 · an unanswered scope question stays in STATE and holds the affected story",
  run: () => withExamplesProject({ examples: { enabled: true } }, async fx => {
    const question = "Do visible loans include every matching page or only the current page?";
    const state = `## Blockers\n\n- ${fx.s04.ref} Q1 · ${question}\n`;
    const file = path.join(fx.milestone.dir, "STATE.md");
    await writeFile(file, state);
    await fx.writeMap(fx.s04, mapOf(R(1, E(1)), QUESTIONS(Q(1, "business", "open").replace("question 1?", question))));
    const { findings } = fx.cli("work", "doctor", fx.s04.ref, "--json").json;
    assert.ok(findings.some(f => f.code === "example-question-open" && f.severity === "error" && f.message.includes("Q1")));
    assert.equal(await readFile(file, "utf8"), state);
    await assert.rejects(readFile(path.join(fx.milestone.dir, "DECISIONS.md")), { code: "ENOENT" });
    const instructions = await readFile(template, "utf8");
    assert.match(instructions, /unresolved material question[^.]*STATE\.md[^.]*\b(?:hold|pause|block)s?\b/iu);
  }),
}, {
  name: "236/01 E4 · the operator's correction changes the active scope and preserves the original choice",
  run() {
    const original = choice("D1", "refine", "run initial", "Export every matching loan.")
      .replace("Loan limit?", "Which matching loans are visible?")
      + "- **Assumption:** All results fit on the current page.\n";
    for (const field of ["Decision", "Settles"]) {
      const answer = "session operator 2026-12-15T10:00:00Z";
      const correction = choice("D2", "refine", "run corrected", "Export only the current page.")
        .replace("Loan limit?", "Which matching loans are visible?")
        .replace("SPEC.md#loans", answer)
        .replace(`**${field}:**`, `**${field}:** Supersedes D1.`);
      const register = readDecisions(original + correction);
      assert.deepEqual(decisionNamed(register, "D1"), decisionNamed(readDecisions(original), "D1"));
      const current = decisionNamed(register, "D2");
      assert.match(current.decision, /only the current page/u);
      assert.deepEqual(current.evidence, [answer]);
      assert.equal(current.taken, "run corrected");
      assert.deepEqual(decisionSummary(register), { count: 2, activeIds: ["D2"], assumptionIds: [] });
    }
  },
}, {
  name: "236/01 E5 · changing only the assumption, proposed check or resolution requires fresh review",
  run() {
    const source = choice("D1", "refine", "run design", "Export every matching loan.")
      .replace("Loan limit?", "Which matching loans are visible?") + "- **Assumption:** There is one visible page.\n"
      + "- **Check:** Inspect page count.\n";
    for (const [before, after] of [
      [source, source.replace("one visible page", "more than one visible page")],
      [source, source.replace("Inspect page count", "Compare visible ids")],
      [source, source + "- **Resolution:** run 48 check 1\n"],
      [source + "- **Resolution:** run 48 check 1\n", source + "- **Resolution:** run 49 check 1\n"],
    ]) {
      const evidence = clean(revision(before + second));
      assert.equal(compareDecisionRevision(revision(before + second), { evidence }).state, "covered");
      const updated = compareDecisionRevision(revision(after + second), { evidence });
      assert.deepEqual(updated.edited, ["D1"]);
      assert.equal(updated.state, "outstanding");
      assert.equal(updated.owed, true);
    }
  },
}, {
  name: "236/01 E6 · a clean review recorded before optional assumption fields still covers the same decision",
  run() {
    // Fixed evidence from the pre-236 reader for the legacy fixture above.
    const evidence = {
      kind: "decision-review", owner: "7", verdict: "clean",
      revision: "38c9b250dc320c3d450331421c29a557123fb773cc93ed571293c9aa34e535fb",
      members: [{ kind: "decision", id: "D1", hash: "83b818d9a867815227f92c012d100d55b8aece92b628652d6d79376662f837cb" }],
    };
    const result = compareDecisionRevision(revision(first), { evidence });
    assert.equal(result.state, "covered");
    assert.equal(result.owed, false);
    assert.deepEqual(result.members, evidence.members);
  },
}, {
  name: "236/01 damaged registers cannot produce a clean summary",
  run() {
    for (const text of [first + first, first + "## D0 · Invalid\n", orderDecision + "- **Assumption:** Different.\n",
      orderDecision.replace("Storage and display order differ.", ""), orderDecision + "- **Resolution:** none\n"]) {
      assert.equal(decisionSummary(readDecisions(text)), null);
    }
    const ordered = choice("D9", "refine") + orderDecision + choice("D3", "refine") + "- **Assumption:** One page.\n";
    assert.deepEqual(decisionSummary(readDecisions(ordered)), {
      count: 3, activeIds: ["D9", "D1", "D3"], assumptionIds: ["D1", "D3"],
    });
  },
});

workDecisionsTests.push({
  name: "230/02 task00 E1 E2 E3 · siblings share the owner's documents, standalone and unrelated evidence stay distinct",
  async run() {
    const read = async file => file.endsWith("ARCHITECTURE.md") ? adr : first;
    const owner = await readDecisionRevision({ ref: "7", dir: "/work/7", type: "milestone" }, { read });
    const evidence = clean(owner);
    for (const ref of ["7/2", "7/3"]) {
      const current = await readDecisionRevision({ ref, dir: "/work/7/stories/" + ref.split("/")[1], type: "story" }, {
        read: file => { assert.equal(path.basename(path.dirname(file)), "7"); return read(file); },
      });
      assert.deepEqual(current, owner);
      assert.equal(compareDecisionRevision(current, { evidence }).state, "covered");
      for (const kind of ["code-review", "security-review"]) assert.ok(compareDecisionRevision(current, { evidence: { ...evidence, kind } }).owed);
    }
    const standalone = await readDecisionRevision({ ref: "8", dir: "/work/8", type: "story" }, { read });
    assert.notEqual(standalone.revision, owner.revision);
    assert.equal(compareDecisionRevision(standalone, { evidence }).state, "outstanding");
    const check = extra => compareDecisionRevision(standalone, { evidence: { ...clean(standalone), ...extra } }).state;
    assert.equal(check({}), "covered");
    assert.equal(check({ verdict: "waived", reason: "operator exception" }), "waived");
    assert.equal(check({ verdict: "waived", reason: " " }), "outstanding");
    assert.equal(check({ verdict: "waived", reason: "old", revision: owner.revision }), "outstanding");
    for (const type of ["chore", "spike"]) {
      assert.equal(compareDecisionRevision(await readDecisionRevision({ type, ref: "10" })).state, "exempt");
    }
    assert.equal(compareDecisionRevision(revision("")).state, "exempt");
  },
}, {
  name: "230/02 F-35 · prose between indented diagram fences affects review",
  run() {
    for (const marker of ["```", "~~~~"]) {
      const block = adr + "  " + marker + "mermaid\nA-->B\n  " + marker + "\nLimit to five loans.\n" + marker + "dot\nC\n" + marker + "\n";
      const current = revision("", block);
      assert.equal(revision("", block.replace("A-->B", "B-->A")).revision, current.revision);
      assert.notEqual(revision("", block.replace("five", "six")).revision, current.revision);
      const commented = block.replace("Limit", "<!--\n" + marker + " mermaid\n-->\nLimit");
      assert.notEqual(revision("", commented).revision, revision("", commented.replace("five", "six")).revision);
      // A comment opener inside a diagram is diagram text, not the start of a comment.
      const literal = block.replace("A-->B", "A-->B\n%% <!--").replace(marker + "dot\nC", marker + "dot\nC-->D");
      assert.notEqual(revision("", literal).revision, revision("", literal.replace("five", "six")).revision);
      assert.equal(revision("", literal).revision, revision("", literal.replace("C-->D", "D-->C")).revision);
      // An unclosed diagram keeps its text in the review.
      const open = adr + marker + "mermaid\nA-->B\nLimit to five loans.\n";
      assert.notEqual(revision("", open).revision, revision("", open.replace("five", "six")).revision);
      // A comment still hides its own text, across lines and beside visible prose.
      const note = adr + "Limit <!-- draft\nnote --> to five loans.\n";
      assert.equal(revision("", note).revision, revision("", note.replace("draft", "final")).revision);
      assert.notEqual(revision("", note).revision, revision("", note.replace("five", "six")).revision);
    }
  },
}, {
  name: "230/02 F-36 F-37 · an operational replacement needs matching reviewed content",
  run() {
    for (const target of ["D1", "**D1**", "`D1`", "_D1_"]) {
      const operational = first + choice("D4", "build", "run four", "Replaces " + target + " with six loans");
      const register = operational + choice("D5", "refine", "run five", "Supersedes D1 with six loans");
      assert.equal(revision(operational).revision, null);
      assert.ok(revision(register).revision);
      assert.equal(revision(register.replace("six", "seven")).revision, null);
      const same = register.replaceAll("7/2 Q1", "Replaces D1");
      assert.ok(revision(same).revision);
      const changed = same.replace("## D4 · Loan limit?\n- **Settles:** Replaces D1", "## D4 · Loan limit?\n- **Settles:** Replaces D2");
      assert.notEqual(changed, same);
      assert.equal(revision(changed).revision, null);
    }
  },
}, {
  name: "230/02 F-38 F-39 F-40 · malformed headings and repeated fields cannot clear review",
  run() {
    for (const value of [revision(first.replace("## D1", "### D1")), revision("", "#" + adr),
      revision(first.replace("- **Decision:**", "- **Decision:** Allow six loans\n- **Decision:**"))]) {
      assert.equal(value.revision, null);
      assert.equal(compareDecisionRevision(value, { evidence: clean(revision()) }).state, "invalid");
    }
  },
}, {
  name: "230/02 task01 E4 E5 E6 · stage, proven origin, late formulation, changing stage and supersession",
  run() {
    const evidence = clean(revision());
    const check = (decisions, runs) => compareDecisionRevision(revision(decisions, "", runs), { evidence });
    assert.deepEqual(check(first + second).added, ["D2"]);
    assert.equal(check(first + second).owed, true);
    assert.equal(decisionNamed(readDecisions(first), "D1").complete, true);
    for (const [stage, phase, expected] of [
      ["refine", null, true], ["verify", null, false], ["build", null, false],
      [null, "refine", true], [null, "build", false], [null, "continue", false], [null, "verify", false], [null, null, true],
    ]) {
      const next = check(first + choice("D3", stage, stage ? "session sample 2026-12-12" : "run sample"),
        phase ? [{ runId: "sample", brief: { loop: { phase } } }] : []);
      assert.equal(next.owed, expected, String(stage ?? phase));
      assert.deepEqual(next.added, expected ? ["D3"] : []);
    }
    assert.equal(check(choice("D1", "deploy")).state, "invalid");
    assert.equal(check(first + choice("D4", "verify")).state, "covered");
    assert.deepEqual(check(choice("D1", "verify")).removed, ["D1"]);
    const replacement = first + choice("D4", "build", "run four", "Replaces D1 with six loans");
    assert.equal(check(replacement).problems[0].code, "superseding-decision-required");
    assert.equal(check(replacement + choice("D5", "refine", "run five", "Supersedes D1 with six loans")).state, "outstanding");
  },
}, {
  name: "230/02 task01 · doctor reports duplicate, incomplete and invalid Stage without granting example anchors",
  run() {
    const text = first + first + second.replace("- **Why:** lower latency", "") + choice("D3", "deploy");
    const findings = decisionsLane({ items: [{ dir: "7", ref: "7", docTexts: { "DECISIONS.md": text } }] });
    for (const [code, pattern] of [["decision-duplicate", /D1/u], ["decision-incomplete", /D2.*why/iu], ["decision-invalid-stage", /D3.*Stage/u]]) {
      assert.ok(findings.some(row => row.code === code && pattern.test(row.message)));
    }
    const register = readDecisions(text);
    assert.equal(decisionNamed(register, "D1"), null);
    assert.equal(decisionNamed(register, "D2").complete, false);
    assert.equal(decisionNamed(register, "D3").complete, false);
  },
}, {
  name: "230/02 task02 E7 E8 · ignore order, tracking, diagram, fitness and disposition while locating each changed decision",
  run() {
    const evidence = clean(revision(first + second, adr + other));
    const check = (decisions, architecture = adr + other) => compareDecisionRevision(revision(decisions, architecture), { evidence });
    for (const current of [
      check((second + first + "- **Review disposition:** kept\n").replaceAll("\n", "\r\n"), (other + adr).replaceAll("\n", "\r\n")),
      check(first.replace("2026-12-12", "2026-12-13") + second, "---\nstatus: done\n---\n" + adr + "```mermaid\nA-->B\n```\n" + other + "## Fitness functions\n| FF |\n"),
    ]) {
      assert.equal(current.state, "covered");
      assert.deepEqual(current.members, evidence.members);
    }
    for (const part of ["Loan limit?", "7/2 Q1", "five loans", "SPEC.md#loans", "lower latency"]) {
      const result = check(first.replace(part, "lower cost") + second);
      assert.deepEqual(result.edited, ["D1"]);
      assert.equal(result.owed, true);
    }
    assert.deepEqual(check(first + second, adr.replace("text", "changed") + other).edited, ["ADR-001"]);
    assert.deepEqual(check(first + second, adr + other.replace("considered", "changed")).edited, ["ADR-002"]);
    assert.deepEqual(check(first + second, adr).removed, ["ADR-002"]);
    const renamed = check(first.replace("D1", "D5") + second);
    assert.deepEqual(renamed.added, ["D5"]);
    assert.deepEqual(renamed.removed, ["D1"]);
  },
}, {
  name: "230/02 task02 E9 · damaged, unreadable and repeatedly missing registers never self-clear",
  async run() {
    for (const current of [revision("", adr + adr), revision(first + first), revision(first.replace("SPEC.md#loans", "")), revision("## D0 · Broken")]) {
      assert.equal(compareDecisionRevision(current).state, "invalid");
      assert.equal(current.revision, null);
    }
    const item = { ref: "7", type: "milestone", dir: "/work/7" };
    for (const file of ["ARCHITECTURE.md", "DECISIONS.md"]) {
      const current = await readDecisionRevision(item, { read: async target => {
        if (target.endsWith(file)) throw Object.assign(new Error("denied"), { code: "EACCES" });
        return "";
      } });
      assert.equal(current.problems[0].file, file);
      assert.equal(compareDecisionRevision(current).state, "invalid");
    }
    for (const [id, prior] of [["D1", revision()], ["ADR-001", revision("", adr)]]) {
      let previous = clean(prior);
      for (let i = 0; i < 2; i++) {
        const missing = await readDecisionRevision(item, { read: async () => { throw Object.assign(new Error(), { code: "ENOENT" }); } });
        const result = compareDecisionRevision(missing, { evidence: clean(prior), previous });
        previous = result;
        assert.deepEqual(result.removed, [id]);
        assert.equal(result.state, "outstanding");
      }
    }
  },
});
