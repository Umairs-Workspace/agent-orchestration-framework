---
doc: retrospective
promotionFrom: 1
---
# 228 · Retrospective

## R1 · Test an ADR's absolute rules against measured cases before locking them

**Kind:** mistake · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** ADR-001 said that an unclassified ratchet finding refuses, an unresolved base
  refuses, and the gate sits only on the move to `in-review`. ADR-002 said every error-severity audit
  finding refuses. At review, each rule hit a case refine had not measured: the ratchet over recent
  stories, a project with no git, the lifecycle's `in-progress -> done` edge, the version 2 prompt,
  and a milestone with no fitness register. Five Blockers or Importants went to the operator, and
  02's own move showed the cost when the ratchet flagged directory-budget rows as `unclassified`.
- **Why:** Refine wrote each rule from the design's shape. It did not run the rule over the cases
  that already existed in this repository.
- **Lesson:** When an ADR states a rule as "always refuses" or "only on", refine runs it over the
  recent real cases (the last few stories, a non-git project, every lifecycle edge, both prompt
  versions) and amends the rule before the contract locks.
- **Refs:** ADR-001 (amended at build and verify); ADR-002 "Amended at build"; STATE "Refine lesson".

## R2 · A story's recorded run names the controls its change reaches

**Kind:** near-miss (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** Four stories moved to `in-review` on recorded runs that missed a control their
  change reached. Each red surfaced only in a later story's wider run: 01's fixture broke the
  `test/support` budget (FF-11904); 02's new legs broke suite registration (F-47-04-ARCH-2); 03's
  `parent` key broke FF-12601 leg 9; 04's deletions broke FF-11908 and FF-6301. 00's change also
  broke 124/01's cap cases, which its run never named.
- **Why:** Each run was chosen from the importer scan, which cannot see controls that read source
  text or build paths from fragments. The area mapping in TESTING.md names those controls, but no
  story ran the full `test/arch` set before moving.
- **Lesson:** Before a story moves to `in-review`, run the whole `test/arch` set alongside the
  chosen suites. It takes minutes, and it catches what the next story's run would otherwise find.
- **Refs:** STATE `## Feedback (for retro)` (228/01, 228/03-04 arch reds, 228/02 F-47-04-ARCH-2).

## R3 · A build that lands a control in another file amends the register in the same change

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** FF-22803's register row cited
  `test/arch/run/acd-parked-run-on-done-item-reclaimable.test.mjs`. The build put the five legs in
  `acd-run-reclaim-stale-only.test.mjs` instead and left the row, still marked `pending`, pointing at
  a file that never existed. The `pending` marker kept doctor at a warning. Verify found it and
  amended the row (VERIFICATION F-03).
- **Why:** The marker hides a missing file the same way it hides one that has not landed yet. Nobody
  rereads the register when the control lands.
- **Lesson:** When a story lands a declared control, it drops the marker and checks the cited path in
  the same change. If the control lives somewhere else, the row says where.
- **Refs:** VERIFICATION F-03; m57/F-57-03-3 (the same class, on FF-5705).

## R4 · Rehearse the outsider check's mechanics before verify depends on them

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** product-owner · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** The SPEC's second outsider check loops a small fresh item through build,
  review and verify. At verify, a standalone backlog story looped that way stopped after refine with
  "every story in review" and "loop done", without building. The same happens at 227's gate commit.
  Verify had to reshape the item as a one-story milestone. Four launches failed before that: no
  `claude` on the session's PATH, the folder trust prompt, the MCP server prompt, and the refine-only
  stop.
- **Why:** The check was written as a scenario and never tried until the milestone's last step.
- **Lesson:** When a SPEC's outsider check drives the loop, refine runs its first step once (a dry
  run, or a scratch clone's first phase), so a defect in the vehicle is found before verify.
- **Refs:** VERIFICATION F-04, F-05; 228/03 task 01 `@manual`.
