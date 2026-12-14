---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/00 · A direct code review clears the recorded build — Retrospective

## R1 · A kernel import landed without its allowlist entry

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none · **Recurs:** 175/03/R1

- **What happened** — The F-32 repair imported `@aof/contracts/legacy-run-values` into
  `work/src/commands/run-start.mjs`. The extracted-kernel check in `test/bundle/yarn-installation.test.mjs`
  went red only in the pre-gate sweep.
- **Why** — The story's chosen suites did not include the installation boundary, which lists each
  kernel module's allowed imports.
- **Lesson** — Before a change that adds an import to a kernel package moves to review, run
  `test/bundle/yarn-installation.test.mjs`.
- **Refs:** `@finding-F-47` (230 VERIFICATION.md); `c0477894`, repair `77bcac31`.

## R2 · A terminal-control filter was applied to one line

**Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** security reviewer · **Promoted to:** none

- **What happened** — The F-33 repair escaped controls in the large-diff argument line only. Review
  `20261214T211328693Z-0010` found raw C1 controls and line separators in the Paths list.
- **Why** — The escape was added where the defect was reported, not in `typeable`, which every typed
  line already passes through.
- **Lesson** — Apply an output filter at the one function every typed line passes through, not line by line.
- **Refs:** `@finding-F-33`; reviews `20261214T192234709Z-0008`, `20261214T211328693Z-0010`; repair `77bcac31`.
