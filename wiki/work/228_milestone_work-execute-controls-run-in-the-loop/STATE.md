---
doc: state
---
# 228 · The controls aof already built run inside the loop — State

## Progress

Broken down into six stories (00–05), 2026-12-09. Contracts were authored for all six on
2026-12-10 (`aof:refine 228 --all`). Each story has an example map, its task features and a
build plan, and doctor reports no `example-*` error on any of them. 05 builds last.

## Notes & decisions in flight

- 2026-12-08: captured in the backlog by the operator's decision, as one of three `work-execute-*`
  milestones. The arc's history is recorded in a discussion of loop engineering against graph
  engineering. The 52–82 "graph engineering" arc built a governance map of aof's own loops, not an
  execution graph, and most of its controls never reached the running loop. This milestone wires
  them in before `work-execute-front-door` builds on them.
- 2026-12-08: the `aof work loops` → `aof work controls` rename was folded in here, so it is not a
  separate milestone (operator's decision). It is a hard rename with no aliases.
- 2026-12-09 (refine): research measured each SPEC claim (RESEARCH R1–R9). Six ADRs were recorded.
  Refine settled the SPEC's open choices:
  - **Ratchet.** It runs on the move to `in-review`. A shrink is a red build that goes through the
    existing fix round, and past `buildNoProgressRounds` the loop halts as it does today (ADR-001).
  - **Audit.** It gates a milestone's `done`, scoped to the milestone. An error refuses and a
    warning reports (ADR-002).
  - **`@uat`.** It is enforced in the status verb (ADR-002).
  - **Tune.** The keep-or-delete test is fixed before the build (ADR-005).
- 2026-12-09 (refine): `verify → loop:verify-triage-accept` was added to the phase table beside
  build and review (ADR-004 §1). It is the same defect in the same table, and adds no new control.
- 2026-12-09 (refine): the graph was built code-only (24,215 nodes, no egress). The boundaries
  follow `aof graph impact` (RESEARCH, Graph). No diagram was drawn: no ADR here has enough moving
  parts to earn one.
- 2026-12-10 (refine): Security: no real attack surface. These are local CLI gates over the work
  tree and run records, with no auth, secrets, tenant boundary or untrusted network input, so there
  is no SECURITY.md.
- 2026-12-10 (refine): Compliance: no regulated or personal data is handled, so there is no
  COMPLIANCE.md.
- 2026-12-10 (contract): the operator answered the five business questions in the example maps, all
  as recommended:
  - **228/00 Q1:** `--base` may replace a pinned snapshot only with `--base-reason`, which is
    recorded in the story's record. ADR-001 is amended.
  - **228/01 Q1:** there is no override for a red scoped audit.
  - **228/01 Q2:** for a `@uat` sign-off, the latest entry in document order wins.
  - **228/03 Q1:** verify is credited to `loop:verify-triage-accept`.
  - **228/04 Q1:** the ADR-005 wiring is dropped, because it cannot unblock the one knob proposal.
    The build measures tune as it stands and applies the verdict. ADR-005 is amended, and RESEARCH
    R7 is corrected (`maxAttempts` is set to 3).
- 2026-12-10 (contract): technical defaults are recorded in each map as `defaulted ADR-00N`. One of
  them amends ADR-006 §4: a hand-edited `.aof/loops/` record is judged by the lock's hash, not by
  the marker.
- 2026-12-10 (contract): the feasibility checks widened `files:`:
  - 00 adds `cycle.mjs`, because the loop's own move to review must turn a ratchet refusal into a
    fix round.
  - 01 adds the v2/Codex/installed verify copies and the goldens.
  - 02 adds the doctor test.
  - 03 adds four suites that pin the declaration keys, and `engine.mjs`.
  - 04 adds 30+ suites that pin tune or the acceptor (the contract gap its Notes predicted).
  - 05 adds the CLI help, the update module and seven missed suites.
  - `packages/core/src/application/assemble.mjs` is now written by 01, 03, 04 and 05, so those
    serialise.

- **Span 228/00-02 walk, 2026-12-10 (session 30b176e5-d9ae-41bf-aa96-ca3091424abd).** `aof work next 228/00-02`
  gave wave {00, 02} and held 01 back (`item-status.mjs` shared with 00). No lanes were dispatched: lanes
  are cut from `HEAD`, and this milestone's refine output (task features, plans) is uncommitted, so a lane
  would have had no contract. 00 and 02 were built at the same time in this checkout, by two helpers whose
  declared `files:` are disjoint. Runs: 228/00 `20261210T121651210Z-0000`, 228/02 `20261210T121659835Z-0000`.
  Both were minted before 00's snapshot reactor existed, so neither story has a pinned base. Their move to
  `in-review` takes `--base` with a recorded reason.
- 00 build decisions (the builder's, kept): `unclassified` ratchet findings ride the result as data and do not
  refuse. ADR-001 §3 refuses a *fired* leg, and the engine's `unclassified` is neither fired nor clean. A
  non-git project is admitted as `skipped: "not-a-git-checkout"`. §4's existing no-progress bound counts
  failing scenarios, and a shrunk contract grades green, so a consecutive-identical-refusal counter in
  `cycle.mjs` halts as `no-progress` at `work.loop.buildNoProgressRounds`. That adds no new halt kind or knob.
- 00 `files:` was widened by 22 paths at build: FF-7106's manifest and the six tracked `continue.md` renders,
  plus the core wiring, the census and budget controls, and the fixtures the builder had to touch.
- 02 re-pinned FF-5307's `runs.mjs` digest (one conditional on the stale scan's parked-ask skip) and raised
  the `test/arch/run` (24 -> 25) and `test/work` (54 -> 55) budget rows, each with its stated reason.

- **Span walk status, 2026-12-10 17:30.**
  - **228/02 is `in-review`.**
    - Review: three lenses ran, then fix round 1. Round 2 re-ran the structural lens on the E5/§2 Blocker and came back clean.
    - Moved with `--base aa7aa3bf`, reason recorded in its STORY. The ratchet's contract and marker legs were clear. Its `closed-set` leg was `unclassified`: it reads the directory-budget table's `Object.freeze({...})` rows as assertions.
    - Run `20261210T121659835Z-0000` is closed `done`.
    - The live `@manual` reclaim of 222's run is still owed. Before state: run `20261207T135637180Z-0005`, verify phase, node-7297, `running`, last beat 75h 26m before 17:25.
  - **228/00 is built, and fix round 1 is applied.** Round 2 behavioural is clean.
    - Two Blockers stay open for the operator. Both are departures from ADR-001 as written: `unclassified` findings are admitted, and so is a project with no git.
    - Also with the operator: running the ratchet on `in-progress -> done`, and the v2 `continue.md` prose. Recommended answers were given in session.
    - The craft pass's Importants on 00 are not fixed: a snapshot ref left behind after a renumber, and an unborn HEAD. The unborn HEAD rides the non-git answer.
  - **228/01 is held.** `aof work next` keeps it out of the wave until 00 is through review (`item-status.mjs`).
  - **Slowness, measured.** `aof --version` took 46s and `work status` 190s while three or four test runs went in parallel. The same commands take 0.4s and 1.2s idle. Swap had reached 7.5 of 9.2 GB. The cause is parallel suite runs spawning Node children, not aof's code.
  - Under the `aof test` wrapper, mesh-presence-reads-runs-from-the-store took 700s–28m. It takes 61s under `test-shard` (82s on HEAD). Not yet explained.

- **228/00 review close (finding triage, 2026-12-10).**
  - The structural lens ran three rounds; round 3 had 0 Blockers. Behavioural was clean at round 2.
  - Fixed at close:
    - Snapshot refs re-keyed on reindex (craft Important).
    - `recordedStatus` reads the writer's parser (structural round-3 Important).
  - Recorded Nits:
    - **(a)** `--base`/`--base-reason` on an `in-review -> done` move is silently dropped. It should refuse `ratchet-base-scope`.
    - **(b)** A `stream.reindexed` reactor that dies between create and delete leaves two refs on one commit. Every redelivery then reports a conflict. Treat a target already holding the moved commit as moved.
    - **(c)** FF-22801's header calls the reindex re-key an ADR-001 clause, but the amended ADR doesn't name it. Amend the ADR at verify, or reword the header.
    - **(d)** Behavioural nit: E11's assertion message ("the snapshot answered") is misleading.
- **Refine lesson (operator conversation).** ADR-001 stated absolute rules: unclassified refuses, an unresolved base refuses, the gate sits only on the move to `in-review`. Refine never tested them against measured cases: the ratchet over recent stories, non-git repos, the lifecycle's `done` edges, and the version 2 prompt. All four surfaced at review as Blockers or Importants and needed the operator. 02's own move showed the cost: the ratchet flagged directory-budget rows as `unclassified`.

- **228/01 build, 2026-12-10 (inline, a wave of one).**
  - Run `20261210T195200434Z-0000`. Its mint was the live check for two earlier stories:
    - 02: it reclaimed 222's parked verify run `20261207T135637180Z-0005`. The run was `running` with its last beat 77h 52m earlier; it is now `failed runtime_offline`, reclaimed, and 222 is still `done`.
    - 00: it pinned `refs/aof/ratchet/228-01`, the first snapshot the reactor has taken live.
  - **An interpretation the review should judge.** ADR-002 §2 says an error-severity audit finding refuses `done`. The scoped audit in a repository with no auditor record still raises `audit-escalation-undeclared`, an error anchored on `.aof/loops` rather than the milestone. Refusing on it would block every milestone acceptance in such a repository. The gate refuses only on errors anchored inside the milestone's own folder (its fitness register, its VERIFICATION.md). Other errors are reported on the result as `repository` findings and refuse nothing, the same ownership rule E11 states for the census. FF-22802 pins both halves.
  - **Reds 01's recorded run found, and how each was fixed.** Three were 00's and one was 01's own.
    - *124/01, three cases (00's).* 00's review-off move to `in-review` changed what the cap cases rely on. They assumed a verify that leaves the story `in-progress` gets continue offered again. A clean build now reaches `in-review` first, so the count runs on verify instead. The fixture's verify double now sends the unit back to the build (`in-review -> in-progress`, the legal rework edge), which is what "a loop that never marks the story done" looks like after 228/ADR-001 §4. 19 of 19 pass. 00's recorded run never named `test/loop/loop-cap-exhaustion-carries-the-record.test.mjs`, so nothing caught it before 00 moved.
    - *222/02 "a verify run with UAT outstanding" (01's).* The code-review fixture's verify double moves the story to `done`. With an unsigned `@uat` task, the new door refuses with `uat-unsigned`. The double now sets that refusal aside, as it already did `code-review-missing`, the way a real verify stops at the UAT boundary.
    - *131/02 task06 (01's).* The status result carried the audit's absolute finding paths, so the same move answered differently in each temp project. The gate now reports findings relative to the project, against the root and its real path. This also fixes a latent miss: an owned finding reported under `/private/var/...` would have been classed as a repository finding.
  - **Review, round 1 (three aof-judge lenses).** The structural lens found 1 Blocker, 3 Importants and 4 Nits. The behavioural lens found 2 Importants and 2 Nits. The craft pass found 2 Importants and 4 Nits.
    - *The Blocker, reported by two lenses, was settled by the operator (option 2, 2026-12-10). ADR-002 now carries it as "Amended at build".* Every error refuses, wherever it is anchored. The one exception is the evidence sweep's `audit-ran-on-nothing` for a milestone with no register, beside its `evidence-no-register`; it is reported as `explained`. The ownership filter is gone. The accept fixtures that lacked an auditor record now plant one: audit-command plants the shipped `instrument-audit.md`, since it is about the audit, and every other fixture plants the authored record in `test/support/auditor-record-fixture.mjs` (see the fix round below). A new case shows that an audit with no record to escalate to refuses, and the verify prose was reworded in all four sources and their renders. Background: The ownership filter (only errors anchored in the milestone folder refuse) is not what ADR-002 §2 says: "an error-severity finding refuses". The structural lens also found that the contract contradicts itself:
      - E10's fixture, a milestone with no fitness table, gets `audit-ran-on-nothing` at error severity beside the `evidence-no-register` warning. A probe on 2026-12-10 confirmed it, and E10 locks "succeeds".
      - The filter also labelled that error "repository (not this milestone's)", which is false.
      - The same probe settles the auditor case: with the auditor record that `aof work init` installs, a scoped audit raises no registry error. `audit-escalation-undeclared` appears only where the record is missing, as in the fixture. On this repo's real milestones (222, 226, 227, 228) the scoped audit raises no repository-level error.
    - *Fixed in round 1:*
      - The sign-off gate now runs before the code-review door. A `--skip-code-review` line is no longer written for a move `uat-unsigned` refuses.
      - The regression gate's `--gate-override` row is now written after the audit, through `writeGateOverride`, so an `audit-red` refusal leaves no row. Craft and structural raised both of these.
      - Every `## User sign-off` block is read in document order, not just the first (craft; this repo's 43 VERIFICATION.md holds three).
      - The bullet form is exported from `uat-signoff.mjs` as `SIGN_OFF_FORM`, and the refusal and the prose test read it from there.
      - `signOffDoc` is now project-relative.
      - Cleanups: a JSDoc moved to its function, a duplicate refusal helper and a duplicate `node:fs` import removed.
      - New cases cover the multi-block rule, the skip ordering, the stray override row and the relative path.
      - Every suite the structural lens named as missing from the recorded run is added to the fix round's recorded run.
    - *Recorded rather than fixed:*
      - The status verb skips the audit silently when no `auditItem` is wired, where the ratchet refuses `ratchet-unavailable` (Nit; production wires it).
      - The task 02 scenario "a sign-off written from the template's form" is checked through the reader, not a real move (Nit; lifecycle E1 makes the move).
      - The eleventh `tasks/` walker is ledgered as TECH_DEBT item 94.
      - `item-status.mjs` is 892 lines and holds six acceptance gates. The structural lens advises that the next gate go into a module of its own.
  - **Delta re-review (structural, round 2): PASS.** The Blocker is resolved and the fix adds no new Blocker. Both round-1 Importants it raised (the skip line and the stray override row) are confirmed fixed. Behavioural and craft raised no Blocker, so they were not re-run.
  - **The fix round's recorded run (246 suites) found two more kinds of red, both fixed.**
    - *Eight accept fixtures had no auditor record (01's).* The stricter rule refuses any milestone acceptance in a project with no auditor record: 96/04-01, 96/04-02 (four cases), 144-00, FF-9605, FF-7808, 70/03 task02 and doctor-loop-record/01. Copying `instrument-audit.md` alone into a fixture is a subset registry that FF-5809 rejects, and its endpoint closure is 17 records. So `test/support/auditor-record-fixture.mjs` plants one authored `kind: auditor` record, on the same pattern as `regression-gate-fixture.mjs`, and every fixture that accepts a milestone for some other reason calls it. Notify 131/02 and the 222/03 lifecycle fixture moved from the hand copy onto it, which also clears FF-5809. All eight suites pass.
    - *F-47-04-ARCH-2 on 02's FF-22803 legs (02's, in the span).* Two legs cut `staleRunningRuns` out of the run store with an `indexOf` sentinel on the next declaration. They now use the file's own `functionBody`. 02's recorded run did not name `acd-test-suite-registration`, so nothing caught it before 02 moved. The change is test-only, and 02 stays `in-review`.
    - Still red and not 01's: FF-9603 (03's PLAN.md, outside the span) and the pre-existing reds listed under Feedback. The work-stream golden passed: 865 cases, 0 failures.

## Feedback (for retro)

- **FF-9603 is red on 03's PLAN.md (refine output).** Its "Known traps" section restates two declared
  paths (`test/loop/loop-command-board-state.test.mjs`, `test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs`).
  That is outside span 00-02, so it was left for 03's build or a refine touch-up.
- **FF-7106 is red on 01's, 04's and 05's `files:`** (bundle members declared without the manifest and
  their tracked renders). 00 hit it as well. Refine does not run FF-7106 over the `files:` it writes. 01 is
  fixed at its own build. 04 and 05 are outside the span.
- **00's `continue.md` sentence landed in the v1 source only.** This repo renders prompt version 2, so its
  own loop never reads it.
- **00's ratchet gates only `in-progress -> in-review`.** A story's `in-progress -> done` edge is legal and
  skips it.
- **A delta review passed a regression that only the slow golden suite caught.** Fix round 1 had the loop make the `in-review` move itself when code review is off. Its helper caught only `ratchet-*` errors, so a board conflict escaped as a crash instead of the loop's `board-conflict` halt. The round-2 behavioural judge read "other errors propagate as before" as safe. `test/golden/work-stream.test.mjs` caught it (209/05 task02 E4/E5 and two 219/03 task01 cases), and it was fixed before 00 moved. Lesson: when a fix makes a component perform a write it never performed before, run that write's slow end-to-end suites before re-review, not after.
- **Pre-existing reds** (they also fail on HEAD): FF-15303 leg 3; FF-20106 legs 1 and 3; audit-command 77/05
  02.2 and 02.3; 225/04 task 02; autonomous-shell-out-prompt 155/01; map-tests-command (two cases).

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
