---
doc: retrospective
promotionFrom: 1
---
# 201 · Recall hands an agent what applies — Retrospective

## R1 · Declare a story's write set from the controls that enumerate what it adds

**Kind:** mistake (recurring) · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** All four stories under-declared their `files:`. Each shortfall was a row in a
  control that enumerates the tree, which the build found and had to add: the kernel-import
  allow-list in `test/bundle/yarn-installation.test.mjs` (00, 01), the `test/memory` directory
  budget (03), the Codex and `.codex` renders of a bundle member (02, by FF-7106), and a control that
  read the new refusal code as an import (01).
- **Why:** The write sets were drawn from the code each story edits and from `aof graph impact`,
  which sees imports. The rows that list modules, directories and renders are data in test files
  and reach the story only through the controls that read them.
- **Lesson:** At refine, for each new module, directory, suite or bundle member a story adds, name
  the inventory control that lists that kind of thing and declare its file. 127/01 R3 is the render
  half of the same lesson.
- **Refs:** STATE `## Feedback (for retro)` (201/00, 201/01, 201/02, 201/03 `files:`); FF-7106.

## R2 · A When is checked against the code it drives, not against the rule it illustrates

**Kind:** mistake · **Area:** contract · **Stage:** refine · **Owner:** qa · **Raised by:** developer · **Promoted to:** none

- **What happened:** Two contracts asked a bare query miss (`'no record says this'`) to produce an
  empty shortlist and no model process: 201/00 task 00 E6 and 201/01 task 00. The local ranker ranks
  every survivor on a bare miss (178/01 E3), so 20 records are shortlisted and the picker is asked.
  Both tests run the rule's real case instead, no record in scope, and the features were not edited.
- **Why:** The rule says "no record in scope". The example was written from that rule and from the
  ranker as it was before 178, without asking the current ranker what a miss returns.
- **Lesson:** When an example's When drives an existing component, run that When against the
  component at refine (or cite the case that pins its behaviour), and amend the feature at build
  when it is found wrong rather than leaving the test and the contract apart.
- **Refs:** STATE `## Feedback (for retro)`; 201/00 task 00 E6; 201/01 task 00.

## R3 · Check an ADR's chosen mechanism against the delivered source controls

**Kind:** misunderstanding · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** ADR-004 §2 chose the launch it measured, with a `--system-prompt` of the pick's
  own. 70/FF-7004 forbids that literal anywhere in source, and 70/FF-7005 forbids
  `--append-system-prompt` outside the loop's launch seam. The build put the instruction on stdin,
  at about 4.6 times the measured tokens, and the ADR kept describing the forbidden launch until
  this accept amended it.
- **Why:** The measurement was made in a scratch call, outside the source the controls sweep, and
  the ADR was not read against the controls that would sweep its code.
- **Lesson:** When an ADR names a flag, an import or a call shape, grep the delivered controls for
  it before accepting the ADR. When the build has to depart, amend the ADR in the same story rather
  than leaving the choice to the operator in STATE.
- **Refs:** ARCHITECTURE ADR-004 §2 and its 2026-12-01 amendment; STATE `### 201/01 build`.

## R4 · Verify a child process an agent's tool call starts inside every runtime's sandbox

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** qa · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** The pick starts `claude` from inside the recall an agent runs. Verify proved it
  in a terminal and in the daemons' environment. Codex runs every agent command in a seatbelt
  sandbox that denies the keychain and the network, so every Codex pick failed for the twelve days
  between verify and accept. The fallback held, and the reason was lost (F-05), so nobody looked
  until the accept read the live ledgers and transcripts.
- **Why:** ADR-004 §7 asked whether a Codex session should ask `claude` at all. It did not ask
  whether it could, and the `@manual` task named only a terminal and the daemons.
- **Lesson:** A feature that spawns a process from an agent's tool call is verified under each
  runtime's tool sandbox as well (`codex sandbox -P :workspace -- <command>`, plus Claude Code's
  when it is on). When a milestone's claim is a measured direction and it waits at the accept door,
  read its live use before accepting.
- **Refs:** VERIFICATION F-04, F-05, `### Live data since the ship (2026-11-30)`; ADR-004 §7.

## R5 · A new arch control reads imports through the shared extractor

**Kind:** mistake (recurring) · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Recurs:** 165/01/R1 · **Promoted to:** none

- **What happened:** FF-20101's and FF-20102's controls each spelled their own import-specifier
  regex instead of `importSpecifiers` from `test/support/module-family.mjs`. FF-11901 went red at the
  whole-tree gate, and no story lane had selected it.
- **Why:** The two controls were written beside older ones that predate the shared extractor, and
  FF-11901 lives under `test/arch/` where a by-file lane does not reach it.
- **Lesson:** A story that adds an arch control runs FF-11901 (and the other meta-controls over
  `test/arch/`) in its own lane. m138/F-13 and 165/01/R1 are the same cause.
- **Refs:** VERIFICATION F-02.
