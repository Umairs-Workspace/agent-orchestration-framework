// Traceability wiring for milestone 225 / story 02 — the cost report counts a build helper's code as
// build (225/ADR-003).
//
// Covers every @executable scenario and Examples row of
//   tasks/00_a-tier-table-splits-agent-output.feature   (R1, R2)
//   tasks/01_inline-output-is-its-own-line.feature      (R3)
//   tasks/02_each-message-is-counted-once.feature       (R4; E9 is @manual, run at verify)
// against the REAL observer (`@aof/work/observe`) over temp fixture work streams: run records under
// the items' own `runs/`, subagent transcripts under `<projects>/<session>/subagents/`, and the
// session's own transcript at `<projects>/<session>.jsonl`. One `{ name, run }` per scenario row.
// The tier-table control loads the shipped bundle at prompt versions 1 and 2.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createWorkObserver } from "@aof/work/observe";
import { loadBundle } from "../../../packages/core/src/work/bundle.mjs";

const observer = createWorkObserver({
  reportDegrade: (code) => {
    throw new Error(`reportDegrade must not be reached (${code}): this suite reads only fixtures it wrote`);
  },
});
const { AGENT_TIERS, BUILD_ROLES, analyzeTranscript, inlineMessages, observeMilestone, projectSlug, readLatestSnapshot } = observer;

const T0 = Date.parse("2026-12-08T10:00:00.000Z");
const MIN = 60 * 1000;
const at = (minutes) => new Date(T0 + minutes * MIN).toISOString();
const MILESTONE = "225_milestone_prompt-v2-parity";
const STORY_1 = `${MILESTONE}/stories/01_story_one`;
const STORY_2 = `${MILESTONE}/stories/02_story_two`;
const STORY_MD = (number) => `---\ntype: story\nnumber: 0${number}\nslug: s${number}\ntitle: s${number}\nparent: 225\nstatus: in-progress\ncreated: 2026-12-08\nupdated: 2026-12-08\n---\n# s${number}\n`;

// A run record on an item: done from `from` to `to` minutes past 10:00, or still running.
function run(id, { sessionId = "sess-main", from = 0, to = 30, state = "done", extra = {} } = {}) {
  return { runId: id, itemRef: "225", state, attempt: 1, outcome: null, sessionId, brief: {}, createdAt: at(from), updatedAt: at(to), failureReason: null, heartbeatAt: null, retryOf: null, reclaimedAt: null, node: null, resumeAfter: null, spend: null, ...extra };
}

// One assistant message as `rows` rows, each repeating its usage, under one message id (none when
// `id` is null).
function messageRows({ id = null, minutes = 1, out = 0, rows = 1, usage = null, sidechain = false } = {}) {
  return Array.from({ length: rows }, (_, index) => ({
    type: "assistant",
    timestamp: at(minutes),
    ...(sidechain ? { isSidechain: true } : {}),
    message: { ...(id ? { id } : {}), model: "claude-opus-5-5", content: [{ type: "text", text: `block ${index}` }], usage: usage ?? { output_tokens: out } },
  }));
}
const transcript = (...messages) => `${messages.flat().map((row) => JSON.stringify(row)).join("\n")}\n`;

