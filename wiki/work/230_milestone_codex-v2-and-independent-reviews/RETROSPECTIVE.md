---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230 · Codex v2 launch checks and independent review of builds and decisions — Retrospective

The story retrospectives hold each story's own lessons. The lessons below concern running the
milestone's verification. The plan's security review that was owed but never run is 230/06 R2.

## R1 · A review checkout's linked modules produced a false blocker

**Kind:** blocker · **Area:** process · **Stage:** verify · **Owner:** verifier · **Raised by:** security reviewer · **Promoted to:** none

- **What happened** — Security reviews and the pre-gate sweep ran in detached checkouts whose
  `node_modules` were symbolic links into the main checkout. Review `20261214T224634747Z-0013` of 230/00
  returned a blocker because `179/01` failed on that layout. Several pre-gate units went red or ran out
  of time and passed on a clean checkout.
- **Why** — The supply-chain and toolkit-root cases resolve real paths, so linked modules resolve
  outside the checkout. The board suite also needs the untracked UI build.
- **Lesson** — Create review and gate checkouts with cloned `node_modules` and the UI build.
- **Refs:** review `20261214T224634747Z-0013`, clean on `20261214T225031857Z-0014`;
  [regression gate notes](VERIFICATION.md#third-repair-round-on-2026-12-14).

## R2 · A stopped repair session left work in two checkouts

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** verifier · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The session repairing the milestone stopped at 19:54Z on a content flag. It
  left build run `20261214T195250594Z-0006` open in the main checkout and the F-33 repair uncommitted
  in a separate checkout. Recovery needed both found, checked and integrated by hand.
- **Why** — Repairs were committed in batches, and the separate checkout held a finished change that
  nothing pointed to.
- **Lesson** — Commit each repair in the main checkout once its checks pass, and close an open build
  run before moving to other work.
- **Refs:** run `20261214T195250594Z-0006` (cancelled); `@finding-F-33`.

## R3 · One repair made two other stories' reviews stale

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** verifier · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The F-47 allowlist line in `test/bundle/yarn-installation.test.mjs` made the
  clean security reviews of 230/02 and 230/03 stale, because both stories declare that file. Each
  needed another capture and review.
- **Why** — The repair was attributed to 230/00 without checking which other stories declare the file.
- **Lesson** — Before committing a repair, check which stories declare the files it touches, then seal
  and review their captures on the final tree together.
- **Refs:** `@finding-F-47`; captures `20261214T224905882Z-0011` (02) and `20261214T224911881Z-0009` (03).
