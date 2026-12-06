# Independent per-story review

## ADR-001 · Pin review as a phase of the execution plan

Extend the existing session resolver and the existing phase-qualified settings and loop flags. A review-specific model or effort overrides the corresponding continue value independently. Resolve model ownership using the existing runtime resolver. A different review model can select a different runtime. Validate the effective combination against its own runtime and surface unsupported combinations before launch. Repair continues to use continue's choice. Review never inherits a native advisor attachment.

**Opt-in and naming (operator, 2026-12-06).** Code review is off unless it is turned on. Settings turn it on with a `work.agents.codeReview` block, whose optional `model`, `runtime` and `effort` override continue's part by part; an empty `{}` turns it on with continue's choice. One loop run turns it on with `--model code-review=<model>[:<effort>]`. `--thinking code-review=<level>` sets effort only when code review is on, and is refused alone, naming `--model code-review=…`. An unqualified `--model` or `--thinking` keeps its existing reach (refine, continue, verify) and never turns code review on. `--no-code-review` turns a configured code review off for one run. The declaration records whether code review is on, and a resume inherits it with the rest of the plan. The user-facing name is `code-review` in flags, messages and settings (`codeReview`); "review" alone is ambiguous. The existing `aof work drive review` verb keeps its identity, as the research recommended, and the loop's code-review phase drives it. The loop's start line and `--dry-run` state whether code review is on, and when it is off, how to turn it on.

Persist the resolved review choice with the loop declaration. Read a valid historical three-phase plan as a plan whose review inherits the **recorded** continue selection, including its runtime. Preserve existing resume conflict checks and do not rewrite historical records. A new selection must be visible in dry-run and actual run evidence. Use the same resolver for the direct drive and the loop. Relevant seams are `packages/execution/src/runtime-selection.mjs:175`, `packages/execution/src/session-model.mjs:82` and `packages/work-loop/src/commands/runtime-invocation.mjs:79`.

## ADR-002 · Run the installed review procedure cold and return a scoped verdict

Launch the installed review procedure in a fresh session through the existing Claude PTY or Codex native driver. The loop supplies the story, build run, captured change under review and review attempt identity. For a delta pass it also supplies the prior Blockers and fix delta. Each pass starts independently of maker and previous reviewer history. An interrupted reviewer may recover its own outstanding turn through existing identity checks. The maker alone may receive its own warm fix context. Do not rely on nested launches from within the builder.

The driven review returns a small, validated result bound to that story, reviewed build/change and review run. Use a run-scoped result handoff readable by the driver, then persist the validated verdict through the existing run writer. A result declares a completed pass and contains the findings and their evidence, including the gate's established Blocker claim fields. Treat missing, malformed, stale or mismatched output as an incomplete pass. Neither empty stdout nor successful phase termination means “clean”. Preserve code, tests and locked contracts during review. Keep findings and run evidence writable using the established work-record mechanism. The runtime session's permission decisions are a separate channel.

For a loop-owned agent build the shell consumes this report. For an operator-built story, including manual and teach, the existing procedure returns findings to the operator and may advance a clean whole story. Task-only review never promotes the parent. Installed procedures take ownership from the actual run context. The comparison for a loop build is the captured story change, including uncommitted and new files, even when another story shares the branch. Relevant seams are `packages/work-loop/src/commands/drive.mjs:129` and `packages/work-loop/src/commands/loop.mjs:182`.

## ADR-003 · Gate the status transition on durable independent evidence

When code review is on for the run, the loop records that a particular agent-built story revision needs review. When it is off, nothing here applies: the story takes today's path to the gate, and no code-review session starts. Continue retains its inline lenses and delegates the in-review transition to the loop for this path. Run the cheap build checks first. When eligible, dispatch the review phase once per story and change through the same lifecycle for single-story, wave and resumed execution. Honor existing loop stop, level and UAT boundaries. The story stays in-progress while a pass or fix is outstanding.

Persist the reviewer run ID, reviewed build/change identity, pass ordinal, verdict, admitted fix round and previous admitted Blocker count using the loop's run records. Reconcile against these identities on restart, including after a verdict is stored but before the status write. Idempotently advance a clean whole story through the existing status command. Maintain legacy handling of stories already in-review without new review lineage. Never use lifecycle status alone to reconstruct a pass for an in-progress build.

The existing `decideReviewGate` in `packages/work-loop/src/engine.mjs:755` owns admission for findings-bearing fixes. Supply its reproduced, deduplicated, classified Blocker claims, pass findings to continue, and re-review the fix independently. A clean pass takes the success path. Important findings and Nits retain their ordinary dispositions. Persisted pass ordinals describe actual passes. Only an admitted fix consumes the existing fix-round budget. Reuse the configured/default limit, hard cap and non-decreasing-count stop in the existing policy. A halted story stays below verify, with its last findings and reason visible to the operator.

## ADR-004 · Verify requires a clean code review once it is required, and only the operator skips it

A story owes a code review when settings carry `work.agents.codeReview`, or when the loop run that built its current change had code review on. The requirement is read from those two sources, never inferred from status. The door is `aof work status <story> done` in `packages/work/src/commands/item-status.mjs`, beside the regression gate's refusal, so a hand-run status move meets it as `aof:verify` does. A story that owes a code review and has no clean pass recorded for its current change is refused as `code-review-missing`. The refusal names the story and the remedy: run code review, or skip it with a reason.

`aof:verify <story> --skip-code-review "<reason>"` passes the skip to the status verb, which accepts the story and writes the reason into its record, as `--gate-override` does at the milestone door. A skip with no reason is refused. Only the operator gives it. `aof work loop` never passes it, and under `--autonomous` a story owed a code review is set aside and reported with the skip command, never skipped.

Code review is a story-level function. The code-review drive, `aof:review` and `--skip-code-review` each refuse a milestone ref, with no run minted (operator, 2026-12-06). A milestone's `done` adds no check of its own, because it already requires every story to be done.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-22201 | Review launch selection goes through the central runtime choice. A second review-model resolver in the loop must be detected. | `test/arch/session/acd-runtime-choice-owner.test.mjs` | ADR-001 |
| FF-22202 | The loop's review-fix admission uses the shared review bound. Introducing a private hard cap in the independent-review path must be detected. | `test/arch/loop/acd-loop-cap-single-home.test.mjs` | ADR-003 |

## Earlier decisions

m70/ADR-008 keeps the reviewer cold and the maker eligible for warm fixes. m71/ADR-001 and m71/00 retain cheap gates before paid review. m156's model-only routing and pinned mixed plans govern runtime selection. m71/ADR-006 continues to govern role lenses where applicable. m71/02 supplies the installed-procedure regression precedent. The new stage does not change lens concurrency.

## Story boundaries

The local graph rebuilt at 22:06 UTC on 2026-12-06 with 23,790 nodes, 52,478 edges and no model egress. The impact query links runtime selection to the drive, loop and config-inspection bindings. The runtime invocation feeds the loop and its phase suite. These form Story 00. The drive and runtime asset loader share the installed-procedure boundary. Together with the phase brief and run writer they form Story 01. The cycle, wave and loop modules each have their own core binding. Story 02 joins all three settlement paths to the existing gate. The code graph does not index the Markdown review command. Its bundle definition, installed copies and upgrade fixtures ground that part of the file declarations. The ordering follows the pinned selection and validated review result that the later stories consume.
