---
doc: examples
---
# 213/02 · The map closes a question by a decision — example map
<!--
Drafted at refine's discovery beat, 2026-11-29. Struck because the record answers them: that a
policy question may now be closed by a recorded decision (SPEC Scope, refine bullet: "this needs a
new recorded form, a decision with its evidence"); that existing maps stay valid (193 SPEC, store
compatibility). Relabelled technical: the label's spelling, whether `defaulted` changes, and what
the door refuses on.
-->

## R1 · A decision closes a question the operator owns
- E1 · Question "Q1 · policy · decided D2 · How many days of arrears before we chase?" with D2 complete and settling "7/2 Q1": Q1 is closed [proposed]
- E2 · Question "Q1 · domain · decided D2 · What notice must a landlord give?" with the same D2: closed [proposed]
- E3 · Question "Q1 · policy · defaulted ADR-004 · …": still open, as today [proposed]

## R2 · A decision counts only when it resolves to a complete entry for that very question
- E4 · "decided D9" where the register holds no D9: the doctor reports `example-decision-unanchored` at error, and continue refuses the build [proposed]
- E5 · "decided D2" where D2 settles "7/2 Q3", not Q1: `example-decision-unanchored` [proposed]
- E6 · "decided D2" where D2 has no Evidence line: `example-decision-unanchored` [proposed]

## R3 · A decided example is carried into the contract, and is not a person's claim
- E7 · Example E3 citing decision D2 with no Scenario titled E3 and no row headed E3: the doctor reports `example-untraced` [proposed]
- E8 · A map whose only non-proposed example cites decision D2: the claims a person must stand behind are none [proposed]

## R4 · Every map already written reads as it did
- E9 · The map of story 193/00 parses to the value it parsed to before [proposed]

## Questions
- Q1 · technical · defaulted ARCHITECTURE.md#ADR-003 · How is the label spelt? (`decided D<n>` as a state and `[decided D<n>]` as a provenance, mirroring `researched F<n>`.)
- Q2 · technical · defaulted ARCHITECTURE.md#ADR-003 · Does `defaulted` close anything new? (No. A default is still never a decision.)
- Q3 · technical · defaulted ARCHITECTURE.md#ADR-003 · Where is the register read? (Through the story probe, beside the research document, so the lane reads no disk.)