// A fixture stream: the milestone and two stories, with `runs` as [folder, record] pairs, `agents`
// as [type, output] pairs under session "sess-agents" (attributed to the milestone by its run), and
// `sessions` as sessionId → main-thread transcript text.
async function stream({ runs = [], agents = [], sessions = {} } = {}) {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "aof-225-02-"));
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-225-02-home-"));
  const workDir = path.join(cwd, "wiki", "work");
  await mkdir(path.join(workDir, STORY_1, "tasks"), { recursive: true });
  await mkdir(path.join(workDir, STORY_2, "tasks"), { recursive: true });
  await writeFile(path.join(workDir, MILESTONE, "SPEC.md"), "---\ntype: milestone\nnumber: 225\nslug: prompt-v2-parity\ntitle: parity\nstatus: in-progress\ncreated: 2026-12-08\nupdated: 2026-12-08\n---\n# parity\n");
  await writeFile(path.join(workDir, STORY_1, "STORY.md"), STORY_MD(1));
  await writeFile(path.join(workDir, STORY_2, "STORY.md"), STORY_MD(2));
  const projects = path.join(home, ".claude", "projects", projectSlug(cwd));
  await mkdir(projects, { recursive: true });
  const allRuns = agents.length ? [[MILESTONE, run("r-agents", { sessionId: "sess-agents" })], ...runs] : runs;
  for (const [folder, record] of allRuns) {
    await mkdir(path.join(workDir, folder, "runs"), { recursive: true });
    await writeFile(path.join(workDir, folder, "runs", `${record.runId}.json`), JSON.stringify(record));
  }
  const subDir = path.join(projects, "sess-agents", "subagents");
  await mkdir(subDir, { recursive: true });
  for (const [index, [agentType, out]] of agents.entries()) {
    await writeFile(path.join(subDir, `agent-${index}.meta.json`), JSON.stringify(agentType == null ? { description: "untyped" } : { agentType, description: agentType }));
    await writeFile(path.join(subDir, `agent-${index}.jsonl`), transcript(messageRows({ id: `msg-agent-${index}`, out })));
  }
  for (const [sessionId, text] of Object.entries(sessions)) await writeFile(path.join(projects, `${sessionId}.jsonl`), text);
  const observe = (ref, options = {}) => observeMilestone({ cwd, ref, home, env: {}, generatedAt: T0, ...options });
  const done = async () => {
    await rm(cwd, { recursive: true, force: true });
    await rm(home, { recursive: true, force: true });
  };
  return { cwd, home, workDir, observe, done };
}

