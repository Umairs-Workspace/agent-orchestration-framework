---
doc: state
---
# 236 · Projects can mix spec and acceptance-criteria delivery by milestone — State

## Progress

On 2026-12-14 all seven stories reached Contract with example maps, task features
and build plans. Dependencies 229 and 230 are now done. The operator authorised
the isolated build while 230 awaited its final run. The branch includes 230
through `0e40e4af`. The 236/00–03 span leaves the parent lifecycle unchanged.

On 2026-12-15 stories 00–03 reached in-review. Story 04 stopped at the test handover. AOF rolled the failed run back to
`not-started` and kept the implementation and run history. The next eligible
member is 236/04.
The full milestone resumed on 2026-12-15. Story 04 cleared its two wave
failures and reached a second test handover in the archive suite. Story 05
is held for shared files. Story 06 depends on 04 and 05.
The failure reactor reset both 04 and 236 to `not-started`. The next
walk still selects 04. All edits and the earlier reviews are preserved.
The final verification and regression gate remain outstanding.

Run `20261215T185329429Z-cc8c250dcc2f-55277` cleared the archive handover
with 340 of 340 checks passing. All 54 native tests and 45 focused checks
passed. The scoped ladder passed with the same three warnings. Inline
self-review covered structure, behaviour, craft, security and the board
correction. Checks included the two application bindings on resume, the
operator-only answer, stale evidence, draft exclusion and close recovery.
No blocker remains for 04.

Story 05 passed 151 registered checks and 28 native doctor and validation
checks. The scoped gates passed with three warnings. Inline structural,
behavioural, craft and security review found no blocker. The lesson reader
lives with accounting so session startup imports no lesson grammar. Only
quality checks see drafts. The published owner supplies the source location
for index records, promotion metadata, audit citations and recurrence advice.

The 06 workflow installs passed the version and runtime matrix. Recorded CSV
runs held acceptance for the wrong order in both methods. A fresh reader
recovered the correction from each published source. Review aligned the
interactive build handoff with the plan and kept human-approved drafts stable.
The expanded registered run passed 573 checks. Native verification passed 70.
All seven stories were accepted. The detached run on bd6d8f5a expired
after 120 minutes. Its incomplete result remains in REGRESSION.md.
Use the operator's targeted strategy under Testing in SPEC.md and recheck
the scoped audit before accepting. Do not resume the old tree.

## Feedback (for retro)

- **236/04 archive handover, 2026-12-15.** Run `20261215T124615786Z-0001`
  passed 49 native checks and seven loop service checks. Both wave probes
  passed. AOF's 280-case selection identified ten failures. I wired the
  resumed review through both application bindings and accounted for the
  new loop-start module in the directory inventory. All 43 targeted checks
  then passed, including the operator answer on resume.
- Fix round `20261215T131635165Z-a625fa2dfdab-22993` passed 382 of 383,
  clearing all ten failures. The new-suite rule stopped this chain at run 2.
  The remaining case is `work/archive-is-a-move: 00 every reader that resolves by ref still answers for the archived item, and every walker that answers what-is-next does not`.
  At `test/work/stream/work-archive-is-a-move.test.mjs:470` the exact row
  for archived milestone 12 omits 236/02's delivery and decision summary.
  Actual output reports acceptance-criteria delivery and zero decisions.
  Update the exact legacy row check while retaining the archive assertions.
- The production UI build passed with a chunk-size warning. On a static
  fixture at /board, Chromium opened D1, retained the selected owner after
  escalation and retried unavailable decisions at 390, 768 and 1280px.
  The back button wraps into the lane header at the two smaller widths.
  Recheck the breadcrumb at those widths before final acceptance.

- **236/04 test handover, 2026-12-15.** Run `20261215T103853165Z-0000`
  ended with `test-fix-stopped`. Both evidence tasks have implementation and
  passing focused cases. Review is still pending. The 49 package tests passed.
  Scoped validation returned no findings. Doctor reported zero errors and
  warnings for the gap at 122, the missing rubric report and unchecked edges.
- The first registered selection passed 556 of 557 tests. The failure was
  `210/04 the refusal has no override of any kind`. Moving the story-work
  check ahead of the new item option fixed it. The isolated case and the
  fix round both passed that assertion.
- AOF's first fix request waited for a concurrent 156-suite run. I deliberately
  used `--failed --fresh` for a separate result and stopped my duplicate
  waiter after the result came back. The 36-suite round
  `20261215T120031092Z-98a68b0dabb8-68188` passed 525 of 532 cases.
  Four failures across three newly failing suites stopped the chain at
  round 2 under the new-suite rule. No automatic retry is authorised.
