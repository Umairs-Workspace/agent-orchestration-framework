# Turn a correction into a project check

A library reports that its logo appears on another client's receipts. One incident
is enough to propose a check. Keep the operator's words, your explanation and the
proposed code separate until the operator has reviewed them.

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

With separate permission for the whole project test run, **outside story work**, run

```sh
aof guardrail verify 01/R1 --revision "$revision" --run
aof guardrail inspect 01/R1 --json
```

Verification uses the project's fresh whole-suite runner and checks both named
results before recording `control:01/FF-101` on the lesson. Check `protected` when
you revisit the lesson. A missing test or changed registration can invalidate
earlier proof.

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
