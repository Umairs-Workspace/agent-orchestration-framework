---
doc: retrospective
promotionFrom: 1
---
# 224/01 · The projection store and the journal move a duplicate id's rows onto the canonical id — retrospective

## R1 · The journal scenarios were assigned a suite that cannot import the journal

**Kind:** mistake · **Area:** process · **Stage:** refine · **Owner:** architect · **Raised by:** developer (build) · **Promoted to:** none

**What happened:** `files:` put every scenario in `packages/mesh/test`. `@aof/mesh` does not depend
on `@aof/effects`, so the journal scenarios could not live there. They went to
`test/store/rekey-journal.test.mjs`, outside the declared set. For the same reason, the participants
take injected openers rather than importing the journal.

**Why:** Refine placed the suite by the module under test, not by what the suite has to import.

**Lesson:** When a story's scenarios exercise a store that another package owns, refine checks the
package dependency graph before naming the suite's home. A suite under `packages/<p>/test` can
import only what `<p>` depends on. A cross-package scenario belongs under the root `test/` tree.

**Refs:** ../../STATE.md (Feedback, 224/01; Notes, 224/01 build).

## R2 · The `files:` set missed the source-directory budget again

**Kind:** mistake · **Area:** process · **Stage:** refine · **Owner:** architect · **Raised by:** developer (build) · **Promoted to:** none

**What happened:** The same miss as m224/00/R2. Three budgeted directories crossed their ceilings,
and the budget file was not in `files:`.

**Lesson:** As m224/00/R2.

**Refs:** ../../STATE.md (Feedback, 224/01).
