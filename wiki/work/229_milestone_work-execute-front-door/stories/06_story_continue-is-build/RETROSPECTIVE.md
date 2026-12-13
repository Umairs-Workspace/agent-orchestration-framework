---
doc: retrospective
promotionFrom: 1
---
# 229/06 · Retrospective

## R1 · A rename's files come from a search, not from the concept's owners

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** `continue` → `build` declared a broad `files:` and still missed UI files under
  `apps/ui/src/board`, `fleet` and `config`, the board server, the mesh worker, the Codex app server, the release
  script, the runtime audit and four wiki support pages, each found by a red during the build.
- **Why:** The declaration listed the packages that own the step, not every file that spells the word.
- **Lesson:** Draw a rename's `files:` from a search of the old word across the whole repository (apps, scripts and
  wiki included), then remove the hits that are history.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/06 · process); 229/ADR-007.
