---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/02 · A milestone and its stories share one review of the current decisions — Retrospective

## R1 · Markdown structure patched one regular expression at a time

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** security reviewer · **Promoted to:** none

- **What happened** — F-35 was reopened in three successive security reviews. Each repair added a
  regular expression for comments or fences, and each review found another marker that hid visible
  decision prose from the revision.
- **Why** — Stripping comments before finding fences ignored that a comment marker inside a diagram
  is diagram text.
- **Lesson** — Read Markdown structure in document order with explicit fence and comment states
  instead of layering regular expressions.
- **Refs:** `@finding-F-35`; reviews `20261214T184941691Z-0004`, `20261214T192500327Z-0006`,
  `20261214T194407148Z-0008`; repair `1a1b7a37`, clean on `20261214T211329126Z-0010`.
