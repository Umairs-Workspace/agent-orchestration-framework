---
doc: architecture
---
# 228 · The controls aof already built run inside the loop — Architecture Decisions

Recalls informing these decisions: architect recall `ca302409-f400-45d6-b978-202e8401e2a0`
(area architecture) and product-owner recall `d279caca-2d71-4348-a6cf-3a8748babdc1` (the item's
title). This milestone follows 85's near-miss: "a ratchet honoured on trust is a ratchet whose
control nobody checked". That is why every control below is wired in code and none in a prompt
alone (ADR-001, ADR-002).

## ADR-001: Capture the ratchet's base when the build starts, and run the ratchet on the move to review

**Status:** Accepted
**Date:** 2026-12-09

**Context.** Two facts make the ratchet useless today. Nothing calls it (RESEARCH R2). Even if
something did, it would refuse every build: the base it looks for, the first commit whose record
reads `in-progress`, exists for none of the seven recent stories measured (R1). The loop does not
commit between phases, and build branches merge, so first-parent history goes straight from
`not-started` to `in-review`. 57/ADR-004 already says "a base commit defined here or the ratchet
refuses". The missing piece is a base that exists when the ratchet runs. The one event that both
looped and interactive builds raise before any code is written is `run.started` (R3).

**Decision.**

1. **The contract base is a snapshot.** When `run.started` is raised for a story that has at least
   one task `.feature` and no snapshot yet, a reactor writes a commit object. The object holds the
   working tree as it stands, tracked and untracked, ignored files excluded, with `HEAD` as its
   parent. It is pinned at `refs/aof/ratchet/<item-ref-slug>`. The snapshot is taken once per story,
   on its first run after its tasks exist. Later runs, rework cycles and resumes keep the first base.
2. **Base precedence** in `work:ratchet`: an explicit `--base` comes first, then the story's pinned
   snapshot, then the existing history walk. If none resolves, the answer is
   `ratchet-base-unresolved`, as today.
3. **The move `in-progress → in-review` of a story runs the ratchet in the status verb**, against
   the working tree. A fired leg that no pre-existing authority discharges refuses the move. The
   refusal carries the ratchet's own code (`ratchet-contract-shrank`, `ratchet-closed-set-opened`,
   `ratchet-marker-added`, `ratchet-unclassified`) and the paths involved. An unresolved base also
   refuses. Its message names `--base <commit>` on the status verb, which works like
   `work:ratchet --base` and is recorded as `supplied`. No other skip flag exists, because the
   lawful way to shrink a contract is the authority 57/ADR-004 already discharges: an ADR or
   decision that cites the removed scenario.
4. **In the loop, the refusal is a build that did not reach review.** The existing build round
   treats it like any red. It restores the scenario or records the authority, within
   `work.loop.buildNoProgressRounds`. Past that bound, the loop halts the way it halts any build
   that cannot go green. This adds no new halt kind and no new knob. This settles the SPEC's
   "a finding through the existing fix cycle, or a halt": it is the fix cycle first and the
   existing halt at its bound.

