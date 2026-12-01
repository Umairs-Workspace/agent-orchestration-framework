---
doc: examples
---
# 213/03 · Refine decides, and asks only when blocked — example map
<!--
Drafted at refine's discovery beat, 2026-11-29. Struck because the record answers them: the three
sources and the record beside each question (SPEC Objective); what completely blocked means and
that a block stops only its item (SPEC Objective; STATE decision 2); that policy and expert-level
domain questions, and the mock question, are decided and `--all` drops its end stop (SPEC Scope,
refine bullet). Relabelled technical: where the prose lives, how a blocked question that an answer
could settle reaches the operator, and which section of the design-system fragment carries the
approval. Open on 213/01 Q1: whether a question nothing bears on blocks; the beat's wording follows
that answer, and no example here depends on it.
-->

## R1 · With --autonomous, refine settles every question itself and records each one
- E1 · Story 7/2's map holds "Q1 · policy · open · Does a reserved book count toward the five?" and SPEC.md#scope says a reservation holds a copy: refine writes D1 settling "7/2 Q1" with evidence "SPEC.md#scope", labels Q1 `decided D1`, and asks nothing [proposed]
- E2 · Operator-aware on, Q2 a `domain` question in a domain the operator knows at `expert`: decided and recorded rather than asked [proposed]
- E3 · Operator-aware on, Q3 a `domain` question at `new` that research settles with a sourced F2: closed `researched F2`, with no decision written [proposed]

## R2 · A completely blocked story waits at its Contract gate, and the rest go on
- E4 · `/aof:refine 7 --all --autonomous` where 7/1 has no open question and 7/2 needs a vendor credential refine does not have: 7/1's contract is authored, 7/2 has no tasks/, and the hand-back names 7/2 and "a credential" [proposed]

## R3 · Only an autonomous cascade drops its end review, and it stops only for what blocks it
- E5 · `/aof:refine 7 --all --autonomous` with nothing blocked: no question is put to the operator, and the hand-back lists D1 to D4 apart from the defaults [proposed]
- E8 · `/aof:refine 7 --all` with Q1 open, without the flag: Q1 is asked at the single end review, as today [proposed]

## R4 · The mock approval is decided
- E6 · Every surface, state and breakpoint of milestone 7 drawn on the system: D5 decides Approve, and the import is approved by "decision D5" [proposed]
- E7 · One surface's error state not drawn: D5 decides Later, and DESIGN.md names the page as awaiting approval [proposed]

## Questions
- Q1 · technical · defaulted ARCHITECTURE.md#ADR-004 · Where does the prose live? (The rule once in the core command and its Codex variant; the map's parts in both discovery fragments, Claude and Codex; the approval in the design-system fragment; the Hyperagent skill carries the same.)
- Q2 · technical · defaulted ARCHITECTURE.md#ADR-004 · How does a blocked question that an answer could settle reach the operator? (At the one end stop, asked by its token as today; a block no answer can clear, such as a missing credential, is named, not asked.)
- Q3 · technical · defaulted ARCHITECTURE.md#ADR-007 · Which section carries the approval? (`refine.records`, so `/aof:design-system mocks` renders unchanged.)
