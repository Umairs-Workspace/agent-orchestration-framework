---
doc: decisions
---
# Decisions

The operator stated the direction for m230/F-48 and m230/F-49 in session
d81ca0bf-3cb1-410b-a3de-52aca119d1cf at 2026-12-15T01:24Z and asked for D1 first. Each entry
records that direction against the code it changes.

## D1 · Who disposes of a decision finding in an autonomous loop?

- **Stage:** refine
- **Settles:** 237 Q1
- **Decision:** This decision supersedes the operator-only disposition of `return` in m230/ADR-007 and m230/ADR-009, for a loop started or resumed with `--autonomous` and for nothing else. In that loop the coordinator records each finding of a review it launched, with attempts remaining, as `return`. It marks the answer as the run's own, with the run id, never as an operator answer, and parks no question. The findings travel to the revising refine drive with the returned ids. `keep` and a reasoned skip stay operator-only, behind m230/F-16's guard (`ctx.loopDrive`, `AOF_RUN_ID`, `AOF_LOOP_RUN_ID`, `AOF_LOOP_RESULT_FILE`), because each accepts a risk. A question already parked for the operator stays theirs, and the run never answers it. A loop without the flag, an interactive `aof:refine --autonomous` checkpoint and a direct `aof work drive decision-review` behave as today.
- **Evidence:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:24Z; ../230_milestone_codex-v2-and-independent-reviews/VERIFICATION.md#findings (F-16, F-49); ../230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-007-recover-on-the-owning-item-and-settle-answers-once; ../230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-009-separate-review-evidence-from-the-launch-prompt; packages/work-loop/src/decision-review/coordinator.mjs (`recover`, the waiting branch)
- **Why:** The operator starts an autonomous run to walk away from it. A return accepts no risk: it asks refine to revise and a fresh reviewer to look again. Keep and skip each accept a risk, so they stay with the person accountable for it. Leaving parked questions alone means a question the run itself handed to the operator (D3) is never taken back.
- **Taken:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:40Z

## D2 · How does an autonomous run count its review attempts across revisions?

- **Stage:** refine
- **Settles:** 237 Q2
- **Decision:** The attempt budget is the decision-review step's `budget.attempts` in the owner's plan, else the configured ceiling, as today. A review of a revision that an autonomous return produced counts against the same budget as the review that returned it, back to the first revision in that chain. A revision that an operator's answer produced, or one with no autonomous return behind it, starts its own count, as today.
- **Evidence:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:24Z ("re-reviews within the decision-review step's attempt budget, and stops only when the attempts are spent"); packages/work/src/plan-store.mjs (`decisionSubject` counts `used` on the current revision only)
- **Why:** Today `used` counts reviews of the current revision only, and every return yields a new revision. Without a chained count an autonomous run that keeps drawing findings would never spend its attempts and never stop.
- **Taken:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:40Z

## D3 · What happens when the attempts are spent and findings remain?

- **Stage:** refine
- **Settles:** 237 Q3
- **Decision:** The review that spends the last attempt returns nothing. The coordinator parks its first finding as the ordinary operator question, and the loop halts `decision-review-missing`. The halt names the attempts spent out of the budget, the answer commands, `aof work questions`, and `aof work drive decision-review <owner> --skip-decision-review "<reason>"`.
- **Evidence:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:24Z ("stops only when the attempts are spent"); ../230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-007-recover-on-the-owning-item-and-settle-answers-once ("At exhaustion show the outstanding reason and operator recovery route")
- **Why:** A return at that point would start a revision that no review can check. Parking the finding gives the operator all three choices on the evidence the last reviewer produced, through the existing channel.
- **Taken:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:40Z

## D4 · Where does the loop record its declaration so that any halt can be resumed?

