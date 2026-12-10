# Finding triage at the close of a review

Read by `aof:continue` (and `aof:review`) when a review pass closes with at least one surviving
non-Blocker finding.

**At the CLOSE of the review pass — once, never inside a round** — every surviving non-Blocker
finding is routed, so that capping the rounds SCHEDULES the remaining work instead of dropping
it. A Blocker is not routed here: it was chased in a round, or it is named in the bounded stop.
A claim that did not reproduce was discarded before the close. Two lenses reporting one defect
is one finding, routed once.

Put each surviving finding to these **five ordered questions** and take the first answer:

1. **Does it require a change to a locked contract — a delivered `.feature`, or an ADR?** → it
   is an **amendment**, ratified in the beat that raised it. **No item is created**, and the
   delivered `.feature` is never edited: the rule lands in the accepting item's own contract, or
   as a new superseding ADR.
2. **Is the remedy cheaper than the driver that would carry it?** → it is **`fixed`**, applied
   at this close, and **no item is created**. Weigh the remedy against the ceremony a driver
   costs — a top-level folder and its record doc, a Definition of Done to author, a validate
   gate the stream must keep green, and a whole `aof:verify` session to close it — never
   against a line count or a duration, which is a judgement about the code rather than about
   what scheduling it would cost. This question is asked BEFORE the next one on purpose: a
   remedy that is both cheap and checklist-shaped is fixed, not scheduled. Fixing at the close
   is applying a confirmed fix, so it mints no review round; every surviving finding is routed
   exactly once, so N findings admit at most N fixes and the close still terminates.
   **Only an Important finding reaches this question** — a Nit is recorded at question 5.
   **The driver being weighed is a story the operator must refine**, since 123 left no lighter
   one. The bar is therefore higher than it was, and deliberately: fix it here if it is small,
   and log it as a story if it is not.
3. **Is it discharged by a checklist against existing code, with no new acceptance criteria?** →
   **the loop creates nothing.** It is chore-shaped work that question 2 has already found too
   expensive to fix at this close, so it is handed back to the operator as a **story** shape —
   the routing question 4 takes, recorded as `story (operator)` with the shape the story would
   take. A Nit never reaches this question at all.
   This question minted a top-level driver until 123, and it was the last door through which a
   review pass could deposit work in the stream as a side effect of being thorough: measured
   2026-09-06, milestone 119's closes minted three, and 118/01's depth bound answered correctly
   for every one of them because the item under review was not a chore.
   **When the item under review is ITSELF a chore**, the remedy folds into
   the reviewed chore's own `## Definition of Done` instead — an **amendment**, creating
   nothing, exactly as question 1 already means, and a cheaper destination than a story the
   operator must refine. A remedy that does not belong in that checklist is handed back to the
   operator as a story shape rather than folded.
4. **Does it need new acceptance criteria a `.feature` must state?** → **the loop creates
   nothing.** Record the routing as `story (operator)` with the shape the story would take, and
   hand back. This is the one question whose answer is new acceptance criteria, so it is where
   the machine stops and the human starts.
5. **Otherwise** → it stays a **recorded finding** in the milestone's `STATE.md`
   `## Feedback (for retro)`, landed in `VERIFICATION.md`'s register with its allocated id by
   the record's writer at `aof:verify`.

**The loop creates NO item.** No answer above ends in a creation: an amendment lands in a
contract, a `fixed` remedy lands in the code at the close that found it, a `recorded` finding
lands in `STATE.md`, and everything else is handed back as a story shape. It never creates a
story — authoring criteria is a refine act, and a story born without criteria is the unbounded
backlog this rule exists to prevent — it never creates a milestone, which is the operator's
call, and since 123 it no longer creates the one `chore` 71/ADR-003 allowed it. That authority
is narrowed to zero rather than contradicted: an operator who wants chore-shaped work scheduled
still schedules it by hand, which is where the decision belonged. **Name no creating verb here**
— there is no creation for one to perform.

**Allocate no finding id and print no `@finding-<id>` tag.** The only findings register is the
milestone's `VERIFICATION.md`, authored at `aof:verify`; at review-close time neither
it nor an allocator exists. The back-reference names the finding by title, and `routed-to`
closes the trace from the other end at the gate.

Report what the close routed: each surviving finding with the routing it took, what each `fixed`
finding changed, and each finding handed to the operator as a story shape. A close creates no
item, so it has no created ref to name. A close with nothing surviving routes nothing, creates
nothing, and says so.
