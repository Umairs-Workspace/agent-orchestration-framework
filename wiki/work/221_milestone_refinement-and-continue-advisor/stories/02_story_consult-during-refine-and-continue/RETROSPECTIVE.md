---
doc: retrospective
promotionFrom: 1
---
# 221/02 · Retrospective

## R1 · Prove the declared delivery mechanism loads before naming its files

**Kind:** misunderstanding · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** The story's file list named authored Claude variants
  (`variants/claude/refine.md`, `continue.md`). At build, the loader refused them: every fragment
  that fills a slot of `refine` would need its own Claude body, 15 across three packages. The build
  replaced the mechanism with an always-on, runtime-scoped fragment (ADR-004). That changed
  `bundle-compose.mjs`, two arch controls, two goldens and the command sources, and the story had
  declared none of them.
- **Why:** Refine chose the mechanism from its shape and never loaded it. The loader's rule for
  variants of slotted members was not in the refine context.
- **Lesson:** When a story's mechanism is a new bundle form (a variant, a fragment, a slot), refine
  loads a stub of it before writing `files:`, and declares the loader change when the stub is
  refused.
- **Refs:** ARCHITECTURE ADR-004; 221 STATE `## Feedback (for retro)` (221/02 build).