// Observe the milestone of a fixture stream and hand back its split and report.
async function observed(fixture, ref = "225") {
  const subject = await stream(fixture);
  try {
    const result = await subject.observe(ref);
    return { split: result.json.tokenSplit, report: result.report, json: result.json };
  } finally {
    await subject.done();
  }
}
const SPLIT_SECTION = "## Where the generation went — build vs governance";
const section = (report) => {
  const start = report.indexOf(SPLIT_SECTION);
  if (start === -1) return "";
  const rest = report.slice(start + SPLIT_SECTION.length);
  return rest.slice(0, rest.search(/\n## /u) === -1 ? undefined : rest.search(/\n## /u));
};
const t = (task, name, run) => ({ name: `225/02 task ${task} · ${name}`, run });

// ── task 00 — a declared tier table splits agent output ─────────────────────────────────────────

const tierTests = [
  t("00", "E1 · a standard helper's code is build and the judge's review is governance", async () => {
    const { split, report } = await observed({ agents: [["aof-helper-standard", 600], ["aof-judge", 300], ["aof-architect", 100]] });
    assert.equal(split.buildOut, 600);
    assert.equal(split.governanceOut, 400);
    assert.equal(split.governancePct, 40);
    assert.match(section(report), /\*\*Build\*\* \([^)]*\): \*\*600\*\* \(60%\)/u);
    assert.match(section(report), /\*\*Governance\*\* \([^)]*\): \*\*400\*\* \(\*\*40%\*\*\)/u);
  }),
  t("00", "E2 · the developer and the light helper together are all build", async () => {
    const { split, report } = await observed({ agents: [["aof-developer", 500], ["aof-helper-light", 500]] });
    assert.equal(split.buildOut, 1000);
    assert.equal(split.governanceOut, 0);
    assert.equal(split.governancePct, 0);
    assert.match(section(report), /\*\*Build\*\* \([^)]*\): \*\*1\.0k\*\* \(100%\)/u);
    assert.match(section(report), /\*\*Governance\*\* \([^)]*\): \*\*0\*\* \(\*\*0%\*\*\)/u);
  }),
  ...[
    ["aof-developer", "build"], ["aof-helper-light", "build"], ["aof-helper-standard", "build"],
    ["aof-judge", "governance"], ["aof-architect", "governance"], ["aof-qa", "governance"], ["aof-product-owner", "governance"],
    ["aof-designer", "governance"], ["aof-researcher", "governance"], ["aof-security", "governance"], ["aof-compliance", "governance"],
  ].map(([type, bucket]) => t("00", `each agent type the table names is counted in its bucket — ${type}: ${bucket}`, async () => {
    const { split } = await observed({ agents: [[type, 100]] });
    assert.equal(split[`${bucket}Out`], 100);
    assert.equal(split[`${bucket === "build" ? "governance" : "build"}Out`], 0);
    assert.equal(split.unattributedOut, 0);
    assert.deepEqual(split.byRole.find((entry) => entry.role === type)?.out, 100, "the per-role table lists it with 100");
  })),
  t("00", "the classification reads one declared table, and the report names its build types from it", async () => {
    const installed = new Set();
    for (const config of [{}, { version: "2" }]) {
      for (const resource of loadBundle({ config }).resources.filter((entry) => entry.kind === "agent")) installed.add(resource.id);
    }
    assert.ok(installed.has("aof-helper-standard") && installed.has("aof-developer"), "both versions' agents were read");
    for (const type of installed) assert.ok(Object.hasOwn(AGENT_TIERS, type), `${type}, which the bundle installs, is named in the tier table`);
    assert.deepEqual(Object.keys(AGENT_TIERS).filter((type) => !installed.has(type)), [], "the table names no agent the bundle does not install");
    assert.deepEqual([...BUILD_ROLES], ["aof-developer", "aof-helper-light", "aof-helper-standard"], "the build types are the table's");
    const { report } = await observed({ agents: [["aof-developer", 100]] });
    assert.ok(section(report).includes("**Build** (aof-developer, aof-helper-light, aof-helper-standard)"), section(report));
  }),
  ...[
    [600, 400, 0, 40, true], [600, 400, 5000, 40, true], [700, 300, 0, 30, false], [610, 390, 9000, 39, false],
  ].map(([build, governance, unattributed, pct, warns]) => t("00", `the governance warning is judged over build plus governance only — ${build}/${governance}/${unattributed}: ${pct}%, ${warns ? "warns" : "does not warn"}`, async () => {
    const agents = [["aof-developer", build], ["aof-qa", governance], ...(unattributed ? [["Explore", unattributed]] : [])];
    const { split, report } = await observed({ agents });
    assert.equal(split.governancePct, pct);
    assert.equal(/Governance took \d+% of the generation/u.test(report), warns, section(report));
  })),
  t("00", "E3 · an Explore agent's output stands beside the split, outside it", async () => {
    const { split, report } = await observed({ agents: [["aof-developer", 500], ["Explore", 500]] });
    assert.equal(split.buildOut, 500);
    assert.equal(split.governancePct, 0, "build is 100% of build plus governance");
    assert.equal(split.unattributedOut, 500);
    assert.match(section(report), /\*\*Build\*\* \([^)]*\): \*\*500\*\* \(100%\)/u);
    assert.match(section(report), /\*\*Unattributed\*\* \([^)]*\): \*\*500\*\* \(50% of all output\)/u);
    assert.ok(section(report).includes("The build and governance percentages are taken over build plus governance only."), section(report));
  }),
  t("00", "E4 · with only unattributed agents, no build or governance percentage is stated", async () => {
    const { split, report, json } = await observed({ agents: [["general-purpose", 300]] });
    assert.equal(split.unattributedOut, 300);
    assert.match(section(report), /\*\*Unattributed\*\* \([^)]*\): \*\*300\*\* \(100% of all output\)/u);
    assert.ok(section(report).includes("No build or governance output to split, so no build or governance percentage is stated."), section(report));
    assert.doesNotMatch(section(report), /\*\*Build\*\*|\*\*Governance\*\*/u);
    assert.equal(json.summary.governancePct, null, "the JSON summary's governancePct is null, not 0");
  }),
  ...["Explore", "general-purpose", "Plan", null, "aof-developer-old", "AOF-DEVELOPER"].map((type) => t("00", `a type outside the table is unattributed — ${type ?? "(no agent type)"}`, async () => {
    const { split } = await observed({ agents: [[type, 100]] });
    assert.equal(split.unattributedOut, 100);
    assert.equal(split.buildOut, 0);
    assert.equal(split.governanceOut, 0);
  })),
  t("00", "the JSON report keeps its existing keys and adds the new buckets beside them", async () => {
    const subject = await stream({ agents: [["aof-developer", 600], ["aof-qa", 400], ["Explore", 250]] });
    try {
      const { json } = await subject.observe("225");
      const split = json.tokenSplit;
      assert.deepEqual([split.buildOut, split.governanceOut, split.governancePct, split.unattributedOut], [600, 400, 40, 250]);
      assert.deepEqual(split.byRole.map(({ role, out, pct }) => [role, out, pct]), [["aof-developer", 600, 48], ["aof-qa", 400, 32], ["Explore", 250, 20]], "every agent type, its share over all output");
      // A snapshot written before this change still reads back.
      const old = path.join(subject.workDir, MILESTONE, "observability", "snapshots", "2026-12-01T00-00-00-000Z");
      await mkdir(old, { recursive: true });
      const before = { milestone: "225", tokenSplit: { buildOut: 10, governanceOut: 5, totalOut: 15, governancePct: 33, byRole: [{ role: "aof-developer", out: 10, pct: 67 }] }, summary: { governancePct: 33 } };
      await writeFile(path.join(old, "agents.json"), `${JSON.stringify(before, null, 2)}\n`);
      await writeFile(path.join(old, "report.md"), "# old report\n");
      const latest = await readLatestSnapshot({ cwd: subject.cwd, ref: "225" });
      assert.deepEqual(latest.json, before, "the old snapshot reads back unchanged");
    } finally {
      await subject.done();
    }
  }),
];

