---
doc: examples
---
# 213/05 · Continue and verify decide, and stop only the blocked item — example map
<!--
Drafted at refine's discovery beat, 2026-11-29. Struck because the record answers them: that
continue settles its own judgement calls and verify runs everything except `@uat` (SPEC Scope);
that a `@uat` stops only its owning item and the rest is delivered (SPEC Objective; STATE decision
2); that `/aof:autonomous` passes the flag through (STATE decision 1). Relabelled technical: what
counts as a continue judgement call, whether a span may be widened, and where verify's triage
decisions are written.
-->

## R1 · Continue settles its judgement calls and records each
- E1 · `/aof:continue 7/2 --autonomous` where the developer finds the contract silent on whether an empty title is trimmed, and ADR-003 says inputs are trimmed at the door: D6 records "trimmed", citing ARCHITECTURE.md#ADR-003, and the build goes on [proposed]

## R2 · A blocked story is set aside, and the rest of the milestone is built
- E2 · `/aof:continue 7 --autonomous` where 7/2 has no tasks/: 7/1 and 7/3 are built and reviewed, and the hand-back names 7/2 as "not refined" [proposed]
- E3 · `/aof:continue 7/1-3 --autonomous` where 7/3 waits on 7/0, outside the span: 7/1 and 7/2 are built, 7/0 is not touched, and the hand-back names 7/3 waiting on 7/0 [proposed]
- E4 · 7/2's build stops converging after two no-progress rounds: 7/1 and 7/3 still go through the review gate, and the hand-back names 7/2 and the bound [proposed]

## R3 · Verify runs everything but @uat, and @uat stops only its own item
- E5 · `/aof:verify 7 --autonomous` where 7/3 has two @uat scenarios: 7/1 and 7/2 are accepted, 7/3 stays in-review, milestone 7 stays in-progress, and the hand-back's one stop names 7/3 and its two scenarios [proposed]
- E6 · A finding the PO would triage interactively: triaged and routed, with D7 recording the routing and its evidence [proposed]

## R4 · /aof:autonomous always runs the loop autonomously
- E7 · `/aof:autonomous 7-9`: the shell is run as "aof work loop 7-9 --level L2 --autonomous" [proposed]
- E8 · `/aof:autonomous 7-9 --max-attempts 2`: "aof work loop 7-9 --level L2 --cap 2 --autonomous" [proposed]

## Questions
- Q1 · technical · defaulted ARCHITECTURE.md#ADR-004 · What is a continue judgement call? (Anything continue or its roles would ask the operator about the build: a silent contract, a choice between two readings of an ADR. A bound that stops a build is not a call; it is a block for that story.)
- Q2 · technical · defaulted ARCHITECTURE.md#ADR-004 · May an autonomous continue widen a span? (No; a span is the operator's explicit scope.)
- Q3 · technical · defaulted ARCHITECTURE.md#ADR-002 · Where are verify's triage decisions written? (The milestone's DECISIONS.md, as every other decision.)