- FF-12706 reported the duplicate archived filter in the plan gate. FF-5301
  reported the worker import count. Changes since that run use the shared
  live-row predicate, load the spec case matcher only when needed, and
  explicitly count the delivery vocabulary while excluding publication code.
  The isolated recheck passed all eight cases across FF-5301, FF-12706 and
  FF-23603. All 29 cases in the acceptance plan suite also passed on the
  shared live-row predicate. These results leave the stop in force.
- The other two failures are in `test/loop/loop-command-wave.test.mjs`.
  `129/04 task00 the shell is measured smaller` saw 2,401 lines against a
  2,387 limit. `129/04 task04 the wave run is minted before the first dispatch
  and carries the wave; every lane run is its child` saw two milestone runs
  before dispatch instead of one. Concurrent story 237 edits the same loop
  and suite. Reconcile both checks on the combined tree before restarting
  236/04. I left the concurrent changes untouched.
- AOF classified the following `test/session/agent-session-driver-door.test.mjs`
  failures as pre-existing on the baseline. They were excluded from its
  progress count.
  - 53/00 task00 — all seventeen frozen names are importable by name from src/agent-session-driver.mjs (a LINK-time observable, checked in a fresh process, with a bogus eighteenth as the control)
  - 53/00 task01 — all 53 import-safe census members still link in one fresh process, and no named binding any of the 54 dependents takes from the sink is undefined
  - 53/00 task01 — scripts/pin-checkout-id.mjs is parsed but never executed: every sink binding in its static import links in a fresh consumer process

- **236/03 test handover, 2026-12-15.** The first run had three failures in
  570 cases. The rerun cleared all three and passed 261 of 262 cases. AOF
  stopped the chain under its “new suite failing” rule. The remaining case is
  `arch/FF-12702 (acd-number-null-safe): the inventory matches the source files that parse .number`
  in `test/arch/work/acd-number-null-safe.test.mjs`. Commit `0f2f9371` added
  a guarded conversion in `packages/work-loop/src/decision-review/driver.mjs`
  after the test baseline `c0b0d0bf`. The operator resumed 03–04. The
  inventory now includes the driver and the guard itself is unchanged.
  All 72 focused checks passed on re-entry, including FF-12702 and FF-23602.

## Notes & decisions in flight

- On the operator's re-entry at 18:34 UTC, run `20261215T183458842Z-0002`
  resumed 04 after the archive handover. The archive expectation now checks
  the method and zero decisions on the moved legacy milestone. The board
  keeps its return link on one line. In Chromium, both 390 and 768px
  screenshots now show the entire link above the lanes. The same keyboard
  workflow also passed at 1280px, including escalation and a failed fetch.
  The fixture serves the production build through Playwright request routing.
  The UI build reported the existing chunk size warning.

- The operator restarted the full milestone. Build run `20261215T124615786Z-0001`
  starts a new chain for 04. Delivery recall found the prior run
  `20261215T103853165Z-0000` with `test-fix-stopped` and no findings.
  The wave check needs to distinguish the new terminal start from a wave.
  Keep resumed builds under the cycle's existing review and grade checks.

- 236/03 attempt 2 resumed run `20261215T013152701Z-0000`, reclaimed as
  `runtime_offline`. Delivery recall returned that run and no findings.
  The earlier test handover is recorded above.

Keep one milestone identity through escalation. New projects default to spec delivery.
Use the four-document model described in the [proposal](../../planning/spec-delivery.md).
Retrospective analysis in spec delivery contributes lessons directly to OUTCOME.

- Security applies. Editable project records cross the acceptance boundary. See SECURITY.md.
- Compliance does not apply. This change classifies work and reuses existing run references. It introduces no new collection of personal or regulated data.
- ADR-002 diagram not drawn: diagram-generator-missing. The transition brief remains in ARCHITECTURE.md.
- Graph unavailable (`graphify-timeout` after 600 seconds). Used the source inspection fallback and ran derivation without the stale graph. The seven proposals are incomplete. Selected existing registered area suites over guessed root-level test names.
- Decision review reported off at Decide. No independent verdict is claimed.
- Mock review is pending on page m236 at version `1797287442-e937`. The design workflow saved the shared canvas in project config. See DESIGN.md for the page and four system gaps. Resume drawing session `e99a4876-67d7-4124-811e-07d47a638e01` at the approval step. Confirm the version again before import.
- Use exact CLI lookup for the method and decision summary. Keep the default list shape stable. On the board, reuse the detail view and display the method as read-only text.
- Keep the existing review gates. Escalate for a confirmed requirement for scenarios. A mandatory review on its own stays in the current method.
- The first three architecture controls passed their negative probes. See VERIFICATION.md. Story 05 owns FF-23604.
- The existing milestone follows ACD. Its proposed spec mode is what the stories deliver. The decision register and intake can proceed independently. The final walkthrough consumes the integrated result.
- Bundle ownership follows the tracked outputs check. Story 01 owns decision semantics. Story 06 owns their template and runtime guidance. The manifest and generated siblings are declared in 00 and 06, which run in sequence through the dependency graph.
- Refine restarted after a read-only database interrupted the first status transition. The replacement run has no session attribution.
- Architecture recall `d9250c96-d54f-414c-8e07-93c753dec04f` informed the source citations, separate lesson identities and red probes. Confirm both rendered runtime paths before relying on their prompts.
- Framing recall `68f417a6-96bb-4935-8ea5-1e7f9d818496` honours the near-miss in 204/R1. Compare matched work and report missing measurements explicitly. Acceptance does not depend on a future evaluator or a promised speedup.

