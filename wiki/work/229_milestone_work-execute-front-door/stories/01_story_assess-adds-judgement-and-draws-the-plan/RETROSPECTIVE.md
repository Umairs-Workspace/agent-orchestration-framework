---
doc: retrospective
promotionFrom: 1
---
# 229/01 · Retrospective

## R1 · Retiring a bundle command reaches the renderer and the bundle censuses

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** Replacing `aof:loop-diagram` with `/aof:assess`, `files:` missed
  `packages/core/src/render-plan.mjs` (`aof work update` left the retired render's empty folders behind), the
  command counts in `packages/core/test/bundle.suite.mjs`, the `wiki/prompt-audit.md` row pinned by
  `bundle-runtime-variants.suite.mjs`, and the plan store's range read. Each surfaced during the build.
- **Why:** The contract treated the rename as prose and asset work; what removes a render on update, and what
  counts the bundle's members, were outside its view.
- **Lesson:** When a bundle command is added or retired, declare the renderer's removal path and every bundle
  census beside the command's own asset.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/01 · process).
