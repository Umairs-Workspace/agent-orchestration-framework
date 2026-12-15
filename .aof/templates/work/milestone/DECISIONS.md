<!-- aof-generated: bundle -->

---
doc: decisions
---
# Decisions

<!--
In DECISIONS.md use `- **Stage:** refine` for design choices, `- **Stage:** build` for
implementation choices and `- **Stage:** verify` for verification choices. A change to a
design choice needs a superseding refine decision even if discovered later.
Keep this register beside the milestone's RESEARCH.md, or in a standalone story's folder.
Replace the worked entry below when starting a register. Give each decision a unique D number.
Settles names the story and question or example token, or the named question when there is no map.
Decision records the option taken. Evidence lists one or more pointers separated by ";".
Use a record path with its anchor, a finding (RESEARCH.md F3), the operator profile
(operator profile: lending expert), or the chat (session $CLAUDE_CODE_SESSION_ID <instant>).
Why explains how that evidence supports the choice. Taken names a real session: run $AOF_RUN_ID in
a driven session, or session $CLAUDE_CODE_SESSION_ID <instant> in an interactive Claude Code session.
Create this register on the first material choice. For an assumption, include
- **Assumption:** the inference still in force
- **Check:** how to test it
Add a Resolution field with evidence pointers only once checked. A correction goes in
a new entry whose Decision says "Supersedes D1" with the actual earlier id.
For an unresolved material question, record the question in STATE.md, pause the
affected work and omit it here. An assumption never supplies a human approval.
-->

## D1 · Does a swap at the desk count as one visit?

- **Stage:** refine
- **Settles:** 7/2 Q2
- **Decision:** Count the swap as one visit.
- **Evidence:** SPEC.md#scope
- **Why:** The scope defines a visit as one trip to the desk.
- **Taken:** run 20261129T100000000Z-0000
