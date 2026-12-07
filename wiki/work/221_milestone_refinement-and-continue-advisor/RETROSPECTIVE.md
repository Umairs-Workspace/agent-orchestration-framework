---
doc: retrospective
promotionFrom: 1
---
# 221 · Retrospective

## R1 · Measure a sandboxed child under the approval posture the runtime actually uses

**Kind:** mistake (recurring) · **Area:** process · **Stage:** refine · **Owner:** researcher · **Raised by:** product-owner · **Recurs:** 201/R4 · **Promoted to:** none

- **What happened:** Research measured the Claude one-shot from Codex twice: once in a restricted
  sandbox, where it failed on sign-in, and once on the authorized host, where it succeeded. It
  concluded that a parent "need not request a permission change". The Codex consult procedure was
  then written with nothing about the sandbox. In the live matrix, Codex parents got an answer in 3
  of 6 attempts. One parent did not ask to escalate, and its child failed inside the sandbox. Codex
  automatic review refused the other two escalations.
- **Why:** aof's own Codex sessions run workspace-write with automatic review, and that posture was
  never measured. Under it, whether the advisor is reached depends on the model choosing to
  escalate and on the reviewer allowing it, and neither was something refine could see.
- **Lesson:** When a procedure tells an agent to start a process that has to leave the tool sandbox,
  refine measures it under that runtime's real approval posture (for Codex, `codex exec
  --approve-for-me`), and the procedure says how to ask for the grant and what a refusal means.
- **Refs:** VERIFICATION F-01, `### Live consultation`; RESEARCH.md row 1; m201/F-04.

## R2 · Standalone story 220's ungated accept left a red for 221's door

**Kind:** mistake (recurring) · **Area:** process · **Stage:** verify · **Owner:** product-owner · **Raised by:** product-owner · **Recurs:** 130/R1 · **Promoted to:** none

- **What happened:** Story 220 added `commands/advise.mjs`, which the command core imports
  statically. FF-16004's `aof work find` count rose to 771, against a ceiling of 770. 220 was accepted
  with no whole-tree check, and no story lane selects FF-16004. 221's focused sign-off found it and
  bisected it to `f3b36dc7`.
- **Why:** A standalone story has no regression gate, and its own lane never reaches the CLI-entry
  controls that a new command trips.
- **Lesson:** A standalone story or chore that adds a command runs
  `test/arch/command/acd-cli-entry-executes.test.mjs` and the command bijection and route controls
  before it is accepted.
- **Refs:** VERIFICATION F-02; commit `f3b36dc7`.
