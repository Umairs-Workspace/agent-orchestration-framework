# 213/06 · A `@uat` parks only its own item — build plan

## Mechanism

Everything happens in the shell; the engine stays pure. Two seams already exist and are reused:

- **`setAside`**, the walk's memory of refs it will not re-offer (today: members handed to a plan
  at the cap). `offerFrom` already skips them and the walk already ends through an exhaustion
  path when nothing is left. Parks join it, with a parked list kept beside it holding each ref's
  kind (`uat` or `ask`) and facts.
- **`awaitAnswer`'s wait bound.** A `refine_first` lane already parks a question at its bound
  without halting the wave (131 FF-13105), and the fixture's immediate-park wait shows the bound
  can be zero. Under an autonomous declaration, the sequential shell calls the same function with
  an immediate wait; the result's `parked` goes into the parked list instead of becoming a halt.

Where an act or a settled verify today ends the loop on `uat-gate` (`loop.mjs`'s halt branch and the
cycle's post-verify return), branch once on `declaration.autonomous`: set aside, narrate one line,
continue. At the end of the walk, compose the end stop from the parked list: parked questions go
through `parkedHalt` exactly as today, so the halt is still spelled there; parked `@uat` items alone
give `uat-gate` with `parked` details; any other end stop carries the list beside its own details.
A `dependency-blocked` answer whose `waitingOn` are all parked refs is folded into that stop.

## Verification step

On the lane fixture, a three-story range where the first story holds `@uat` tasks and the second
asks: run it autonomous and sequential, then `refine_first`. Both end with one stop naming both
items, and the third story built. Run the same range without the flag: it halts at the first
story, as today. Then run `acd-loop-ask-waits-in-place` unchanged plus its new case.

A wrong build shows as a second stop line, the third story not driven, or a new `awaitAnswer(` site.

## Out of scope

- The flag and its declaration — 04, which this story reads.
- What a verify session does with `@uat` — 05.
