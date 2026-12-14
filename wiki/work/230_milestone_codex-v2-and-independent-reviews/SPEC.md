---
type: milestone
number: 230
slug: codex-v2-and-independent-reviews
title: "Codex v2 launch checks and independent review of builds and decisions"
status: in-progress
owner: product-owner
created: 2026-12-11
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
depends: [222, 227, 229]
---
# 230 · Codex v2 launch checks and independent review of builds and decisions

## Objective

An operator can launch Codex v2 with the configuration AOF validated, recover a missing code
review for the current build, and ask an independent reviewer to challenge decisions before
refine writes contracts. Each review clears only the gate for the work it examined.

The [227](../227_milestone_codex-prompt-v2/SPEC.md) assessment exposed two gaps at launch.
A Claude alias on a Codex helper disappeared from the installed TOML but still blocked all four
phases, even in solo mode. Removing the shared v2 workflow contract stopped only review.
The assessment also exposed a gap in [222](../222_milestone_independent-code-review-phase/SPEC.md).
After a recorded build, the recommended `aof work drive review <story>` returned a clean verdict
with no build or change identity. Acceptance still refused the story.

Even a correctly attributed code review checks implementation against decisions already made.
Structural review checks the ADRs, fitness functions check their invariants, QA checks the
scenarios and doctor checks the records. A poor decision can pass all four.

ai-workforce-platform shows the cost. Over its milestones 11 to 13, a platform meant for any number
of client platforms was built around one client, the company portal. The platform held the portal's
manifest, endpoints, issuer and tool response shape. Each step was an ADR or decision record, and
each was locally sensible. Every gate passed. The session that wrote the decisions was the one
answering the portal team's questions, and nobody outside that framing ever read them. That
session's own account is
`ai-workforce-platform/wiki/work/13_milestone_platform-messaging-channel/feedback/2026-12-10-company-portal-coupling.md`.
The remediation is a whole story (13/09).

With decision review enabled, refine pauses before writing contracts. A fresh Claude or Codex
session challenges the decisions against the system's purpose. The operator can use a stronger
model for this step. The reviewer reports concerns, the operator decides which choices to keep,
and refine revises only the choices the operator returns to it.

## Scope

### Recover a missing code review on Claude and Codex

- **Keep the build's actual change.** A story built directly or through the loop retains enough
  evidence to recover its change after a restart, even if review was deferred. Capture the
  starting point before edits and the result at build completion. Include new files, exclude
  pre-existing edits from the diff and keep unrelated work in other lanes out of the review.
  A fix pass retains its delta and the prior Blockers it answers. The first contract snapshot
  from 228 protects the story's criteria. It cannot identify a later build's own starting point.
- **Review the recorded build.** When `code-review-missing` names a story with a recorded build,
  `aof work drive review <story>` finds that build and its captured change without requiring the
  operator to supply a handoff file. The fresh reviewer receives the build ID, change ID,
  captured diff and its own review run ID. A clean report clears the requirement for that build
  whether settings, the run or the plan required it. The operator can retry acceptance without
  rebuilding or skipping review.
- **Check again at acceptance.** A newer build or a change to the reviewed implementation,
  tests or task contracts invalidates the verdict. Recording review evidence, moving status or
  completing an unrelated story leaves it valid. If an older run lacks a recoverable change,
  explain how to capture a new build before starting a paid review. Never substitute the current
  checkout for missing evidence or attach a late result to a newer build. Keep 222's hand-review
  route, treatment of non-blocking findings, report validation and protection against reviewer edits.

### Honour the installed Codex v2 configuration

- **Resolve helper pins consistently.** When a light or standard helper selects a Claude alias,
  validation names the offending key and warns that the helper inherits the session model.
  Rendering and driven execution honour that fallback, including in solo mode. A valid native
  pin on the other tier remains effective. Keep normal validation of unsupported native model IDs.
- **Check the installation before launch.** For `refine`, `build` (called `continue` in 227),
  `review` and `verify`, check the native entry, attached procedure, v2 markers, shared
  `workflow-contract-v2.md` and required guides. Check fresh and resumed loops and direct drives
  in the checkout they use. A missing or incompatible asset names its path and
  `aof work update` before a new run or session starts. Preserve v1 asset and model behaviour.