// ── task 01 — the session's own output is reported as inline, unsplit ───────────────────────────

const inlineTests = [
  t("01", "E5 · a solo refine with no agents still reports what the session wrote", async () => {
    const { split, report } = await observed({ runs: [[MILESTONE, run("r1")]], sessions: { "sess-main": transcript(messageRows({ id: "m1", minutes: 5, out: 24000 })) } });
    assert.equal(split.inlineOut, 24000);
    assert.match(section(report), /\*\*Inline\*\* \([^)]*\): \*\*24\.0k\*\* \(100% of all output\)/u);
    assert.ok(section(report).includes("no build or governance percentage is stated"), section(report));
  }),
  t("01", "E6 · one session holding two stories' runs is counted once in the milestone's report", async () => {
    const subject = await stream({
      runs: [[STORY_1, run("r-s1")], [STORY_2, run("r-s2")]],
      sessions: { "sess-main": transcript(messageRows({ id: "m1", minutes: 5, out: 4000 }), messageRows({ id: "m2", minutes: 20, out: 5000, rows: 2 })) },
    });
    try {
      assert.equal((await subject.observe("225")).json.tokenSplit.inlineOut, 9000, "the milestone counts each message once");
      assert.equal((await subject.observe("225/01")).json.tokenSplit.inlineOut, 9000, "story 1");
      assert.equal((await subject.observe("225/02")).json.tokenSplit.inlineOut, 9000, "story 2");
    } finally {
      await subject.done();
    }
  }),
  t("01", "E7 · a run whose record names no session is not measured, not zero", async () => {
    const { split, report } = await observed({ runs: [[MILESTONE, run("r1", { sessionId: null })]] });
    assert.equal(split.inlineUnmeasuredRuns, 1);
    assert.ok(section(report).includes("The inline output of 1 run is not measured"), section(report));
    assert.doesNotMatch(section(report), /\*\*Inline\*\*/u, "inline is not reported as 0");
  }),
  t("01", "inline output sits beside the split and never changes its percentages", async () => {
    const { split, report } = await observed({ agents: [["aof-developer", 3000], ["aof-qa", 1000]], runs: [[MILESTONE, run("r1")]], sessions: { "sess-main": transcript(messageRows({ id: "m1", minutes: 5, out: 1000 })) } });
    assert.equal(split.governancePct, 25);
    assert.match(section(report), /\*\*Build\*\* \([^)]*\): \*\*3\.0k\*\* \(75%\)/u);
    assert.match(section(report), /\*\*Inline\*\* \([^)]*\): \*\*1\.0k\*\* \(20% of all output\)/u);
    assert.equal(split.totalOut, 5000);
  }),
  ...[
    ["ended at 10:30", "at 10:15", { to: 30 }, { minutes: 15 }, 100],
    ["ended at 10:30", "at exactly 10:00", { to: 30 }, { minutes: 0 }, 100],
    ["ended at 10:30", "at exactly 10:30", { to: 30 }, { minutes: 30 }, 100],
    ["ended at 10:30", "at 09:59", { to: 30 }, { minutes: -1 }, 0],
    ["ended at 10:30", "at 10:31", { to: 30 }, { minutes: 31 }, 0],
    ["is still running", "at 11:45, the transcript's last row", { to: 30, state: "running" }, { minutes: 105 }, 100],
    ["ended at 10:30", "at 10:15 on a sidechain row", { to: 30 }, { minutes: 15, sidechain: true }, 0],
    ["ended at 10:30", "at 10:15 in a subagent transcript", { to: 30 }, { minutes: 15, subagent: true }, 0],
  ].map(([ended, when, window, message, inline]) => t("01", `only the session's own messages inside a run's time are inline — ${ended}, a message ${when}: ${inline}`, async () => {
    const rows = messageRows({ id: "m1", out: 100, minutes: message.minutes, sidechain: message.sidechain });
    const subject = await stream({ runs: [[MILESTONE, run("r1", window)]], sessions: { "sess-main": message.subagent ? transcript(messageRows({ id: "m0", minutes: 40, out: 0 })) : transcript(rows) } });
    try {
      if (message.subagent) {
        const subDir = path.join(subject.home, ".claude", "projects", projectSlug(subject.cwd), "sess-main", "subagents");
        await mkdir(subDir, { recursive: true });
        await writeFile(path.join(subDir, "agent-x.jsonl"), transcript(rows));
      }
      assert.equal((await subject.observe("225")).json.tokenSplit.inlineOut, inline);
    } finally {
      await subject.done();
    }
  })),
  t("01", "a Codex run adds nothing to inline", async () => {
    const codex = run("r-codex", { sessionId: "codex-thread", extra: { execution: { runtime: "codex" }, brief: { runtimeObservation: { tokens: { output: 700 }, turns: [] } } } });
    const { split, json } = await observed({ runs: [[MILESTONE, codex]] });
    assert.equal(split.inlineOut, 0);
    assert.equal(split.inlineUnmeasuredRuns, 0, "no inline output is marked not measured for it");
    assert.equal(json.nativeRuns?.length, 1, "the Codex run is still reported in its own native section");
  }),
  t("01", "a session whose transcript is missing is not measured", async () => {
    const { split, report } = await observed({ runs: [[MILESTONE, run("r1", { sessionId: "sess-gone" })]] });
    assert.equal(split.inlineUnmeasuredRuns, 1);
    assert.ok(section(report).includes("The inline output of 1 run is not measured"), section(report));
  }),
];

