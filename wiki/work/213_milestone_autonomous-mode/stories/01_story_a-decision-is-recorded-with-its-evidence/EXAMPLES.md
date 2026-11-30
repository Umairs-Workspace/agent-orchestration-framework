---
doc: examples
---
# 213/01 · A decision is recorded with its evidence — example map
<!--
Drafted at refine's discovery beat, 2026-11-29. Struck because the record answers them: that every
decision is written down beside the question it settles, with its evidence (SPEC Objective); that a
decision is not a person's answer (SPEC: "a new recorded form"). Relabelled technical: where the
register lives, where its reader lives, and how a duplicated id resolves.
-->

## R1 · A decision taken for the operator is written down with what it rests on
- E1 · Entry D1 settles "7/2 Q2", decides "yes, a swap at the desk is one visit", cites evidence "SPEC.md#scope; session 4f2a 2026-11-29T10:00Z", gives a why and is taken in "run 20261129T100000000Z-0000": complete [proposed]
- E2 · The same entry with no Evidence line: incomplete, missing "evidence" [proposed]
- E3 · The same entry with no Taken line: incomplete, missing "taken" [proposed]
- E8 · Entry D4 whose Evidence is "none — nothing in the record bore on it": incomplete, missing "evidence"; the question it would settle blocks its story instead [stated Q1]

## R2 · One id names one decision
- E4 · Two headings "## D2 ·" in one register: D2 resolves to neither, and the doctor reports `decision-duplicate` naming D2 [proposed]

## R3 · The doctor judges the register, and no register is the normal state
- E5 · Milestone 213 with no DECISIONS.md: the doctor reports no `decision-*` finding [proposed]
- E6 · A register whose D3 has no Decision line: the doctor reports `decision-incomplete` at error, naming D3 and "decision" [proposed]

## R4 · A decision is never a person's answer
- E7 · A story whose question Q2 is settled only by entry D1: Q2 is not `answered`, and no example becomes `confirmed` or `stated` [proposed]

## Questions
- Q1 · business · answered · When nothing in the record, the chat or research bears on a policy question, does an autonomous run still decide it, or is that story blocked? (Deciding keeps the run going, with the entry saying "nothing bore on this" and resting on its reasoning alone. Blocking keeps the rule that a decision always has grounds: that story waits at its Contract gate, its siblings go on, and the question reaches you at the end.)
- Q2 · technical · defaulted ARCHITECTURE.md#ADR-002 · Where does the register live? (In the milestone's folder beside RESEARCH.md, or a standalone story's own.)
- Q3 · technical · defaulted ARCHITECTURE.md#ADR-002 · Where does its reader live? (In contracts, pure, so core's doctor and the practice's map lane both import it.)
- Q4 · technical · defaulted ARCHITECTURE.md#ADR-002 · How does a duplicated id resolve? (To neither, as a duplicated finding does.)