- **Describe what the launcher can do.** Qualify named helper selection in the operator guide
  and installed guidance. A model ID in a helper's TOML shows how it is configured. Selecting
  that helper requires a launcher that exposes named profiles. Otherwise work inline and avoid
  claiming a helper ran on the pinned model. See [227's live observation](../227_milestone_codex-prompt-v2/VERIFICATION.md#22701--accepted-with-a-measured-capability-limit).
- **Allow delegation within one story.** When only one story is ready, keep its build in
  the current checkout. An orchestrated session can still use helpers for independent
  work inside that story. Preserve solo mode, dispatch limits and review independence.

### Run decision review before contract authoring

Milestone 52 spent 38% of agent-active time reapplying architecture changes to contracts.
229's ordinary reassessment at the end of refine would catch decisions too late. The order
for an item that needs review is **Decide → decision review → contracts → build**.

- **One review per set of decisions.** Review the milestone's decisions once for all its
  stories. A direct build of a child must honour the parent's review. A standalone story uses
  its own decisions. Chores, spikes and items with no decisions need no review session.
- **Pause inside refine.** Check the ADRs in `ARCHITECTURE.md` and choices in `DECISIONS.md`
  when Decide closes, even if the intake plan saw neither file. For a story without a separate
  Decide stage, check before formulation. Apply this to interactive refine, `--all`, autonomous
  runs and the loop. No contract writer starts while that review is outstanding. Include
  decisions added later in refinement, even after the initial review. Check again before
  dependent work continues. Build and verify also use `DECISIONS.md`. Their operational
  entries alone must never send a sibling story back through refinement.
- **Make it a plan step.** In 229's plans, `decision-review` follows `refine` and precedes
  `build`. Schedule the reviewer at the pause while refinement is still open. Assessment
  records the step as soon as enabled review has decisions to examine. Resume the remaining
  refinement work after it clears, without replaying Decide. Reassessment at refine close
  reuses current evidence.
  `aof work controls check` recognises it as a verifier of refine's decisions and checks its
  attempt budget. Starting without a saved plan applies the same rules.

### Select the reviewer

- **Opt in.** Set `work.agents.decisionReview` (`{}` suffices) or pass
  `--model decision-review=<model>[:<effort>]` for one run. A required step in the item's
  plan also enables review. Unqualified model flags cannot enable it. Refuse
  `--thinking decision-review=<level>` alone when review is off. With no
  requirement, preserve existing refine and build behaviour.
- **Respect the selected runtime.** Resolve optional `model`, `runtime` and `effort` in
  229's order, from the plan step, flags, settings and finally refine. On a different runtime
  use that runtime's default model when no review model was chosen. Validate the combination
  before launch. Resume keeps the recorded choice, including any launch suppression.
- **Separate scheduling from permission to proceed.** As with code review,
  `--no-decision-review` suppresses automatic launch for this run. Refuse conflicting
  review flags. Suppression leaves any obligation from settings, a required plan step or the
  run that refined the item open. Explain the stop at the review pause.
- **Show the choice.** The start line, `--dry-run` and refine's handoff show whether review
  is enabled, deferred until decisions exist or outstanding, and how to proceed. Dry runs
  start no model and write no evidence.

### Challenge the decisions independently

- **Give the reviewer its own context.** The loop starts a fresh session on either runtime.
  Supply the SPEC or standalone STORY, current decisions, relevant code and earlier decisions
  that show how the system evolved. Exclude transcripts, chat, the originating request and
  the deciding session's brief. Do not follow chat pointers in decision evidence. Interactive
  refine hands off to the same review path. Inline self-review cannot clear this step.
- **A decision-review lens.** Explain the goal and its reasons. Ask who depends on whom, who
  owns what, and what a second consumer would have to do if the system names, holds or serves
  one consumer in particular. Look for special cases that survived the introduction of a general
  model and decisions judged only against the decision immediately before them.
- **Require evidence.** Use the portal case as a worked example. Apply the confidence and
  evidence rules of `reporting-bar.md` to decisions. Cite the decision, the affected consumer
  or owner and a concrete consequence grounded in the system's stated purpose. A sound set
  can be clean. The reviewer needs no task files, implementation diff or existing story
  `reads:` list. Ship this guidance through `aof work update` for both prompt versions,
  including a v1-only installation without the v2 guides.

### Resolve the review and resume

Bind the report to the item, review run and exact decisions reviewed. The driver checks that
the reviewer left decisions, contracts and code untouched, including files under the work directory.
An exit code alone, a missing or malformed report, or a report for another revision cannot
clear the gate.

| Result | What happens next |
| --- | --- |
| Clean | Continue once with the reviewed decisions. |
| Findings | The loop pauses the item and presents one question at a time through `aof work questions` and `aof work answer`, including in autonomous mode. |
| Operator keeps a choice | Record the reason against the finding. If all choices are kept, continue without another review. Preserve the original verdict and the operator's answers. |
| Operator requests a change | Collect the remaining answers, then have refine supersede the returned ADRs or decisions. Review the revised set once. Preserve answers to unchanged findings. |
| Interrupted or incomplete | Resume at the unresolved question or retry the incomplete review within the step budget. Preserve prior answers and attempt counts. At the limit, stop with a recovery instruction. |

Check again before every build, including direct drives and resumed lanes. Added, replaced,
edited or removed refinement decisions invalidate the old evidence. Status changes, review
records and operator reasons alone do not. A missing decision file that was previously reviewed cannot
silently turn the item into one that decided nothing. Never reuse code or security review
as decision review, or the reverse.

If review is owed, refuse the build with `decision-review-missing`, name the owning item and
give the command to run the missing review without rewriting existing contracts. For a parked
question, show the question and the answer command instead of starting another review.
Only the operator may use `--skip-decision-review "<reason>"`. Record a nonblank reason for that item and
revision. The skip clears the same pause and build check, expires when the decisions change
and never counts as a clean verdict. A generic plan skip cannot substitute for it.

### Operator checks

- On both runtimes, build a story, restart, recover its missing code review directly and retry
  acceptance after a status-only change. In a second run edit a reviewed file after review
  without minting another build. Confirm the stale verdict fails.
- On Codex v2, try a Claude alias on one helper and a native pin on the other. Then remove the
  shared contract and check that each lifecycle phase stops before launch.
- Exercise both prompt versions and both runtimes, including a cross-runtime review. Start with
  no ADR, add one during Decide and confirm the separate review starts before the first task.
  Keep the first choice, stop, resume and return the second for revision. Confirm the new
  review runs once and the first answer is honoured when only the question is reworded.
  Ask again if the decision, citation, affected party or consequence changes, or the
  match is ambiguous.
- Try a direct child build with its parent's review outstanding. Check suppression, a blank
  skip reason, a reasoned skip and a subsequent ADR change. Only the reasoned skip clears
  that revision. With review disabled or no decisions made, confirm no reviewer launches.
- Replay ai-workforce-platform milestones 11 and 12 using only material available then.
  Look for the link between 11 ADR-003 and 12's client registration, cutover or D7. Withhold
  the later incident report and remediation. Since the lens teaches this example, also test
  an unfamiliar case of the same failure and a sound design in which a client owns its own
  integration details. A reviewer that flags both has failed the comparison.

### Out of scope

- **Changing defaults.** Decision review stays opt-in. Making prompt v2 the default remains a
  [separate milestone](../backlog/milestone_prompt-v2-by-default/SPEC.md).
- **Expanding the decision reviewer's remit.** Refine checks task contracts and code review
  checks the implementation.
- **Automatically revising a decision in reply to a finding.** Keeping or changing a decision is the
  operator's call.

## Stories

- [ ] [00 · A direct code review clears the recorded build](stories/00_story_recover-the-recorded-build/STORY.md)
- [ ] [01 · Codex launches with the helper settings and assets it validated](stories/01_story_codex-launch-checks/STORY.md)
- [ ] [02 · A milestone and its stories share one review of the current decisions](stories/02_story_identify-the-current-decisions/STORY.md)
- [ ] [03 · An operator can choose a decision reviewer and resume with the same settings](stories/03_story_plan-the-decision-review/STORY.md)
- [ ] [04 · A fresh reviewer challenges decisions on Claude or Codex](stories/04_story_independent-decision-verdict/STORY.md)
- [ ] [05 · The operator can keep or return each decision and recover after a stop](stories/05_story_settle-decision-findings/STORY.md)
- [x] [06 · Refinement pauses before contracts and every build checks the current review](stories/06_story_gate-contracts-and-builds/STORY.md)
- [x] [07 · An orchestrated build can delegate work within a single story](stories/07_story_delegate-within-a-story/STORY.md)

00 and 01 can proceed together. Decision review reuses the corrected build review machinery
from 00. Complete 01 before making prompt v2 the default. See the
[story boundaries](ARCHITECTURE.md#story-boundaries) for dependencies and shared files.

## Dependencies

- [222](../222_milestone_independent-code-review-phase/SPEC.md) supplies the review drive,
  model and runtime settings, flags, acceptance gate and operator skip. It builds on 221's
  routing, where the loop starts the independent session.
- [227](../227_milestone_codex-prompt-v2/SPEC.md) supplies the native v2 skills, helper
  definitions, shared contract and review assets.
- [229](../229_milestone_work-execute-front-door/SPEC.md) supplies the `build` name, the
  `aof work start`, `stop` and `resume` lifecycle, and the plans the loop runs. Its plans and
  `aof work controls check` gain the `decision-review` step here.
