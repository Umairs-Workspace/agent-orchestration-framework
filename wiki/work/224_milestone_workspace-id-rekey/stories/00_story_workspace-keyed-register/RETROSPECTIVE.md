---
doc: retrospective
promotionFrom: 1
---
# 224/00 · Every place keyed by workspace id is registered, and the prune reaches all of them — retrospective

## R1 · The register broke four loop single-home controls, and its review never ran them

**Kind:** mistake · **Area:** process · **Stage:** build (review) · **Owner:** developer · **Raised by:** developer (224/02 build) · **Promoted to:** none

**What happened:** The register spelled the four loop-record directories (`loop-asks/` and its
siblings) as place names. That gave each directory literal a second home, which FF-13001, FF-13101,
FF-19105 and FF-13113 forbid, and it turned two cases in `test/loop/loop-diag.test.mjs` red. 224/00's
review ran `test/arch/store` but not `test/arch/loop`, so the red surfaced two stories later, in
224/02's build, which renamed the places (`ask-requests` and siblings, each with a `record` word).

**Why:** The register is a leaf in `@aof/mesh` that names places owned by other packages. The
controls that guard those places' literals live under the owner's `test/arch/<area>`, which no
importer scan reaches, because they read source text.

**Lesson:** A module that names another package's directories or record literals runs that package's
single-home controls before review closes. Find them with `grep -rl '<literal>' test/arch`. Do not
stop at the directory the new module lives in.

**Refs:** ../../STATE.md (Notes, 224/02 build; Feedback, process); ../../VERIFICATION.md (224/00 evidence).

## R2 · The `files:` set missed the source-directory budget

**Kind:** mistake · **Area:** process · **Stage:** refine · **Owner:** architect · **Raised by:** developer (build) · **Promoted to:** none

**What happened:** Four new files pushed four budgeted directories over their ceilings
(`packages/mesh/src`, `packages/mesh/test`, `test/arch/store`, `test/mesh/identity`).
`test/arch/testing/acd-source-directory-budget.test.mjs` was in neither `files:` nor `reads:`. The
build raised each row, with its reason, outside the declared set. The census also had to read
`ask-messages.mjs` and `cost-meter.mjs`, which `reads:` did not list.

**Why:** Refine listed the modules the behaviour lives in, and not the controls that count files
per directory.

**Lesson:** A story that adds a file to a budgeted directory names the budget file in its `files:`.
Every 224 story repeated this miss, so the lesson is the milestone's as well (224 STATE, Feedback).

**Refs:** ../../STATE.md (Feedback, 224/00).
