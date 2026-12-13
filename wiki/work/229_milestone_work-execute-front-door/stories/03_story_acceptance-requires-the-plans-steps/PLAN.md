# 03 · Acceptance refuses an item until its required steps have run — build plan

## Mechanism

The gate is one exported function in a new module of `@aof/work`:
`admitThroughPlan(item, { plan, runs, toStatus, skip })`. It answers an admission or throws the
coded refusal. The status verb calls it on the move to `done` beside the other gates and spreads its
admission into the result, the way `admitThroughSignOff` is wired. It reads the plan through 00's
store and `requiredSteps` from `@aof/contracts`. It reads runs through the verb's existing `readRuns`
seam.

Each step's evidence rule is one small table in the module: step → which run phase, and which
recorded field means pass. `code-review` is absent from that table on purpose. The verb's existing
`codeReviewOwed` gains the plan as a third source, so 222's gate and its refusal code stay the one
answer (R3).

The skip copies `--skip-code-review` and `recordCodeReviewSkip`: a reasoned line under its own
heading in the record doc, written only after every other gate has admitted the move. The flags are
declared in the core binding's input schema. `--skip-step` is repeatable.

A milestone checks only item-scope steps. Story-scope steps were each story's own `done`, and a
milestone's `done` already requires every story to be `done`.

## Verification step

In a scratch workspace, write a plan requiring `security-review` for a story in review, then run
`aof work status <story> done`. It must refuse as `plan-step-missing`. Record a clean security-review
verdict on a run for the story's current change, and it must accept. Then rebuild the story (a new
build run) and try again. It must refuse once more. If the move is still accepted after the rebuild,
the verdict is not being bound to the change.

## Out of scope

- Running the steps: 02 and 04.
- The joint gate of a range member: 04 (229/04 Q2).

## Known traps

- `acd-gate-door-lives-in-the-command-layer` pins where gate code may live. Check it before you
  place `plan-gate.mjs`.
- The verb's writer is bound to the status the gates saw (`expectFrom`). Write the skip record after
  that check, never before, or a refused move leaves a skip line behind.