- **Stage:** refine
- **Settles:** 237 Q4
- **Decision:** A fresh start, never a `--resume`, records its declaration before its first act. It mints one run on the scope's item, with `brief.phase` `loop-start` and `brief.loop` the declaration, and completes it `done` at once, the way the coordinator mints its `decision-checkpoint` run. Every later phase run carries the same declaration under the same loop run id, as today. `readLoopDeclaration`, `resumeTarget` and `startsOnNode` read it unchanged. The halt line and the decision answer keep printing `aof work resume <scope>`, and it now continues with the original level, cap, `--autonomous`, `--all` and supervision. A halt recorded before this change carries no declaration and still refuses `resume-not-started`, naming `aof work start <ref>`.
- **Evidence:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:24Z ("Fix the cause … by recording the declaration when the loop starts. Don't just reword the messages"); archive/53_milestone_loop-artifact/ARCHITECTURE.md (ADR-004: the declaration rides the brief of every run the loop mints, no new store); 213_milestone_autonomous-mode/ARCHITECTURE.md (ADR-005: `autonomous` lives on the declaration); packages/work-loop/src/commands/loop.mjs (`reviewBoundary` halts before the first `declarationFor`); packages/work-loop/src/commands/lifecycle.mjs (`resumeTarget`)
- **Why:** The declaration already lives only on run records, and every reader resolves it there. One more run the loop mints, with the same envelope, needs no new reader and no second store. The run-started reactor moves the item to in-progress at the start rather than at the first phase run. That is accurate, because the operator has started the work. The start record is never live, the same window that exists today between two phase runs.
- **Taken:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:40Z

## D5 · How does a halt show a parked decision finding?

- **Stage:** refine
- **Settles:** 237 Q5
- **Decision:** One renderer writes the question that is stored on the ask and printed. It has one labelled line each for the finding, the decision, the citation, who is affected, the consequence and the question. Then come the two `aof work answer <owner> "<token> keep <reason>"` and `"<token> return"` commands, then `aof work questions`. The loop prints it once. The halt line names the stop and `aof work resume <scope>`, and its facts do not repeat the question.
- **Evidence:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:24Z ("Show it once, with its answer commands"); packages/work-loop/src/decision-review/coordinator.mjs (`question` joins bare fields); packages/work-loop/src/commands/loop.mjs (`reviewBoundary` narrates the message, then `reportLine` prints it again in the halt facts)
- **Why:** The operator reads the halt to decide. A question printed twice, as unlabelled lines, made them work out which line was which.
- **Taken:** session d81ca0bf-3cb1-410b-a3de-52aca119d1cf 2026-12-15T01:40Z

## D6 · How is an autonomous chain of revisions bounded against refine's own attempts?