**Amended at Contract, 2026-12-10 (228/00 Q1, the operator's answer).** A `--base` that would
replace a story's pinned snapshot also needs `--base-reason "<why>"`, written into the story's
record the way `--gate-override` is, so review and acceptance see it. Without a reason, that move
refuses. A `--base` supplied where no base resolves needs no reason.

**Amended at build, 2026-12-10 (228/00 review, the operator's answers).** Review found four cases
the decision above did not consider. The operator settled each in session 30b176e5-d9ae-41bf-aa96-ca3091424abd.
1. *Unclassified findings are reported, not refused.* §3's list of refusal codes no longer includes
   `ratchet-unclassified`. An edit the engine cannot classify (an expected value changed, or a table row
   that looks like an assertion) has no discharge route, because an authority discharges only a fired
   leg. Refusing it would force `--base` onto ordinary edits. The move carries such findings in its
   result as data, and review reads them there. A *fired* leg still refuses.
2. *No git, no ratchet.* A project that is not a git work tree, or a repository whose branch has no
   commit yet, is admitted as `skipped` with the reason. No base can exist there, and no
   `--base <commit>` could be named. Any other git failure (a refused `safe.directory`, git missing, a
   timeout) refuses the move as `ratchet-git-unavailable`. A broken git never reads as "no git".
3. *The ratchet also runs on a story's `in-progress -> done`.* That edge is legal and skips
   `in-review`. Left ungated, it would let a refused story be accepted directly. It runs the same
   door, with the same codes, `--base` and `--base-reason`.
4. *Both prompt versions carry the guidance.* The sentence telling a build what a `ratchet-...`
   refusal means is in the version 1 and version 2 `continue` prompts and the Codex variant. The stale
   line calling a refused move to `in-review` "genuinely surprising" is corrected wherever it stands.
5. *A renumber moves the snapshot (amended at verify, 2026-12-11).* A snapshot is keyed by the
   story's ref, so a reindex would strand it under the old ref. The `stream.reindexed` reactor alone
   re-keys a snapshot: it moves an existing one to the story's new ref and never creates one. The
   `run.started` reactor stays the only writer of a new snapshot (FF-22801).

6. *The owner can re-scope a story once its build has started (amended 2026-12-31, story 257).* A story
   whose owner moved tasks out of it read the same as a build that deleted them, and the only way through was
   `--base` on every move. `aof work rescope <ref> --to <where> --reason "<why>"` records the owner's approval
   and narrows the pinned base. The new base is the old one less the approved task files, never the working
   tree, so any other weakening is still refused. The approval is the story's ref typed at a terminal, with no
   flag for it, and an agent's or a loop's session is refused. `work:rescope` is the only caller that narrows a
   snapshot (FF-22801).
7. *`--base` over a pinned snapshot is the owner's too (amended 2026-12-31, story 257).* With a reason alone,
   an agent refused by amendment 6 could name a commit that already held the shrink and pass. The move now takes
   the same approval: an agent's or a loop's session is refused (`ratchet-base-owner`), and the owner reads both
   contracts and what the pinned one refuses, then types the story's ref. One module holds the approval,
   `packages/work/src/owner-approval.mjs`. A `--base` where nothing is pinned needs neither, as before.
   In both, what the owner approved is measured again after they answer, and anything that changed is refused.
8. *A base that does not hold the story is refused (amended 2026-12-31, story 257).* A renumber moves the pin's
   name but not the tree inside it, so a renumbered story measured against nothing and any shrink passed. The
   story's folder is now found in the base without its numbers. A pin that does not hold the folder, or that git
   cannot read, refuses the move.

The Invariant reads accordingly. The move of a story to `in-review` or `done` cannot succeed without
a ratchet result whose legs are clean, discharged or unclassified, unless the project has no git
history to measure against (FF-22801).

**Alternatives considered.**
- *Run the ratchet in the loop shell after a `continue` phase.* Rejected: an interactive
  `aof:continue` never passes through the shell, so half of all builds would go unwatched.
- *Report the shrink as an advisory finding.* Rejected: a finding nobody has to act on is the
  decoration the SPEC asks us to remove.
- *Keep the history-walk base and make refine commit.* Rejected: a refine that must commit changes
  every phase's git behaviour to buy one control. It also still misses an interactive build that
  starts from an uncommitted contract.
- *Store the base texts in the run record.* Rejected: the run record is a frozen shape that already
  travels in git. A commit object costs nothing in the record, and the existing `gitFile` reads
  already work against it.

**Consequences.** Every story gets one extra git object and one ref, made once. A story that
began before this milestone has no snapshot, so it has to use `--base` or its history. `git gc`
cannot collect a pinned snapshot. The ref must be dropped once the story is `done`, and the story
that builds this owns that cleanup. Snapshots stay local. Refs under `refs/aof/` are not pushed by
default, so a build resumed on another node takes its own snapshot there.

**Invariant.** The move of a story to `in-review` cannot succeed without a ratchet result whose
legs are clean or discharged (FF-22801). The snapshot is written only by the `run.started` reactor
(FF-22801).

## ADR-002: Put the acceptance gates in the status verb: unsigned `@uat` work and a red scoped audit refuse `done`

**Status:** Accepted
**Date:** 2026-12-09

**Context.** The only thing that requires `@uat` acceptance is `verify.md` step 2. No code reads
`## User sign-off` (R5). The audit runs only by hand. Scoped to a milestone, it re-runs that
milestone's fitness-register controls in about 3 s. Unscoped, it runs the repository-wide census for
more than 10 minutes (R6). Its record declares `cadence: event:per-milestone`. The status verb
already holds the acceptance gates that are code: the owed code review, the regression-gate
record and the document budget (`item-status.mjs`).

**Decision.**

1. **`@uat` work.** A story's move to `done` refuses with `uat-unsigned` while any of its task
   features holds a `@uat` scenario whose task has no `PASS` sign-off. The refusal names each
   unsigned task.
   - *Where it looks.* The sign-off is read from the `## User sign-off` block of the milestone's
     `VERIFICATION.md` for a milestone-bound story, or of the story's own `VERIFICATION.md` for a
     standalone one.
   - *The grammar*, pinned in the VERIFICATION template and kept in one reader module, is the form
     already in use (R5): a bullet whose bold head starts `<story ref> task <NN>` and ends
     `: PASS`, followed by who signed and when.
   - *Other verdicts.* A `FAIL` entry, or any verdict other than `PASS`, is not a sign-off.
   - *No skip flag.* The sign-off is the human's, and the code only checks that it was recorded.
2. **The audit.** A milestone's move to `done` runs `work:audit <ref>` in process. The same core
   invocation the CLI uses, scoped to the milestone, carries no census lane (R6).
   - An error-severity finding refuses the move with `audit-red`, naming each finding.
   - Warnings do not refuse. They are printed in the acceptance output.
   - `verify.md` drops its manual instruction and says the move runs the audit.
   - The scoped audit is a gate rather than a report because it costs seconds, and a red
     instrument at acceptance means the milestone's own controls stopped measuring something.

**Alternatives considered.**
- *Keep `@uat` in the prompt.* Rejected: that is the defect the SPEC names.
- *Record the audit as a row the way the regression gate does, checked at `done`.* Rejected: a
  second record type for a 3-second check that can simply run.
- *Run the unscoped audit at acceptance.* Rejected: more than 10 minutes, and the census belongs to
  the repository, not to any one milestone.

**Consequences.** Accepting a milestone now takes a few extra seconds. A story whose `@uat`
scenario is genuinely impossible to perform still needs a decision. The contract is amended through
the existing route, which removes the `@uat` tag and so the gate; there is no bypass.

**Amended at build, 2026-12-10 (228/01 review, the operator's answer).** Review found that §2 and E10
contradict each other. When a milestone declares no fitness register, the scoped audit raises the
`evidence-no-register` warning. For the same reason it also raises the evidence sweep's floor finding,
`audit-ran-on-nothing`, as an error. E10 says that milestone is accepted. The operator settled it in
session 30b176e5-d9ae-41bf-aa96-ca3091424abd:
- *Every error-severity finding refuses*, wherever it is anchored. That includes the audit's registry
  error `audit-escalation-undeclared`, which only a project missing the auditor record that
  `aof work init` installs can raise. An audit with no one to escalate to is a blind instrument, and
  it refuses.
- *One exception:* the `audit-ran-on-nothing` whose root is the milestone's own ref, beside that
  milestone's `evidence-no-register`, is the warning's fact told twice. It is reported as `explained`
  and refuses nothing. The same floor finding without that warning still refuses.
- *Rejected at review:* refusing only errors anchored inside the milestone's folder. It had no basis in
  §2, and it mislabelled the floor finding as the repository's.

**Invariant.** The move to `done` reaches the sign-off reader for a story and the scoped audit for a
milestone. The sign-off grammar has one home (FF-22802).

## ADR-003: Treat a parked run on an accepted item as an orphan that reclaim must reach

**Status:** Accepted
**Date:** 2026-12-09

**Context.** The 222 run stays open because of three rules (R4). Reclaim skips any parked run.
Reclaim only scans an item when something mints a run on it, and nothing mints on a `done` item. A
foreign node with no presence record here is "hands off". Each rule is right on its own: 131/ADR-003
§3 is right that a run waiting on a human is not an orphan, and the presence rule is right for a
peer that may be alive. But both assume the item is still in play. Once the item is `done`, no human
answer can still apply and no peer can still be working it.

**Decision.**

1. **The parked exemption ends at `done`.** `staleRunningRuns` exempts a run whose last ask is open
   only while its item is not `done`. On a `done` item, a parked run is judged on staleness like any
   other run.
2. **The sweep reaches `done` items.** `work:run-start`'s sweep also visits every item on this node
   that is `done` and holds a `running` run, whatever node minted it. On a `done` item, a foreign
   owner with no presence record is not hands-off, though a fresh presence record still is. The
   staleness threshold still applies, so a verify session that has just moved its item to `done`
   and is about to complete its own run is never reclaimed.
3. **The edge is unchanged.** A reclaimed run settles through the one reclaim edge, as `failed` with
   `runtime_offline` and `reclaimedAt`. Its `run.completed` meets a rollback reactor bounded to
   `in-progress → not-started` (`acd-status-rollback-bounded`), so the `done` item's status never
   moves.
4. **222's run is reclaimed by the next `run-start` in this repository** once this lands. The story
   records it in its own verification.

**Alternatives considered.**
- *Have the move to `done` settle the item's other runs.* Rejected as the primary fix. The run that
  made the move may be one of them, and the SPEC places the cause in reclaim. A done item that holds
  an open run is still a fact worth a doctor finding (see Consequences).
- *A reclaim daemon or timer.* Rejected: 26/ADR-006 chose "reclaim happens when any node seeks work,
  no daemon", and this decision keeps that rule.

**Consequences.** `aof work doctor` reports a `done` item holding a `running` run as a warning that
names the run. That covers the time until the next mint, and a node that never mints again. The
parked ask's question no longer shows as open once its run is reclaimed.

**Invariant.** The ask exemption in the stale-run scan is conditional on the item not being `done`
(FF-22803).

## ADR-004: Have each phase declare its own loop, and credit the shell as their parent

**Status:** Accepted
**Date:** 2026-12-09

**Context.** Every run the shell mints carries `id: loop:autonomous-cascade` (R8). The projection
credits each `loopRunId` group to its first declaration's id. So `build-to-green` and
`review-fix-rereview` always show "declared, never ran". 102/01 named the follow-up and left it
out.

**Decision.**

1. **One table** in the work-loop package, exported from one home, replaces the `SHELL_LOOP_ID`
   constant. It maps each phase to the loop it runs:

   | phase | loop |
   |---|---|
   | `continue` | `loop:build-to-green` |
   | `review` | `loop:review-fix-rereview` |
   | `verify` | `loop:verify-triage-accept` |
   | `refine`, `repair` | `loop:autonomous-cascade` |

   `verify` is in the table because it is the same defect in the same table. Its loop is declared,
   and an ordinary loop run reaches it. Adding it creates no new control.
2. **The declaration appends one key, `parent`.** It holds the shell's own loop,
   `loop:autonomous-cascade`, and is `null` when `id` is already the shell's loop. The key is
   appended, never reordered, as 102/00 appended `id`.
3. **The projection groups engagements by (`loopRunId`, `id`)** and credits the parent once per
   `loopRunId`. Runs minted before this change carry no `parent` and keep their recorded `id`. They
   stay history, credited as they were.
4. Every id in the table must resolve to a registry record of `kind: loop`. The drift check reads
   the table's binding, never a second spelling.

**Alternatives considered.**
- *Mint a separate `loopRunId` per inner loop.* Rejected: one loop run is one engagement of the
  shell, and 102/01's grouping rule depends on that.
- *Map a phase to its loop in the registry, with a `phase:` field on the record.* Rejected: it
  changes the registry schema to carry a fact that belongs to the shell.

**Consequences.** `aof work controls record` (ADR-006) on a freshly looped item names
`build-to-green` and `review-fix-rereview` among the loops it ran. Review is credited only when the
independent review phase runs, because the review lane inside a `continue` session has no
declaration of its own. `aof work observe` reads `brief.loop.phase` and is not affected.

**Invariant.** The phase-to-loop table has one home, and every id in it resolves to a `kind: loop`
record (FF-22804).

## ADR-005: Keep tune and the acceptor only if a wired proposal can commit; the test is fixed here

**Status:** Accepted
**Date:** 2026-12-09

**Context.** Of tune's 60 proposals (R7), 57 are `story-sizing` with no target and a permanent
`no-target-to-change`. One is a knob proposal, on `work.loop.reviewRounds`, blocked by
`decision-site-consumer` because that knob is unset here and so has no resolved value reaching a
decision. All 60 carry `accepted-items-absent`. The SPEC says to decide after wiring, not before.
That works only if the wiring and the test are fixed now, before anyone builds.

**Decision.**

1. **Two pieces of wiring, and only these two:**
   - (a) Remove the `story-sizing` class from tune's formation. A class that by construction
     names no target can never commit.
   - (b) Hand each `parameter-tuning` knob to the acceptor with its resolved in-effect value,
     through the `loop-bounds` resolvers, so that an unset knob reaches a decision at its default.
   The build establishes what `accepted-items-absent` measures. If clearing it is more than reading
   the accepted items this repository already has, that counts against keeping tune.
2. **The test.** After (a) and (b), run `aof work tune` and `aof work acceptor` on this repository.
   - **Keep:** at least one proposal is commit-eligible, meaning admissible, above the evidence
     floor and with no permanent obstacle. Then `aof work acceptor --commit <key>` commits it in a
     scratch workspace, and verify reports tune's commit-eligible count at a milestone's close.
   - **Delete:** no proposal is commit-eligible. Then `work:tune` and `work:acceptor` are deleted,
     with their modules, their tests, their mentions in the bundle's prompts, and the registry edges
     that cite them.
   - The numbers either way go in the story's `VERIFICATION.md`.
3. **The outsider check stays the SPEC's:** `aof work tune` either commits a proposal or no longer
   exists.

**Amended at Contract, 2026-12-10 (228/04 Q1, the operator's answer).** The wiring in §1 is not
built. Measured while writing the contract, the one knob proposal (`work.loop.reviewRounds`) is
already admitted. It is refused at construction by `no-step-proposed`, with `patch-part-missing` and
an unmeasurable metric beside it, and neither (a) nor (b) touches those. The build measures tune
and the acceptor as they stand, records the numbers in the story's `VERIFICATION.md`, and applies
the §2 test to that measurement. The keep and delete outcomes and the outsider check are unchanged.

**Alternatives considered.**
- *Delete now on the 57-of-60 evidence.* Rejected by the SPEC's explicit instruction.
- *Wire every obstacle.* Rejected: that turns a keep-or-delete test into an open-ended rebuild of a
  feature that has not earned it.

**Consequences.** This story's Contract carries both outcomes as rules, and the build applies
exactly one. The rename (ADR-006) renames whatever remains of the two verbs, or nothing.

## ADR-006: Rename the family to `aof work controls`, with no aliases, and let `aof work update` move the registry

**Status:** Accepted. Supersedes the folder name in 53/ADR-012 and keeps its delivery mechanism.
**Date:** 2026-12-09

**Context.** R9 describes the family as it stands. 53/ADR-012 put the registry at `.aof/loops/`,
delivered as verbatim asset members, with the bundle as the single source.

**Decision.**

1. **Verbs and command ids:**

   | today | route | command id |
   |---|---|---|
   | `aof work loops show` | `aof work controls show` | `work:controls-show` |
   | `aof work loops graph` | `aof work controls map` | `work:controls-map` |
   | `aof work loops validate` + `groundedness` | `aof work controls check` | `work:controls-check` |
   | `aof work loops document` | `aof work controls document` | `work:controls-document` |
   | `aof work loop-record <ref>` | `aof work controls record <ref>` | `work:controls-record` |

   - `check` runs the validation and then reports groundedness. It exits non-zero on a validation
     error only, because groundedness is advisory today and stays advisory.
   - The old routes and ids are gone. An old spelling gets the CLI's ordinary unknown-command
     answer.
2. **Paths.** The bundle source `packages/acd/assets/loops/` becomes `packages/acd/assets/controls/`.
   The installed `.aof/loops/` becomes `.aof/controls/`, and `wiki/work/loops.md` becomes
   `wiki/work/controls.md`. Endpoint citations inside records follow the ids, for example
   `command:work:loops-validate` becomes `command:work:controls-check`.
3. **What keeps its name.** Record ids and kinds (`loop:`, `watcher:`, `auditor:`, `arbiter:`,
   `anchor:`, `actor:`) are unchanged, because they name what each control is. The internal package
   `@aof/work-graph` keeps its name. Delivered history keeps its old spellings, ADR-007's rule:
   run records, delivered `.feature` files and archived docs.
4. **`aof work update`** installs `.aof/controls/`. It removes each `.aof/loops/*.md` that carries the
   `aof-generated` marker, and removes the folder once it is empty. A file without the marker stays,
   and is reported by path. `wiki/work/loops.md` is regenerated as `controls.md`, and the old file is
   removed under the same marker rule.
   *Amended at Contract, 2026-12-10 (228/05 Q2, a technical default).* An installed record that
   someone edited still carries its marker, so for `.aof/loops/*.md` "edited by hand" is judged by
   the lock's recorded hash, through `aof work update`'s existing stale-file rule. A file the lock
   never recorded also stays and is named. The marker rule still judges `wiki/work/loops.md`, which
   no lock records.
5. **Help.** `aof work controls --help` lists the five verbs. `aof work`'s help lists the family.
6. **The rename lands last** and sweeps every name the other stories add.

**Alternatives considered.**
- *Aliases for one release.* Rejected by the operator: the rename is hard.
- *Rename the package too.* Rejected for this milestone: it is internal, and the SPEC's table does
  not name it.

**Consequences.** Roughly 190 tracked files and 16 golden baseline trees change in one story (R9),
and most of them are tests. A consumer repository keeps a stale `.aof/loops/` only for files
someone edited by hand, and `aof work update` names each one.

**Invariant.** No descriptor routes under `work loops` or `work loop-record`. The bundle ships no
`loops/` asset directory. The help lists the family (FF-22805).

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
|---|---|---|---|
| FF-22801 | A story's move to `in-review` or `done` reaches the ratchet in the status verb and cannot succeed on an undischarged fired leg or an unresolved base. Only the `run.started` reactor takes a snapshot under `refs/aof/ratchet/`, and only `work:rescope`, on the owner's approval at a terminal, narrows one (story 257). A `--base` replaces a pinned snapshot only on that same approval. | `test/arch/work/acd-in-review-runs-the-ratchet.test.mjs`, registered in `test/arch/work/index.mjs` | ADR-001 |
| FF-22802 | The move to `done` reaches the `@uat` sign-off reader for a story and the scoped audit for a milestone. The sign-off grammar has one home. | `test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs`, registered in `test/arch/work/index.mjs` | ADR-002 |
| FF-22803 | The stale-run scan's ask exemption depends on the item not being `done`. The run-start sweep reaches `done` items that hold a `running` run. | `test/arch/run/acd-run-reclaim-stale-only.test.mjs`, its five FF-22803 legs, registered in `test/arch/run/index.mjs`. Amended at verify: the planned `acd-parked-run-on-done-item-reclaimable.test.mjs` was never created, and the legs extend the stale-only control instead | ADR-003 |
| FF-22804 | The phase-to-loop table has one exported home in the work-loop package, and every id in it resolves to a `kind: loop` registry record. | `test/arch/loop/acd-phase-loop-ids-one-home.test.mjs`, registered in `test/arch/loop/index.mjs`. Supersedes the `SHELL_LOOP_ID` check in `test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs` | ADR-004 |
| FF-22805 | No command descriptor routes under `work loops` or `work loop-record`. The bundle ships no `loops/` asset directory. `aof work`'s help lists the `controls` family. | `test/arch/work/acd-controls-family-renamed.test.mjs`, registered in `test/arch/work/index.mjs` | ADR-006 |
