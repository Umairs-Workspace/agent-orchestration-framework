---
doc: examples
---
# 213/06 · A `@uat` parks only its own item — example map
<!--
Drafted at refine's discovery beat, 2026-11-29. Struck because the record answers them: that a
uat-gate parks the owning item and leaves its siblings going, and that today it halts the whole
loop (SPEC Scope, loop bullet); that only the item owning the @uat stops (STATE decision 2); that
@uat is never decided automatically (SPEC Out of scope). Relabelled technical: whether a park is a
new stop, what a resume does with a parked item, and how an item blocked behind a parked one is
reported.
-->

## R1 · Under --autonomous a @uat parks only its own item and the loop goes on; without it, the loop halts as today
- E1 · `aof work loop 7` where story 7/1's verify passes with 2 @uat scenarios: the loop halts on `uat-gate` at 7/1, and 7/2 is not driven [proposed]
- E2 · `aof work loop 7 --autonomous`, same range: 7/1 is set aside after its verify, and 7/2 and 7/3 are driven [proposed]
- E3 · `aof work loop 7-9 --autonomous` where 8 is a uat session: 8 is set aside, and 9 is driven when it does not depend on 8 [proposed]

## R2 · The loop ends once, naming every item waiting for a person
- E4 · Both 7/1 and 7/3 parked, the rest done: one `uat-gate` stop whose details list 7/1 and 7/3 with their @uat counts and say human sign-off is required [proposed]
- E5 · 9 depends on parked session 8: 9 is named under the `uat-gate` stop as waiting on 8, not reported as a `dependency-blocked` stop of its own [proposed]

## R3 · A blocked session's question parks its item too
- E7 · `aof work loop 7 --autonomous` where 7/2's build asks for a credential it lacks: the question is posted at once, 7/2 is set aside waiting on it, 7/3 is driven, and the loop ends on `session-needs-input` naming 7/2's question, with any parked @uat items listed beside it [stated Q1]
- E8 · The same loop without --autonomous: it waits in place for the answer, as today [stated Q1]

## R4 · A resume re-offers what is still waiting
- E6 · `aof work loop 7 --resume` before 7/1 is signed off: 7/1 is parked again and the loop ends on the same stop [proposed]
- E9 · `aof work loop 7 --resume` after the operator answered 7/2's question: 7/2's session resumes with the answer typed, and its build goes on [proposed]

## Questions
- Q1 · business · answered · When an autonomous loop's session is completely blocked and asks you something (a credential it lacks, say), should the loop set that item aside and keep driving the others, as it now does for a @uat, or wait for your answer as it does today? (Setting it aside keeps the range moving overnight; the question still reaches you, and the item resumes when you answer and `--resume`. Waiting keeps today's behaviour: the question reaches you at once, and nothing else moves until you answer.)
- Q2 · technical · defaulted ARCHITECTURE.md#ADR-006 · Is a park a new stop? (No: `LOOP_STOPS` is unchanged; the end stop is `uat-gate`, listing the parked items.)
- Q3 · technical · defaulted ARCHITECTURE.md#ADR-006 · What does a resume do with a parked item? (Re-offers it; it parks again until a human signs off.)
- Q4 · technical · defaulted ARCHITECTURE.md#ADR-006 · How is an item blocked only by a parked one reported? (Under the `uat-gate` stop, as waiting on it.)