- **Stage:** build
- **Settles:** 237 task01 E2
- **Decision:** Under `--autonomous`, a refine drive that revises returned decisions does not count against refine's per-(ref, step) cycle cap. The decision-review step's attempts bound it (D2). A revise that leaves the decision revision unchanged halts `decision-review-missing` rather than driving refine again. A loop without the flag counts every refine drive, as today.
- **Evidence:** packages/work-loop/src/commands/loop.mjs (`stepCap` is the plan's `budget.attempts` for refine, which `assess` sets to the same ceiling as the decision-review step); tasks/01_attempts-span-autonomous-revisions.feature (E2: with 3 attempts the clean third review admits build); session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T10:55Z (measured: with the default ceiling of 3, decide, two revisions and formulate are four refine drives, and the fourth hit the cap)
- **Why:** On a milestone each revision is one more refine drive. Counted against refine's cap, a chain that D2 admits would exhaust refine first, and E2 would end in cap exhaustion after a clean review. The halt on an unchanged revision is the bound that the cycle count no longer supplies.
- **Taken:** session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T11:11Z

## D7 · Is a start whose latest run is parked on the operator still live?

- **Stage:** build
- **Settles:** 237 task02 E11
- **Decision:** No. `startsOnNode` reads a running run whose last ask was parked, with no heartbeat since the park, as not live, so `aof work resume <ref>` continues it rather than refusing `resume-running` until the heartbeat goes stale. Answering keeps `parkedAt`, so a beat after the park is what shows a resumed loop driving the run again, and that run stays live. `aof work stop <ref>` keeps its own liveness read; `aof work stop` with no ref reads `startsOnNode` and so treats a parked start as not running.
- **Evidence:** packages/work-loop/src/stop.mjs (`startsOnNode`); packages/work-loop/src/commands/lifecycle.mjs (`resumeTarget` refuses a live start); session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T11:06Z (measured: a loop halted on a parked approval, the run stayed `running` with a fresh heartbeat and `parkedAt` set, and the printed resume refused `resume-running`)
- **Why:** A parked ask is the loop handing its wait to the operator as it halts, so no loop owns the run. D4 promises that the resume line every halt prints works, and this halt printed one that did not.
- **Taken:** session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T11:11Z

## D8 · Where do the returned findings reach the revising refine?

- **Stage:** build
- **Settles:** 237 task00 E1
- **Decision:** The decision gate returns the returned findings beside their decision ids, and the refine instruction lists each one after `--revise-decisions <ids>`: id, decision, citation, question, affected party and consequence. The compiled phase brief is unchanged. The list follows every return, the operator's as well as the run's.
- **Evidence:** packages/work-loop/src/commands/drive.mjs (`phaseInstruction` already carries `--revise-decisions` on both transports); packages/work/src/plan-store.mjs (`decisionAdmission`); packages/work/src/phase-brief.mjs (the brief is a bounded compiler of the item's documents, not of run records)
- **Why:** The instruction is the one place both the Claude and the Codex drive already carry the returned ids. Putting the findings there gives refine the reviewer's reasons without adding a run-record section to the bounded brief.
- **Taken:** session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T11:11Z

## D9 · Does an autonomous loop ever stop for a decision finding?

- **Stage:** refine
- **Settles:** 237 Q1, Q3
- **Decision:** Supersedes D1 and D3 for `--autonomous` loops. An autonomous loop never parks a decision finding. While attempts remain it returns each finding to refine, as in D1. Once the attempts are spent, it keeps every remaining finding with the reason "kept by the autonomous run: N of N decision-review attempts spent; review it later", and goes on. A finding parked earlier, by an earlier run or while the loop was halted, is taken over the same way when an autonomous loop starts or resumes. The operator's `aof work answer` and the reasoned skip keep m230/F-16's guard, and a loop without the flag parks as before.
- **Evidence:** session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T22:00Z ("If it's going to stop every milestone because it can't figure out what to do, then that's not really autonomous"); voice-vox-web 406, where six reviews in a row each found a different decision (D5 to D12) and the budget ran out every time
- **Why:** The operator starts an autonomous run so that it does not stop for them. A reviewer that finds something new in every revision exhausts any fixed budget, so stopping at exhaustion makes every such milestone halt. Keeping with the budget named records the risk the run accepted, for the operator to review later.
- **Taken:** session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-15T22:05Z

## D10 · What does a loop do when a build or verify finds the owner's decision review owed?

- **Stage:** refine
- **Settles:** 237 Q1
- **Decision:** The loop settles the owner's decision gate before every act, and again whenever a build or verify settle is refused `decision-review-missing`, exactly as it does at a refine boundary: it reviews, and an autonomous loop returns or keeps the findings (D9). Returned findings make the loop's next act a refine of the owner with `--revise-decisions`, after which it continues. A gate that refuses again on decisions it has already settled halts `decision-review-missing` instead of crashing. A refusal the gate cannot explain is rethrown.
- **Evidence:** voice-vox-web 406, 2026-12-16T01:21Z: story 406/01's refine added refine-stage decisions D13 onwards, and the loop crashed (exit 1) on the refusal after 406/01's verify; packages/work-loop/src/commands/loop.mjs (the boundary ran on refine acts alone)
- **Why:** A story's refine, build or verify may add a design decision to the owner's register, which makes its review owed again mid-walk. Settling it only at refine acts left the refusal uncaught.
- **Taken:** session 06bb2662-6bc9-4730-9ecf-92094cf42397 2026-12-16T01:45Z
