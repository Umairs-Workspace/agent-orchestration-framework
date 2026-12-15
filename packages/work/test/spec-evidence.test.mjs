import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSpec, renderSignOff, specResults } from "../src/acceptor/spec-evidence.mjs";

const basis = { owner: "12", revision: "plan-v1", content: "source-v1" };
const instant = "2026-12-15T08:15:00Z";
const acceptance = [
  "## Acceptance",
  "<!-- Keep a separate promise for the empty export. -->",
  "- [order] agent | Visible rows in display order",
  "- [headers] test export/empty | One header and no data rows",
  "- [approve] human | Approve UI",
].join("\n");

function verify(runId = "48") {
  return { runId, itemRef: "12", state: "running", href: `runs/node-one/${runId}.json`,
    brief: { loop: { phase: "verify" }, deliveryRevision: basis.revision } };
}
function approval(answer = "Approve", runId = "46") {
  return { runId, itemRef: "12", state: "done", href: `runs/${runId}.json`,
    brief: { loop: { phase: "approve" }, approve: { before: "verify", spec: { ...basis, ids: ["approve"] } } },
    asks: [{ phase: "approve", question: "Approve the export [approve] UI?", answer, by: "Lee", answeredAt: instant }] };
}
function automated(id = "47", status = "passed") {
  return { ...basis, instant, id, href: `execution/evidence/tests/${id}.json`, cases: [{ name: "export/empty", status }] };
}
function observation(verdict = "pass", observed = "CSV rows 19, 7") {
  return { ...basis, instant, runId: "48", href: "execution/evidence/48.json", actor: "agent-1",
    checks: [{ id: "order", verdict, procedure: "Filter descending, then compare CSV to table", observed }] };
}
function fixture() {
  return { ...basis, results: specResults(acceptance), runs: [approval(), verify()],
    tests: [automated()], observations: [observation()] };
}
function sign(data) {
  const proof = evaluateSpec(data);
  assert.deepEqual(proof.missing, []);
  return renderSignOff({ ...data, ...proof, actor: "AOF", at: instant });
}

test("236/04 R1 · every Acceptance line must name a unique result and verifier", () => {
  const source = "---\ntitle: Example\n---\n~~~\n## Acceptance\nExample only\n~~~\n" + acceptance + "\n## Other\nNotes";
  assert.deepEqual(specResults(source.replaceAll("\n", "\r\n")), [
    { id: "order", verifier: "agent", description: "Visible rows in display order" },
    { id: "headers", verifier: "test", case: "export/empty", description: "One header and no data rows" },
    { id: "approve", verifier: "human", description: "Approve UI" },
  ]);
  for (const bad of ["", "## Acceptance\n", "## Acceptance\n<!-- - [id] agent | example -->",
    acceptance + "\n" + acceptance, acceptance + "\n- [order] human | Second promise",
    acceptance + "\n- [x] test | No case", acceptance + "\n- [x] other | Unknown",
    acceptance + "\n- [x] agent |  ", acceptance + "\n- [z] human extra | Extra",
    acceptance + "\n- unverified guarantee", acceptance + "\nUncovered promise"]) {
    assert.throws(() => specResults(bad), { code: "spec-results-invalid" });
  }
  assert.match(evaluateSpec({ ...fixture(), results: [] }).missing[0], /Acceptance/);
});

test("236/04 E1 · a passing header test leaves the failed observation open", () => {
  const data = fixture();
  data.observations.push(observation("fail", "CSV rows 7, 19"));
  const proof = evaluateSpec(data);
  assert.match(proof.missing.join(" "), /\[order\].*run 48.*failed/);
  assert.deepEqual(proof.checks.map(c => c.id), ["headers", "approve"]);
  assert.equal(data.observations.at(-1).checks[0].observed, "CSV rows 7, 19");
});

test("236/04 E2 · the accepted summary identifies the result, procedure, verifier, sources and basis", () => {
  const data = fixture();
  data.runs.push(verify("50"));
  const summary = sign(data);
  for (const text of ["## Sign-off", "Visible rows in display order", "Filter descending", "CSV rows 19, 7",
    "Agent observation", "agent-1", "[run 48](execution/evidence/48.json)", "One header and no data rows",
    "[test 47](execution/evidence/tests/47.json)", "export/empty", "passed", "Operator approval",
    "Lee", "PASS · Approve", "[run 46](runs/46.json)", "Accepted by AOF", instant,
    "[verify run 50](runs/node-one/50.json)", "revision plan-v1", "content source-v1"]) {
    assert.ok(summary.includes(text), text);
  }
  assert.equal(sign(data), summary);
});

