---
doc: retrospective
promotionFrom: 1
---
# 213/07 · Retrospective

## R1 · Check the worker’s instruction at the CLI boundary

**Kind:** mistake · **Area:** contract · **Stage:** verify · **Owner:** verifier · **Raised by:** verifier · **Promoted to:** none

- The previous fixture returned a completed drive even when the worker instruction explicitly asked for human sign-off. A real Claude session then opened a durable question.
- The regression provider now reads the instruction from its actual launch arguments. The live acceptance run also checks where the loop stops, which item needs sign-off and whether an ask remains on the run.
- See milestone finding F-01 and verify run `20261130T100101124Z-0000`.
