---
doc: state
---
# 236 · Projects can mix spec and acceptance-criteria delivery by milestone — State

## Progress

On 2026-12-14 all seven stories reached Contract with example maps, task features
and build plans. Dependencies 229 and 230 are now done. The operator authorised
the isolated build while 230 awaited its final run. The branch includes 230
through `0e40e4af`. The 236/00–03 span leaves the parent lifecycle unchanged.

On 2026-12-15 stories 00–02 reached in-review. Story 03 remains in progress
pending the test handover below. No milestone acceptance was attempted.

## Feedback (for retro)

- **236/03 test handover, 2026-12-15.** The first run had three failures in
  570 cases. The rerun cleared all three and passed 261 of 262 cases. AOF
  stopped the chain under its “new suite failing” rule. The remaining case is
  `arch/FF-12702 (acd-number-null-safe): the inventory matches the source files that parse .number`
  in `test/arch/work/acd-number-null-safe.test.mjs`. Commit `0f2f9371` added
  a guarded conversion in `packages/work-loop/src/decision-review/driver.mjs`
  after the test baseline `c0b0d0bf`. The inventory omits that file. Neither
  file changed in this span. Operator direction is needed before a new run.

## Notes & decisions in flight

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
- The four architecture tests are planned. Their verification register and observed failures are due when the controls land. Do not count a planned probe as evidence.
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

### Delivery checks

- [ ] Both runtimes demonstrate mixed delivery and compatibility with existing work.
- [ ] Sign-off refuses unsupported evidence and preserves human approval requirements.
- [ ] Escalation preserves history and outstanding controls across resume.
- [ ] A fresh session can recall a spec lesson exactly once without a separate retrospective.