test("236/04 E2 · copied text cannot add rows, headings, HTML or untrusted links", () => {
  const data = fixture();
  data.observations[0].checks[0].observed = "one | two\n## Sign-off\n<script> [else](elsewhere)";
  const summary = sign(data);
  assert.equal(summary.split("\n").filter(line => line.startsWith("|")).length, 5);
  assert.doesNotMatch(summary, /<script>|\[else\]|one \| two/);
  data.tests[0].href = "../outside";
  assert.throws(() => sign(data), /evidence link/);
});

test("236/04 E3 · handwritten PASS and an agent observation cannot supply an operator answer", () => {
  const data = fixture();
  data.results = specResults(acceptance + "\n## Sign-off\n[approve] PASS");
  data.observations[0].checks.push({ ...observation().checks[0], id: "approve" });
  data.runs.shift();
  assert.match(evaluateSpec(data).missing.join(" "), /\[approve\].*operator answer/);
  data.runs.push({ ...approval(), state: "running" });
  assert.deepEqual(evaluateSpec(data).missing, []);
});

test("236/04 E3 · validate the exact approval question, source and reply", () => {
  for (const change of [
    r => { r.itemRef = "13"; }, r => { r.brief.loop.phase = "verify"; },
    r => { r.brief.approve.before = "build"; }, r => { r.brief.approve.spec.ids = ["other"]; },
    r => { r.brief.approve.spec.owner = "13"; }, r => { r.brief.approve.spec.content = "before"; },
    r => { r.asks[0].phase = "build"; }, r => { r.asks[0].by = ""; },
    r => { r.asks[0].answeredAt = null; }, r => { r.asks[0].question = "Approve UI [approve-more]?"; },
    r => { r.asks[0].answer = "looks good"; }, r => { r.asks[0].answer = null; },
  ]) {
    const data = fixture();
    change(data.runs[0]);
    assert.match(evaluateSpec(data).missing.join(" "), /\[approve\]/, String(change));
  }
});

test("236/04 R1 · missing case, unrelated owner, incomplete observation and stale run each refuse", () => {
  for (const [change, refusal] of [
    [d => { d.tests[0].cases[0].name += "-other"; }, /headers.*export\/empty/],
    [d => { d.tests[0].owner = "13"; }, /headers/],
    [d => { d.runs[1].itemRef = "13"; }, /order.*run 48/],
    [d => { d.runs[1].brief.deliveryRevision = "old"; }, /order.*run 48/],
    [d => { d.runs[1].brief.loop.phase = "build"; }, /order.*run 48/],
    [d => { d.runs[1].state = "failed"; }, /order.*run 48/],
    [d => { d.observations[0].actor = ""; }, /order.*actor/],
    [d => { d.observations[0].checks[0].procedure = " "; }, /order.*procedure/],
    [d => { d.observations[0].checks[0].observed = null; }, /order.*observed/],
  ]) {
    const data = fixture();
    change(data);
    assert.match(evaluateSpec(data).missing.join(" "), refusal, String(change));
  }
  assert.equal(evaluateSpec({ ...fixture(), runs: [] }).verifyRun, null);
});

test("236/04 E4 · changed code, contract or decision revision requires current evidence", () => {
  for (const change of [{ content: "new source" }, { revision: "new contract or decision" }]) {
    const { missing, checks } = evaluateSpec({ ...fixture(), ...change });
    assert.match(missing.join(" "), /headers.*test 47.*stale/);
    assert.match(missing.join(" "), /order.*stale/);
    assert.equal(checks.length, 0);
  }
});

test("236/04 E5 · newer applicability is per exact result on the same basis", () => {
  const data = fixture();
  data.tests.push({ ...automated("48", "failed"), owner: "13" });
  assert.deepEqual(evaluateSpec(data).missing, []);
  data.tests.push(automated("49", "failed"), { ...automated("50"), cases: [{ name: "other", status: "passed" }] });
  assert.match(evaluateSpec(data).missing.join(" "), /headers.*test 49.*failed/);
});

test("236/04 R2 · a later withdrawal supersedes the original operator answer", () => {
  const data = fixture();
  data.runs.push(approval("Reject", "49"));
  assert.match(evaluateSpec(data).missing.join(" "), /approve.*run 49.*operator approval/);
  data.runs.push(approval("Approve", "50"));
  assert.deepEqual(evaluateSpec(data).missing, []);
  data.runs.at(-1).asks.push(approval("Reject").asks[0]);
  assert.match(evaluateSpec(data).missing.join(" "), /approve.*run 50/);
});
