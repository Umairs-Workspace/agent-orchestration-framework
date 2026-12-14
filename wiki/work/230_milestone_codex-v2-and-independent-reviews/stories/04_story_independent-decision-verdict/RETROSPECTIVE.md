---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/04 · A fresh reviewer challenges decisions on Claude or Codex — Retrospective

## R1 · Approved history was checked by name

**Kind:** misunderstanding · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** security reviewer · **Promoted to:** none

- **What happened** — The first F-44 repair admitted any `DECISIONS.md` or `ARCHITECTURE.md` in the
  work stream as history. Review `20261214T211328801Z-0017` sent the owner's own register, with text
  outside its selected decisions, through that check.
- **Why** — "Approved history" was read as a kind of file rather than as the record of earlier work.
- **Lesson** — Check a reference's provenance, an earlier item in the stream, rather than its name.
- **Refs:** `@finding-F-44`; reviews `20261214T193220091Z-0015`, `20261214T211328801Z-0017`; repair
  `4a76cc1d`, clean on `20261214T222128886Z-0019`.