## Verification

### Refinement checks

All seven example maps passed their story checks before task authoring.
The 14 features trace all 41 mapped examples. The milestone passed
`aof work validate 236` and the bundle output ownership check FF-7106.
Milestone doctor still reports `verification-register-missing` for the four
planned controls. The per-story checks and validation do not discharge them.

Board publication skipped in local file mode. The first mechanical assessment
created the plan at `intake` with a required security review and judgement
pending for the new ADRs and security record. Next run `$aof-assess 236`.

### Build checks for 236/00–03

- Story 00 passed 1,327 registered checks and 9 native checks. Story 01
  passed 109 registered and 19 native checks.
- Story 02 passed 643 of 652 checks initially. All 301 checks in the rerun
  passed after updating the board contract expectations. The 22 native
  checks passed and the UI production build succeeded with a chunk size warning.
  Design conformance is INCONCLUSIVE for both surfaces at 390, 768 and 1280px.
  No base URL was supplied or configured through `work.ui.baseUrl`. Browser
  layout and keyboard focus still need a rendered check.
- Inline self-review for 00–02 covered structure, behaviour, craft and security.
  Round one closed with zero blockers and no remaining findings to route.
  Graphify was unavailable, so the review used source references. The contract
  ratchet left some generated prompt and board expectation changes unclassified.
  Scope validation and doctor passed with the existing gap at 122, no rubric
  report and some dependency edges unchecked. These checks supply no independent
  sign-off.
- Story 03 uses `deliveryRequirement` in SPEC or project `work` settings.
  Values are `scenarios`, `security-document`, `compliance-document` and
  `clarification`. The last holds work. Review alone leaves spec delivery in
  place. Use `aof work assess <ref> --delivery spec|acd` to choose before
  execution or escalate to scenarios. Start and resume support read-only previews.
  Scripted sessions exercised direct builds, a joint approval, resume, a stale
  revision and interruption during escalation. A negative probe detected an
  omitted approval. The nine native readiness checks passed.

### Story 04 evidence

List one promise per line under `## Acceptance` in SPEC.md. The ID stays
with the result through verification. An automated check names its exact case.

```md
- [order] agent | CSV rows follow the visible sort order.
- [headers] test export/empty | An empty table yields only the column headers.
- [display] human | The operator confirms the preview is readable.
```

- Assess before building. The loop asks the operator about the named human
  checks before verification, including in autonomous mode. Answer through
  `aof work answer <ref> "Approve"` or `"Reject"` and resume the run.
- Use `aof test <suite> --item <ref> --reason "check empty export"` to collect
  case evidence. AOF saves the named results under `execution/evidence/tests/`.
  The regression gate remains separate.
- During verification, use `aof work status <ref> --run <verify-id> --observe <file>`.
  The JSON file contains an array such as
  `[{"id":"order","procedure":"Compare descending CSV with visible rows","observed":"19, 7","verdict":"pass"}]`.
  Keep scratch inputs outside the tested tree. A changed file can invalidate evidence.
- Inspect `aof work status <ref> --evidence --json`. After all checks pass,
  `aof work status <ref> done` signs SPEC and publishes OUTCOME. A retry finishes
  an interrupted publication. The receipt on both documents keeps an unfinished
  draft out of the capability index.
- The owner lock coordinates AOF writers. An external edit can still race the
  final file rename. Linked board updates and filesystem writes remain separate.

### Delivery checks

- [x] Both runtimes demonstrate mixed delivery and compatibility with existing work.
- [x] Sign-off refuses unsupported evidence and preserves human approval requirements.
- [x] Escalation preserves history and outstanding controls across resume.
- [x] A fresh session can recall a spec lesson exactly once without a separate retrospective.
