// THE AUDIT'S ESCALATION ACTOR, FOR SUITES THAT ARE NOT ABOUT IT (228/01, ADR-002 §2 as amended).
//
// A milestone's move to `done` runs its own scoped audit in process, and every error that audit finds
// refuses the move. One of those errors is `audit-escalation-undeclared`: a project whose `.aof/controls`
// declares no `kind: auditor` record has nobody to escalate an audit finding to. A real project has the
// framework's record, installed by `aof work update`; a temp fixture has none, so every suite that moves
// a milestone to `done` to assert something else — the regression gate's door, an in-budget item, an
// unsigned execution record — would be refused for a reason it has nothing to say about.
//
// ONE HOME, and an AUTHORED record rather than a copy of the shipped one. Copying
// `instrument-audit.md` alone would be a subset registry that is not closed under its endpoints
// (FF-5809), and its closure is most of the shipped registry, which no status-verb fixture wants to
// plant. The audit asks only that some record declares the auditor kind and names one escalation
// actor; this record does exactly that.
//
// This is deliberately NOT a way past the audit for the suites that ARE about it —
// `test/audit/audit-command.test.mjs` plants the shipped record and drives the real sweep.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const FIXTURE_AUDITOR_ID = "auditor:fixture-audit";

const RECORD = [
  "---",
  `id: ${FIXTURE_AUDITOR_ID}`,
  "kind: auditor",
  "title: The fixture's auditor, so a scoped audit has a declared actor to escalate to",
  "audits: [command:work:controls-check]",
  "measurement: [command:work:audit]",
  "cadence: event:per-milestone",
  "escalation: actor:operator",
  "reporting: [actor:operator]",
  "---",
  "# Fixture audit",
  "",
].join("\n");

export async function plantAuditorRecord(projectRoot) {
  const loopsDir = path.join(projectRoot, ".aof", "controls");
  await mkdir(loopsDir, { recursive: true });
  await writeFile(path.join(loopsDir, "fixture-audit.md"), RECORD, "utf8");
}
