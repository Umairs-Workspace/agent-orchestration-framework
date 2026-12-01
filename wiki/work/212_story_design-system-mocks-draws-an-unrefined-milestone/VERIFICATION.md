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

Run by the operator on `project-sijil`, milestone 22 (Governed document authoring), 2026-11-29.
That repository has a design system configured (`Sijil`, `owned`, canvas
`66r52e1bNZRdWU38hXUrMc`). The evidence below was read from the session transcript
(`44498843-507f-46a6-bcbb-7d0bc1d9bf5a`), `22_milestone_document-authoring/mocks/` and that
repository's commits `1408570` (mocks) and `f5d6f92` (refine).

- **R2, the screens are drawn and approved.** Run under different conditions from the scenario's:
  milestone 22 was `in-progress`, because a refine run in Codex had started at 18:15.
  - 18:30:49: the first act was `aof design-system mocks target --item 22 --json`, after the
    `AOF_RUN_ID` and `work.ui.designSystem` checks. It refused with `design-system-mocks-refined`
    (`"in-progress"`), and the session stopped with no Artifact call made. This is a second real
    proof of the R2 refusal scenario.
  - The operator overrode the refusal ("the other session has no capability to generate a mock").
    The session listed the 13 screens read from the SPEC and DESIGN.md before drawing, and the
    operator answered "Accept all 13". There was no correction, so the scenario's "draws only the
    corrected list" clause was not exercised.
  - 18:40–18:41: the 13 boards were drawn on page `m22` of the project canvas, a new page.
  - 18:41:21: "Approve these mocks?" was asked with `…#page-m22`. It named "Design-system gaps:
    none" and offered Revise, and was answered Approve.
  - 18:46:46 and 18:46:50: `mocks import` then `mocks capture`. `mocks/` holds the 13 `.dc.html`
    boards, 13 PNG frames at scale 2, and a README naming the canvas, page, system and versions, and
    `Approval: session 44498843-… 2026-11-29T18:46:46Z`. There is no gaps section, because there
    was no gap (task 01).
  - The session never wrote DESIGN.md: its `git status` check after capture showed it unchanged by
    the session. Both runs on 22 (`…181540246Z-0000`, `…182710968Z-0001`) are refine's, minted
    before the session started, so the subcommand minted none.
  `verifies → tasks/05_a-real-milestone-is-drawn-ahead-of-refine-and-refine-picks-it-up.feature`
  (Rule R2, first scenario, under the conditions above)
- **R3, refine starts from what `mocks` left.** The outcome was observed, but not through the path
  the scenario names. The refine committed in `f5d6f92` ran in Codex, alongside the mocks session.
  Its DESIGN.md names the 13 approved boards on `m22` as the conformance source, cites each frame
  under its surface, links `mocks/README.md`, and says "The approved import lists no design-system
  gaps". STATE records that "the operator supplied the approved m22 canvas import". Claude's
  `decide.designer` step finding an unchanged import and drawing nothing (step 3) was not run for
  real. That prose is held by task 04's `@executable` scenarios (E9, E14, E10).
  `verifies → tasks/05_a-real-milestone-is-drawn-ahead-of-refine-and-refine-picks-it-up.feature`
  (Rule R3: outcome only)

### 212 — `aof:verify`, the `@executable` lane re-run on the committed bytes

Run 2026-11-29 at `e782b5e9` (212 committed). The checkout carries another lane's uncommitted
work on `fragments/design-system/refine.md` and the golden baselines, so the lane ran on a
`git archive HEAD` copy with `node_modules` relinked, `AOF_GLOBAL_HOME` isolated.

- **`node scripts/test-shard.mjs <the same 13 suites>`** — 228 cases. 2 were red, and both are
  artefacts of the copy: `application/closing an application stops its owned HTTP server…`
  (the copy has no `apps/ui/dist`) and `203/01 task00 — the lane's baselines are inert and
  pinned…` (`git check-attr` with no `.git`). Re-run in the checkout, the two suites passed
  35/35. Per file, the counts match the first run exactly.
- **`node --test packages/core/test/application.test.mjs`** — 2/2 pass.
- **`aof work doctor 212`** — warnings only (`numbering-gap`, `rubric-join-unchecked`,
  `depends-edges-unchecked`), no `control-unresolved` at either severity. **`aof work validate
  212`** — PASS.
  `verifies → tasks/00` to `tasks/04` (as above)

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | The first real use of `/aof:design-system mocks` (project-sijil 22, 2026-11-29) asked for the case the verb refuses: mocks for a milestone whose refine was already running in Codex, which cannot draw. `mocks target` refused correctly (`design-system-mocks-refined`), and the operator had to override it so that the mocks could be drawn in parallel. Nothing in the story supports "draw while a runtime that cannot draw is refining". | product gap | minor | non-blocker: the refusal is the contract that 212's operator decision set ("only a milestone that has not been refined"). The parallel case needs its own decision, for example letting the subcommand serve a refine run whose runtime holds no Artifact tool. Recall found no prior occurrence: 198/F-04, F-05 and F-07 have other causes. | backlog (to capture with `aof:add-story` on the operator's go) | open |

## Accept decision

**Held, then accepted, 2026-11-29.** At the first pass, tasks 00–04 were green on the committed
bytes and validate passed, but task 05's drawing scenarios had no evidence, so the story stayed
`in-review`. The operator then supplied the project-sijil run, recorded above. R2's refusal
scenario was proved twice. R2's drawing scenario was proved end to end, with the milestone
`in-progress` rather than `not-started`, after the operator overrode the refusal. R3's DESIGN.md
outcome was observed, though through a Codex refine rather than Claude's designer step, whose
prose task 04 holds. The operator judged the run to have worked, and on that judgement task 05 is
ticked. F-01 is a non-blocker, deferred. No blocker is open. Accepted with `aof work status 212
done`.
