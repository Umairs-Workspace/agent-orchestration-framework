---
doc: retrospective
promotionFrom: 1
---
# 225 · A version 2 project loses nothing a version 1 project has — retrospective

## R1 · Three blockers were visible only to a run across stories or across the tree

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** product owner (`aof:verify 225`) · **Promoted to:** none

**What happened:** Every story reached `in-review` with its own lane green. At verify, the stories'
suites run together were red on six of 01's cases, broken by 03's loader change (F-01). The pre-gate
sweep of every `test/arch` control was then red on the directory budget and FF-12405, because three
stories each added a test file under a budgeted layer (F-03), and on the plan restatement ban,
because two stories' PLAN.md restated declared paths (F-04). All three were fixed in the verify run.
The budget and plan-restatement classes had each recurred across at least four earlier milestones
(m161/F-04, m209/F-02, m124/F-06, m149/F-03; m203/F-04, m144/F-02, m172/F-172-07).

**Why:** A story lane selects the story's own scenarios and the controls its files name. The
budget and plan-restatement controls read the whole tree, so no story lane reaches them, and 01 and
03 were sequenced on a shared write without either re-running the other's suite.

**Lesson:** A story that adds a test file, a control or a PLAN.md runs
`acd-source-directory-budget` and `acd-plan-restates-no-declared-path` before review; both take
seconds. A story that changes what a shared loader reads re-runs its sequenced sibling's suites.
And verify runs the stories' suites together, then the `test/arch` sweep, before the gate, as this
run did.

**Refs:** `VERIFICATION.md` F-01, F-03, F-04, "the pre-gate sweep"; 225/03 R1.

## R2 · The declared sets were drawn from the edit, and five of six stories found them short

**Kind:** near-miss (recurring) · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** developer (`aof:continue 225/01`–`06`) · **Promoted to:** none

**What happened:** 01's `files:` missed the practice packages' fragment suites and FF-7106's two
files; 02's named an unregistered native test file; 03's missed the asset census; 04's missed core's
assembly binding and the import allow-list; 05's missed the CLI text face and its audit stamps. Each
build found its gap by a red and amended the set. None led to a wrong delivery.

**Why:** The sets were written from the files the change edits. What a change must agree with
(censuses that read the tree, allow-lists, the core assembly, registered runners) lies outside that
list, and `TESTING.md`'s area table, which names most of them, was not walked at Contract.

**Lesson:** At Contract, walk `TESTING.md`'s area table for each kind of change the story makes (a
new module or import, a bundle member, a test file, a CLI face), and add what it names to
`reads:`/`files:` before the build.

**Refs:** 225/01 R2, 225/02 R2, 225/03 R2, 225/04 R1, 225/05 R1; 225/00 R3; STATE.md
`## Feedback (for retro)`.
