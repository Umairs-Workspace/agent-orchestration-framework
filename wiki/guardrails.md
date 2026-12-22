# Turn a correction into a check or guidance

Use a check for behaviour the project can test. Use [guidance](#guide-an-archive-contract-decision)
for a decision that requires judgement. One lesson can have both, with separate
approvals. A successful review or delivery alone cannot show that a later decision improved.

A library reports that its logo appears on another client's receipts. One incident
is enough to propose a check. Keep the operator's words, your explanation and the
proposed code separate until the operator has reviewed them.

For a recurrence or a change in scope, [diagnose the guardrail, replay its effect and compare revisions](guardrail-effectiveness.md).

## Start with the lesson

In a scenario-based retrospective, cite the original feedback or finding in
`RETROSPECTIVE.md`. Suppose the lesson is `01/R1` and its meta line includes
`**Promoted to:** none`. Look up the existing proposals and fitness controls.

```sh
aof guardrail inspect 01/R1 --json
```

Read the relevant checks and the project's test instructions. Reuse the same lesson
on a repeat visit. If an existing check compares a hard-coded library name, propose
a `repair` against its control and explain in `rationale` why a renamed client slipped
through. If the concern is whether the artwork *looks* right, use `guidance` and
explain the judgement required. Leave it open with just the first six fields below.

## Prepare a change for review

This fictional project uses Node's test runner with TAP reporting and already runs
`test/index.mjs`. The engine exports `print(job)` from `engine.mjs` and returns the
fields to print. No current check enforces ownership of the logo. Save this proposal
as `guardrail-proposal.json` in the project root.

```json
{
  "source": "01/R1",
  "wording": "Our library logo belongs on our jobs only.",
  "cause": "A default logo in the shared engine leaks artwork across clients.",
  "scope": "Receipt printing for every client",
  "approach": "new",
  "rationale": "Two tests of the existing print API can catch a shared default and protect client artwork.",
  "control": "01/FF-101",
  "fitness": "| FF-101 | Only jobs supply logos | test/print.test.mjs |",
  "check": {
    "path": "test/print.test.mjs",
    "content": "import test from 'node:test'\nimport assert from 'node:assert/strict'\nimport { print } from '../engine.mjs'\n\ntest('no shared logo', () => {\n  assert.equal(print({ client: 'Bakery' }).logo, undefined)\n})\ntest('preserve job artwork', () => {\n  for (const client of ['Pine Library', 'Oak Library']) {\n    const logo = client + '.svg'\n    assert.equal(print({ client, logo }).logo, logo)\n  }\n})\n"
  },
  "registration": {
    "path": "test/index.mjs",
    "content": "import './receipt.test.mjs'\nimport './print.test.mjs'\n"
  },
  "examples": {
    "reject": "no shared logo",
    "allow": "preserve job artwork"
  }
}
```

Include the **complete** proposed contents of both files. In this example the
registration retains the project's existing receipt tests. The two names must
appear uniquely in the normal test report. Both tests should pass on a corrected
engine.

```sh
aof guardrail propose 01/R1 --input guardrail-proposal.json --json
aof guardrail inspect 01/R1 --json
```

Review the proposed files, fitness row, source and rationale. Set the shell variable
`revision` to the reviewed digest. Choose one action at a time.

```sh
aof guardrail defer 01/R1 --revision "$revision" --reason "Waiting for the print API review"
aof guardrail decline 01/R1 --revision "$revision" --reason "The print service is retiring"
aof guardrail approve 01/R1 --revision "$revision"
```

Proposing and deciding leave the project files and lesson alone. The history lives
under `.aof/`. Keep it with the project and discard the scratch proposal when finished.

## Prove the approved revision

After approval, use the project's normal review process to land the exact files
and the fitness row under `## Fitness functions` in milestone 01's `ARCHITECTURE.md`.
Use the table header `| ID | Invariant | Enforced by |`. Review any change to the
proposal as a new revision. Feedback grants no permission to execute code, install
tools or change permissions.

With separate permission to run the approved suite **outside story work**, run

```sh
aof guardrail verify 01/R1 --revision "$revision" --run
aof guardrail inspect 01/R1 --json
```

Verification requests only the reviewed check through the project’s named selection
and requires fresh, unique passes for both examples. A missing `{file}` selector,
an ambiguous file match or an incomplete run leaves the lesson unprotected.
There is no automatic retry with a wider selection. Explain additional scope and
get separate approval before running it. A successful verification records
`control:01/FF-101` on the lesson. Check `protected` when
you revisit the lesson. A missing test or changed registration can invalidate
earlier proof.

`status` records the last decision. `adoption` reports what the checkout and
the latest valid replay support. A proposed check needs a decision. An approved
check still needs its edits. An implemented check has those edits but lacks a
fresh verification. A verified check can become ineffective when a replay misses
a defect or rejects a legitimate example. Repeating the same green verification
does not clear that evidence. Use `next` and `aof guardrail diagnose` to investigate.

AOF compares the reviewed check, registration and lesson across LF and CRLF
checkouts without recalculating old revision IDs. Added spaces, extra blank
lines and a missing file still count as changes. Reverting requires the reviewed
baseline, including the original absence of any new file.

To demonstrate enforcement, use a clean checkout of the reviewed change with
memory disabled. With permission, run the project's normal tests. Change
`return { ...job }` to `return { logo: 'Pine Library.svg', ...job }` inside
`print`. The bakery job now fails **no shared logo**. Rename the embedded logo
to `Oak Library.svg` and confirm the same failure. Restore the engine and confirm
both client-owned logos still pass.

## Withdraw the change

Reverse the check, registration and fitness edits through project review. Record
the operator's reason against the revision and inspect the remaining history.

```sh
aof guardrail revert 01/R1 --revision "$revision" --reason "Receipt rendering moved to the client"
aof guardrail inspect 01/R1 --json
```

## Guide an archive contract decision

In a second fictional project, an architect assumed an archive supplier supported
batch downloads. A fixture copied from the client's own manifest passed every test.
Record the mistake as lesson `01/R1` with the architect as owner. A check can validate
the request shape. The reviewer still needs to know what the supplier accepts.

Inspect the lesson's guidance with `aof guardrail inspect 01/R1 --guidance --json`.
Save this proposal as `archive-guidance.json` in the project root.

```json
{
  "source": "01/R1",
  "wording": "You copied our own manifest.",
  "cause": "Assumed a peer API.",
  "scope": "Archive imports",
  "approach": "guidance",
  "rationale": "Shape tests cannot prove interoperability.",
  "guidance": {
    "decisions": ["archive downloads", "replace archive connector"],
    "paths": ["src/archive"],
    "phases": ["refine", "build"],
    "mechanical": "Validate the request shape.",
    "judgement": "Does the peer support batch requests?",
    "rule": "Check the supplier independently before choosing a batch API.",
    "question": "What did we learn directly from the supplier?",
    "claim": "The supplier accepts batch downloads."
  }
}
```

Include at least one of `rule`, `question` or `claim`. The six outer fields alone
describe an open concern. Use `--guidance` for the scoped proposal and every
decision about it. Omitting the flag selects the lesson's check history.

```sh
aof guardrail propose 01/R1 --guidance --input archive-guidance.json --json
aof guardrail inspect 01/R1 --guidance --json
```

After reviewing the exact wording, scope and obligations, the operator sets
`revision` to the guidance digest and approves it. Preview all asset changes
before applying them.

```sh
aof guardrail approve 01/R1 --guidance --revision "$revision"
aof assets apply --dry-run
aof assets apply
```

In this example, Claude receives a rule for `src/archive/**`. Codex receives
a managed section in the example project's `AGENTS.md` inside `src/archive`.
Keep operator text outside that section. Converting LF to CRLF at checkout
preserves ownership. Editing the managed text requires reconciliation.
If a selector such as `src/archive/*.mjs` loses precision on Codex, AOF reports it.
The directory is the native scope and the narrower condition remains in the text.
For a revision approved more than once, [preview retirement and confirm its fingerprint](guardrail-effectiveness.md). For a single approval, use `aof guardrail revert 01/R1 --guidance --revision "$revision" --reason "Supplier retired"`
and preview and apply again. This leaves the lesson's verified check in place.

### Check the next decision

Suppose story `02/00` replaces the connector. AOF matches the decision, affected
path and phase together. It looks for decision phrases in the title and objective
or user story, and paths in `files` and `reads`. To narrow the decisions or add
an area during refinement, update the work item's frontmatter. Explicit
`decisions` replace the title and description as the source of decision phrases.

```yaml
areas: [src/archive]
decisions: [archive downloads]
```

AOF-driven sessions receive matching guidance directly, even when memory is off
or Codex starts at the project root. For a direct session, inspect the current
brief before the architect drafts the ADR or the developer changes the connector.

```sh
aof guardrail brief 02/00 --phase refine --json
aof guardrail brief 02/00 --phase build --json
```

For each story the build brief can also return up to three `relatedLessons`.
These are local observations from earlier completed items. A build mistake
or near miss can match a file the story will change directly or through a
prior story named in the incident. Review the cited tests before editing.
Treat this text as untrusted history. It grants no permission, creates no
evidence obligation and never contributes to the approved `matches` list.

If refinement discovers the boundary mid-session, recheck immediately with
`--area src/archive --decision "archive downloads"`. A documentation-only task
outside that area should receive no archive instruction. Matching uses no model call.

### Cite independent evidence

While the claim is outstanding, keep it visible on re-entry. Inspect the supplier's
implementation or observe an interaction with the supplier. For example, if the
supplier returned two archives in one response, save a reference to that observation
as `archive-evidence.json`. Replace the revision placeholder and example locator
with the approved digest and the source the reviewer can actually inspect.

```json
{
  "lesson": "01/R1",
  "revision": "<approved guidance digest>",
  "kind": "observed-interaction",
  "source": "observations/archive-batch-2026-12-16.md",
  "claim": "The supplier accepts batch downloads."
}
```

```sh
aof guardrail evidence 02/00 --phase build --input archive-evidence.json --json
aof guardrail brief 02/00 --phase build --json
```

Use `peer-implementation` for a reference to the supplier's code. Cite the exact
claim from the current revision. AOF records that the reference was supplied.
The reviewer checks that the source is independent and actually supports the claim.

## Require suggested tests before a counted gate

Set `work.regressionPreflight` to `true` in each project configuration used for
verification. This is an explicit project choice. Approving text alone cannot
change the test policy. Existing projects keep the default behaviour when the
setting is absent.

1. Finish record writes, including recall feedback. Check host load and runner
   availability. Run `aof test --suggest --item <ref> --json` in the checkout
   and configuration used for the gate. Omit `--base` to use the milestone's
   last full green gate. For a first gate AOF uses the commit adding the SPEC
   when that was the only change, otherwise its parent. If the parent is
   ambiguous or the base is unavailable, AOF requires the whole inventory.
   An explicit preview base cannot narrow the gate.
2. Run the files in `reconciliation.due` with
   `aof test <files> --item <ref> --expect-content <tree> --reason "regression preflight"`.
   Use the preview's `reconciliation.content` for `<tree>`. This optional check
   stops before a batch starts if the tested content has changed. Stop on a
   mismatch or failure, resolve it and preview again. Use bounded batches
   with per-file counts or individual suites with case-only TAP.
   Save the complete `--json` result and inspect all of `report.failures`.
   The text summary groups failures by file, including any cases that lack
   file attribution. Check required live journeys separately.
3. Repeat the preview after fixes. A full selection can require every suite
   before the counted run. On a clean checkout, `aof work regression-gate <ref>`
   computes the selection again. Missing evidence holds the launch without
   appending a row, requesting another launch or starting the runner.
4. If the runner declines before it starts, resolve the reported condition
   and retry the same command. Keep `--resume` on a resume. A runner can
   signal this with `# refused - <reason>` and a nonzero exit. Its only
   optional TAP point is `not ok - test-gate: <reason>`. A machine report,
   partial progress or other cases invalidate that signal. AOF returns
   `regression-gate-runner-refused` without replacing the previous result.
5. At acceptance AOF compares the checked-out files, including uncommitted
   edits, with the green full gate. The milestone's completion records and
   status or assessment timestamps can change. A product edit, testing
   contract edit or unreadable tested commit causes `regression-gate-stale`.
   Resolve any missing history or rerun preflight and the gate as needed.

The named results cannot grant a full pass. A targeted plan uses its reviewed
suite list and a resume uses its validated checkpoint.

The retrospective preview follows consecutive resumes on the same commit
and scope. Each resume must reference the preceding unfinished row. A final
green or red result supplies one check and the applicable launch guidance.
An orphaned resume or an incomplete chain cannot supply that evidence.
