# 00 · An item's plan is a checked record that a mechanical assessment writes — build plan

## Mechanism

The seam is a new pure module in `@aof/contracts`. It holds the vocabulary, the canonical order,
the step scopes, the default plan by type, `validatePlan` and `requiredSteps` (ADR-001 §6). It is
pure for the same reason `loop-bounds.mjs` is: the loop and the work package both import it, and
neither may import the other. A thin store in `@aof/work` reads and writes `execution/plan.json`
for a resolved item, and it is the only writer (FF-22902).

`work:assess` is an ordinary work-package command, registered the way `work:run-retry` is. It
resolves the item, builds the default plan, applies the signal table and answers. A dry run returns
before the store is called. The signal readers already exist:
- the item's documents, through the work-item store;
- scenario tags, through `feature-parse.mjs`;
- code review's setting, through `codeReviewSetting` in `runtime-selection.mjs`.

Read them through those modules, and never re-parse.

`controls check` composes a third report beside validation and groundedness. It walks every
`execution/plan.json` under `work.dir` and runs `validatePlan`. Its exit rule widens to "a
validation error or a plan error". The rule ids join `CHECK_FINDING_CODES` and `GATING_CODES` in
`checks.mjs`, so the existing envelope carries them.

The default attempt budget is the resolved ceiling. Read it through the one resolver that already
owns `work.autonomous.maxAttempts` (FF-6901). Never spell the key again: 07 renames it in one place.

## Verification step

In a scratch copy of this repository:
- `aof work assess 228/00 --dry-run --json` must answer `refine`, `build`, `verify` with
  `judgement: needed`;
- the same for a scratch chore must answer `build`, `verify` and `not-needed`.

Then write a plan for one story, edit `deploy` into it by hand, and run
`aof work controls check`. It must exit 1 naming the file. If it exits 0, the walk is not reaching
item folders. If it names the step but not the path, the finding envelope dropped its location.

## Out of scope

- Range plans and their node kinds: 04 (ADR-005).
- `--add` and `/aof:assess`: 01.
- Reading the plan in the loop or at accept: 02 and 03.

## Known traps

- The work test directories are budgeted (`acd-source-directory-budget`). The assess suite goes in
  the new plan test folder the story declares, with its own index, and the budget row is added with
  a `why`.
- The command inventory fixture and the CLI bijection test list every command id. Add `work:assess`
  to both, or the arch lane reds far from the cause.
