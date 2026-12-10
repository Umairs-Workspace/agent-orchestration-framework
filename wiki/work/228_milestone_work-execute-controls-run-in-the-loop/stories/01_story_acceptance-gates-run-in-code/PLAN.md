# 01 · Acceptance refuses unsigned @uat work and a red milestone audit — build plan

## Mechanism

Both gates hang off the `done` edge of `work:status`, beside the three it already holds (document
budget, regression gate, code-review door), and use the same guard: they run only when `done` is a
legal edge for the item, so an item the lifecycle would refuse anyway never reaches them.

The `@uat` gate is a story-only check. A small pure reader module owns the sign-off grammar: it takes
the text of the `## User sign-off` block and answers, per task, whether that task is signed. The
status verb finds the story's `@uat` tasks by parsing each task `.feature` with the existing
feature parser (a scenario's `lane` is already `"uat"` when the tag is in scope, rule-scoped tags
included), reads the block from the milestone's `VERIFICATION.md` (or the standalone story's own),
and refuses with `uat-unsigned`, listing every unsigned task, before the transition is written.
Model the refusal on `codeReviewRefusal`: a coded `commandError` with a `detail` the `--json` face
carries.

The audit gate is milestone-only. `item-status` is constructed by a core factory with injected
collaborators; add the audit runner the same way (the binding hands in the audit command's `run`,
or a thin `auditItem(ref)` built from it), so `packages/work` never imports core. Call it scoped to
the milestone ref, split the findings by severity, refuse with `audit-red` on any error, and put the
warnings on the move's result (and the human face) the way `regressionGate` is reported today.
Order: after the regression gate, so the cheap refusals answer first.

The prompt and template work follows the sign-off grammar, so write the reader first and copy its
form into the template's new `## User sign-off` section and into every verify procedure source
(Claude v1 and v2, both Codex workflow variants). Then re-render this repository and refresh the
golden baselines that carry those files.

## Verification step

In a scratch copy, take a real in-review story with a `@uat` task: `aof work status <ref> done`
must refuse with `uat-unsigned` naming the task; add a PASS bullet in the pinned form and the same
command must accept. Then return milestone 227 to `in-review` in the scratch copy and accept it
with `--gate-override`: the output must show the audit's `evidence-registration-unchecked` warning
and the move must finish in seconds. A wrong answer looks like an accept with no warning printed
(the audit never ran), or a multi-minute wait (the unscoped census ran).

## Out of scope

- Any skip or override flag for either gate — ADR-002 rules out a `@uat` bypass; the audit
  override was ruled out by the operator (228/01 Q1, 2026-12-10).
- The ratchet on the `in-review` edge — 228/00 owns it, in a separate wave on the same file.
- Rewording historical sign-offs (`APPROVED`, `SIGNED OFF`) in delivered milestones — history
  keeps its wording, and those items never move to `done` again.
- The `aof work controls` rename — 228/05 renames whatever this story cites.

## Known traps

- The audit severity depends on the item's status (`severityOf`): a `done` item's findings are
  downgraded to warnings. Run the audit BEFORE the transition writes `done`, or every error reads
  as a warning and the gate never refuses.
- Prompt and template changes move hashes in `.aof/aof.lock.json` and several golden baselines;
  regenerate them, never hand-edit a hash.
