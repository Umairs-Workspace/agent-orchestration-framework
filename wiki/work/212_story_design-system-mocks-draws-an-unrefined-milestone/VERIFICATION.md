---
doc: verification
---
# 212 · `/aof:design-system mocks <milestone>` draws an unrefined milestone's mocks on the design system, outside refine — Verification

## Verification evidence

### 212 — the `@executable` lane (tasks 00–04)

Run 2026-11-29 on the working tree over `c11926ca` (212 uncommitted), `AOF_GLOBAL_HOME` isolated.

- **`aof test <13 suites> --reason …`** — recorded on tree `ab7e334`. The command's summary said
  the run "may not stand as a verdict" (the empty-report behaviour STATE already records), so the
  same 13 suites were run through `node scripts/test-shard.mjs` directly: **228 cases, 0
  failures**. Per file: `mocks-target.suite` 9, `mocks.suite` 30, `practice.suite` 11,
  `check.suite` 10, `tokens.suite` 23, `config.suite` 10,
  `acd-design-system-practice` 43, `acd-design-system-verbs-offline` 4,
  `acd-imported-mock-self-contained` 2, `application-assembly` 8, `work-init` golden 27,
  `work-update` golden 24, `bundle-runtime-variants` 27.
  `verifies → tasks/00_mocks-target-says-whether-a-milestone-can-be-drawn.feature`,
  `tasks/01_an-approved-import-carries-its-design-system-gaps.feature`,
  `tasks/02_one-drawing-body-serves-refine-and-the-mocks-subcommand.feature`,
  `tasks/03_the-mocks-subcommand-settles-the-screens-and-lands-only-on-approve.feature`,
  `tasks/04_refine-starts-from-the-mocks-already-approved.feature`
- **`node --test packages/core/test/application.test.mjs`** (native, the catalog count) — 2/2 pass.
- **`aof work doctor 212`** — warnings only (`numbering-gap`, `rubric-join-unchecked`,
  `depends-edges-unchecked`), no `example-*` error, no `control-unresolved`.

### 212 — task 05, `@manual`, "a refined milestone is refused for real"

- **Procedure:** walked the rendered `/aof:design-system mocks` prose
  (`.claude/commands/aof/design-system.md` § `mocks <milestone>`) in this session as far as its
  stop: `AOF_RUN_ID` unset, `work.ui.designSystem.enabled` is `true`, then
  `aof design-system mocks target --item 198 --json`.
- **Result:** exit 1, `design-system-mocks-refined`, naming status `"done"`. The prose makes the
  verb the first act before any Artifact call, so the session stopped there: no Artifact call, no
  file written. Also probed `--item 212` → `design-system-mocks-not-a-milestone`.
  `verifies → tasks/05_a-real-milestone-is-drawn-ahead-of-refine-and-refine-picks-it-up.feature`
  (Rule R2, second scenario)

### 212 — task 05, `@manual`, the drawing scenarios (Rule R2 first scenario, Rule R3)

- **Not run here.** The operator will run them on another repository (2026-11-29). This repo has
  no `work.ui.designSystem.canvas` yet, so a run here would create the project canvas and use up a
  stream number on a scratch milestone. Task 05 stays unticked until that evidence is recorded.