// ── task 02 — the report counts each message once ───────────────────────────────────────────────

const messageTests = [
  t("02", "E8 · one message written as three rows is one turn and one count", () => {
    const text = transcript(messageRows({ id: "msg-1", out: 507, rows: 3 }));
    const stats = analyzeTranscript(text);
    assert.equal(stats.tokens.out, 507);
    assert.equal(stats.turns, 1);
    const inline = inlineMessages(text, [[T0, null]]);
    assert.deepEqual([...inline.values()], [507], "the same message on the main thread counts 507 inline");
  }),
  ...[
    [2, "output_tokens", "out"], [5, "input_tokens", "inp"], [3, "cache_read_input_tokens", "cacheRead"], [3, "cache_creation_input_tokens", "cacheCreate"],
  ].map(([rows, field, total]) => t("02", `every usage count is taken once per message — ${rows} rows of ${field}`, () => {
    const stats = analyzeTranscript(transcript(messageRows({ id: "msg-1", rows, usage: { [field]: 40 } })));
    assert.equal(stats.tokens[total], 40);
  })),
  t("02", "two messages are two counts, whatever their rows", () => {
    const stats = analyzeTranscript(transcript(messageRows({ id: "a", out: 100, rows: 2 }), messageRows({ id: "b", out: 50, rows: 3 })));
    assert.equal(stats.tokens.out, 150);
    assert.equal(stats.turns, 2);
  }),
  t("02", "a row with usage but no message id is its own message", () => {
    const stats = analyzeTranscript(transcript(messageRows({ out: 30 }), messageRows({ out: 30 })));
    assert.equal(stats.tokens.out, 60);
    assert.equal(stats.turns, 2);
  }),
  t("02", "E10 · the per-phase table still reads a run's recorded spend as it is", async () => {
    const record = run("r-spend", { extra: { brief: { loop: { phase: "continue" } }, spend: { tokens: { output: 80019 }, costUsd: 5.66 } } });
    const subject = await stream({ runs: [[MILESTONE, record]] });
    try {
      const file = path.join(subject.workDir, MILESTONE, "runs", "r-spend.json");
      const bytes = await readFile(file, "utf8");
      const { json } = await subject.observe("225");
      assert.equal(json.runs.phases.find((phase) => phase.phase === "continue")?.tokens, 80019);
      assert.equal(await readFile(file, "utf8"), bytes, "no run record is rewritten");
    } finally {
      await subject.done();
    }
  }),
];

export const workObserveTiersTests = [...tierTests, ...inlineTests, ...messageTests];
