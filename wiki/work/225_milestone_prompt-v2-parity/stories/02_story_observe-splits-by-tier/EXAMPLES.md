# 225/02 · The cost report counts a build helper's code as build — example map
<!--
Drafted at refine's discovery beat, 2026-12-08. Amounts are output tokens unless named otherwise.
"Share" in R2 and R3 is a share of all output; the build and governance percentages are over
build plus governance only (ADR-003 §4).
E9's figure was corrected at `aof:verify 225`, 2026-12-08 (F-02): the first figure, 23,960 across 37
messages, was the whole session, which R3's window excludes.
-->

## R1 · A build helper's output counts as build, and the judge's as governance
- E1 · aof-helper-standard writes 600, aof-judge 300 and aof-architect 100: build 600 (60%), governance 400 (40%) [proposed]
- E2 · aof-developer writes 500 and aof-helper-light 500, nothing else: build 1,000 (100%), governance 0 (0%) [proposed]

## R2 · Output from an agent type the table does not name is unattributed, never governance
- E3 · aof-developer writes 500 and Explore 500: build 100% of build plus governance, and 500 unattributed shown beside it as 50% of all output [proposed]
- E4 · Only general-purpose runs, writing 300: no build or governance percentage is stated, and 300 unattributed is 100% of all output [proposed]

## R3 · The session's own output is reported as inline, unsplit, and never added to build or governance
- E5 · A solo refine with no agents, whose session writes 24,000: inline 24,000 is 100% of all output, and no build or governance percentage is stated [proposed]
- E6 · One session holds the runs of 225/01 and 225/02 at the same time: the milestone's report counts each of its messages once, and each story's report counts the messages inside its own run's start and end [proposed]
- E7 · A run whose record has no session id: its inline output is reported as not measured, never as 0 [proposed]

## R4 · Each message is counted once, however many transcript rows repeat it
- E8 · One message written as 3 rows, each carrying 507 output tokens: 507 output and 1 turn, not 1,521 and 3 [proposed]
- E9 · Story 00's session (8b19308b): about 21,420 inline output, the 32 messages inside its run's start and end, not the 82,119 the session's 101 rows add up to [proposed]
- E10 · A run record stamped with 80,019 output tokens: the report's per-phase table still shows 80,019, because a run's recorded spend is 225/06's to correct [stated Q1]

## Questions
- Q1 · business · answered · Run records' spend and cost, which `aof work observe` reports per phase, add up rows the same way: story 00's run records 80,019 output tokens and $5.66, against about 24,000 counted per message. Is that fixed in this milestone, in story 02, or later? Answered 2026-12-08: in a new story of this milestone, 225/06, so story 02 stays with the report's own counts.
- Q2 · technical · defaulted ADR-003 · When one session holds two runs, whose report gets its inline output? Each report counts the messages inside the runs it covers, once (E6).
- Q3 · technical · defaulted ADR-003 · What makes rows one message? Their `message.id`. Measured over 60 recent transcripts: rows sharing an id always carry identical usage, and every row with usage has an id.
- Q4 · technical · defaulted ADR-003 · A version 1 report changes: Explore and general-purpose output leaves governance for unattributed. ADR-003's Consequences accept it.
