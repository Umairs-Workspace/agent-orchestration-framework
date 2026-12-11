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

- **228/03 built and reviewed (2026-12-11, `aof:continue 228`, wave of one, inline; run 20261211T113752302Z-0000).**
  - *Process slip:* the story's run was minted, and its near-miss recall taken, after the code was written rather than before it (the milestone run 20261211T110845206Z-0002 was minted first). R6 (m126/00, "built by a run that recorded nothing") surfaced and is honoured by the late mint; the run's `sessionId` is unattributed.
  - *Build:* the table is `packages/work-loop/src/phase-loops.mjs` (`PHASE_LOOPS`, `SHELL_LOOP_ID`, `phaseLoop`); `declarationFor` spreads `phaseLoop(phase)`; `buildLoopDeclaration` appends `parent` last (always present, `null` when the caller names none); the projection emits the shell's engagement spanning every run of the loop run, then one per distinct inner id, with `parent` only on inner engagements. PLAN.md was right; its two "Known traps" lines restated declared paths (FF-9603, red since 228/01's run) and were reworded.
  - *History rule, measured live:* `aof work loop-record 198` at a `git archive HEAD` copy and at the working tree is byte-identical, text and `--json`. The E8 golden is that render's Coverage-to-gaps span, over 198's six run records (`test/fixtures/loop-record/`).
  - *Pins moved* (ADR-004 §2 supersedes them in the open): every 13-key declaration pin (work-loop-declaration, -declarations, loop-command-wave, -refusals, -record-reaches-the-redrive, -resumed-redrive, FF-5307, FF-12404 leg 6, the shared story fixture) and 102/01's "one id across every phase" in the board-state suite. 102's drift check under the mesh arch controls is kept and marked superseded by FF-22804.
  - *Budgets:* `packages/work-loop/src` 16 -> 17 (phase-loops.mjs) and `test/arch/loop` 70 -> 71 (FF-22804), each with a stated owner; `commands/loop.mjs` held under its 2379-line bound by trimming its own comment.
  - *Tests:* 53 suites green in the closing run (reason recorded). No lint/tsc lane exists; `node --check` clean. Gate: validate PASS, doctor 0 errors (3 warnings).
  - *Review (round 1 of 1, no Blocker):* structural PASS with 2 Important + 1 Nit; behavioural CONFORMS with 1 Nit; craft PASS with 6 Nits. Routed at the close: **fixed** — the unrun suites (run: the shell's source-reading arch controls, `assemble.mjs`'s dependents, loop-fix-transport-shape, loop-command-reconcile, acceptor-admissibility); the `test/support` budget red (228/01's `auditor-record-fixture.mjs` moved into `test/support/work/`, seven importers and 01's `files:` updated); `SHELL_LOOP_ID` made its own constant so remapping a phase row cannot move it; all six craft Nits (stale comments, a test name, the redrive seed, E8's header claim). **recorded** — the two below under Feedback.
  - *Reads incomplete:* all three lenses read `packages/work-loop/src/commands/loop.mjs`, `cycle.mjs`'s callers and the doctor's loop-record lane, none in `reads:`. `files:` missed files the build wrote: `test/loop/{loop-command-refusals,loop-resumed-redrive-declares-its-grade,work-loop-declarations}.test.mjs`, `test/loop/index.mjs`, `test/arch/loop/acd-cap-exhaustion-returns-to-the-plan.test.mjs`, the source directory budget and `test/fixtures/loop-record/` (plus the review close's fixture move).

- **228/04 built and reviewed; held from `in-review` on one operator step (2026-12-11, `aof:continue 228`, wave of one; run 20261211T115424913Z-0000, minted before any code).**
  - *Verdict: delete*, measured first and recorded in the story's `VERIFICATION.md`: 60 proposals, 7 standing obstacles, 0 of 3 acceptor rows commit-eligible. `accepted-items-absent` is tune's corpus handing no `status`/`acceptedAt` to the rounds counter; acceptance dates alone would clear it, run attribution (310 of 764 runs unattributed) and `trial-unit-undeclared` would not.
  - *Build (an `aof-helper-standard` helper; this session re-ran every test):* `work:tune` and `work:acceptor` unregistered and their modules, bindings, exports, suites and controls deleted; the acceptor's `ledger` (now `makeRuling` and its vocabulary only), `store`, `criterion` (`LEDGER_RELPATH`) and `observations` (`foldDispatchWorktree` only) survive for the harness ruling ledger and the discord bot. The arbiter record lost its proposer/acceptor sentence; the work-init golden and the bundle manifest were regenerated. New `test/planning/tune-verdict-surface.test.mjs` ties the recorded verdict to the registry and proves R4 (E12 against a never-existing verb's answer, E13 over every bundle `.md` and the installed registry, E14 through the real transition).
  - *Records amended by this session:* 61's FF-6101/6102/6103/6106/6107/6109/6110/6112/6113 and 62's FF-6201…6209 retired as superseded by 228/ADR-005 (190's FF-19003 precedent), each naming the verdict surface as what replaces it; 160's FF-16012 repointed to `acd-memory-ingest-lists-stream-once.test.mjs`; TECH_DEBT item 77 withdrawn; the story's `files:` names the five deleted files its `reads:` cite.
  - *Tests:* 50 suites in the closing run plus native `@aof/work` (471 + 162), `@aof/knowledge` (311 + 7) and `aof` (922 + 2), all green except FF-5312 (below) and FF-20801 (pre-existing, below). Gate: validate PASS, doctor 0 errors.
  - *Review (round 1 of 1, no Blocker):* behavioural PASS (1 Important, 1 Nit); structural changes requested (4 Important, 3 Nit); craft changes requested (7 Important, 9 Nit). Routed at the close: all **fixed** — the dead acceptor arithmetic, criterion selector and observation census removed; `memory-accounting`'s tune-only options removed; the route-coverage and bijection leftovers; E13's prompt sweep widened to every bundle `.md` with relative imports resolved; the orphaned index comment blocks and every stale comment; the unrun suites run; the two budget rows and the core-workspace native floor (64 -> 62) lowered.
  - *Also fixed here, 228/03's misses found by this wave:* FF-22804 was unclassified in FF-5809's registry-fixture lanes; `scripts/workspace-runtime-audit.json`'s stamp for `commands/loop.mjs` was stale after 03's edit (re-stamped; the audited git call is byte-identical).
  - *FF-5312/5313:* red until the installed `.aof/loops/speed-thoroughness-autonomy.md` was re-rendered. The permission classifier refused `aof work update` to the build helper; the operator approved it (2026-12-11) and this session ran it (1 file updated, plus the lock), then re-ran FF-5312, the verdict surface, the work-update golden and the shipped records — green.
  - *The in-review move's ratchet (228/00)* first refused `ratchet-closed-set-opened` on `test/grade/acceptor-observations.test.mjs`: the census assertions went with the census, and the one added check (`code.includes(...) === false`) reads as open. Citations count only from a file's BASE text, so no citation could authorise it after the fact. The test now pins the observations face closed — `Object.keys(...)` deep-equals `["foldDispatchWorktree"]` — a real claim the removal stands on, and the ratchet clears (two files `unclassified`, not blocking: the budget test and `command-core-contract`). Moved to `in-review`.
- **228/05 built and reviewed (2026-12-11, `aof:continue 228`, wave of one; run 20261211T134154559Z-0000, minted and recalled before any code).**
  - *Build (an `aof-helper-standard` helper; this session re-ran every test):* `aof work loops …` / `loop-record` became `aof work controls show|map|check|document|record` with no alias (old spellings get the ordinary unknown-command answer); `check` loads the registry once and returns `{ validation, groundedness }`, exiting 1 on a validation error only, and doctor, the L3 gate and the trigger read their half. The bundle source, golden trees and `wiki/work/loops.md` moved by `git mv`; `aof work update` moves an installed `.aof/loops/` by the lock's stale-file rule, names a file it keeps, removes the empty folder and regenerates a generated `loops.md` as `controls.md`.
  - *This repository migrated by `aof work update`* (the operator's approval, 2026-12-11): 17 created, 17 deleted, `.aof/loops/` removed; `aof work controls check` exits 0 (0 errors, 33 warnings, 4 unanchored loops). Recorded in the story's `VERIFICATION.md` as the `@manual` evidence.
  - *Found by that run and fixed in the story:* the additive settings merge left `Edit/Write(.aof/loops/**)` beside the new denials. A frozen-set permission member now lists the rules it used to manage under `rule.retired`; they join the managed catalogue only, so every repo's next update retracts them (test `claude-settings/228-05 …`).
  - *Review (round 1 of 1, no Blocker):* behavioural FINDINGS (1 Important, 1 Nit), structural FINDINGS (3 Important, 1 Nit), craft Nits only (4). Routed at the close, all **fixed**: the four family gates (FF-5201, FF-5202, FF-7810, 79/01) discover the whole `controls-` prefix again and name the two writers; the update asks the document verb for the document's path and write rather than spelling `controls.md` a second time, and names a generated `loops.md` it cannot regenerate; E16 asserts its scenario as stated (its premise is recorded below); E7 also runs through the CLI; `yarn-installation` and `provenance-at-write-time` run; history comments the rename rewrote restored from HEAD; stale comments fixed.
  - *Also fixed:* `registry-unmoved` (below); `wiki/memory.md`'s citation of the deleted `tune/proposal.mjs` (228/04's, a doctor warn); 03's and 04's three arch reds (below); the work-init golden, the bindings ceiling pin (63 -> 60) and FF-5311's ACCEPT-02 residue.
  - *Tests:* the closing named run of 498 suites (every suite `--suggest` names, all of test/golden and test/loop, the registry-reading arch lanes) is red only on FF-19004 and FF-20801 (pre-existing, below) and the base list `aof test` labels pre-existing; the suites changed after it are green. Native `aof` (922), `@aof/work` (471), `@aof/work-loop` (141) and `@aof/work-graph` (64): 0 failures. Gate: validate PASS, doctor 0 errors.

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
- **228/03 · review and repair rows are measured at the declaration seam (behavioural Nit).** Task 00's outline rows call `buildLoopDeclaration({...phaseLoop(phase)})` rather than driving a real independent review or repair mint through `work:run-status`. FF-22804 leg 3 and E1 cover the route today; a future mint that bypassed `declarationFor` would keep those rows green.
- **228/03 · an inner engagement's cycles are compared against the inner loop's own ceiling (structural, unconfirmed).** `cycles` is the shell's per-phase cycle, but build-to-green's ceiling is `config:work.loop.buildNoProgressRounds` (default 2), so a third continue cycle would render "over the bound" when no no-progress limit was hit. E5 fixes the cycle count, so the remedy is a contract question (leave the comparison off inner engagements, or count the inner loop's own unit) for verify's triage.
- **228/01 · `test/support/auditor-record-fixture.mjs` took the `test/support` budget one over its ceiling** and left FF-11904 red on HEAD; 228/01's recorded run did not name the budget control. Fixed at 228/03's review close.
- **228/04 · a deletion has no door through `validate`'s cited-path resolver.** 17 `reads:` entries in delivered stories (archived 127/01, 148/02, 153/05, 157/01, 157/02, 160/06, 160/10) cite files 228/04 deleted, so stream-wide `aof work validate` is red. The resolver accepts a rename or an archive move but not a deletion, and its own comment says a delivered story's record "cannot be edited". Operator decision: teach the resolver a deletion recorded by a later item, allow those `reads:` to be amended, or carry the red to acceptance.
- **228/04 · E14 keeps `transitionHarnessRuled` and the knob-write store with no production caller** (structural, contract note, not a finding): only tests and the application object reach them. That was the locked choice; flag the contract if unintended.
- **228/05 · E16's premise is vacuous (contract, behavioural Important).** Item 61 cites `.aof/loops/instrument-audit.md` only in FF-6104's *invariant* cell, and doctor reads control paths from the *enforced-by* cell alone (`packages/work/src/audit/controls.mjs`). No delivered register cites `.aof/loops/` in an enforced-by cell (53's FF-5312/5313 and 63's FF-6302 cite it in the invariant column too). So "doctor 61 reports no `control-unresolved`" holds whether or not the old path resolves, and ADR-006 §3's "a delivered citation still resolves" is untested by construction. The test now asserts the scenario as stated (no `control-unresolved` at all) and says so; amending the Given to a real enforced-by citation, or a fixture repo with a committed `.aof/loops` → `.aof/controls` rename, is verify's triage.
- **228/05 · a rename by find-and-replace rewrote history.** The build's sweep turned comments that quote old paths and measurements (`packages/core/src/commands/loop-record.mjs`, a recorded `wiki/work/loops.md is STALE` red) into paths that never existed, and narrowed four registry-family gates (FF-5201, FF-5202, FF-7810, 79/01) to a closed `controls-(?:show|map|check)` list so the writers that now share the prefix stayed out, which made each discovery equal its expected literal and unable to fail. Both caught at review and fixed. Lesson: after a mechanical rename, diff every changed *comment* and every discovery pattern against HEAD before review.
- **228/05 · a hard rename needs a loud upgrade window.** ADR-006 reads only `.aof/controls/`, so a workspace on the new aof that had not run `aof work update` got "No control registry is declared" and `aof work controls check` exit 0: a hard gate passing on nothing. Fixed in the story: the load reports `registry-unmoved` (an error naming the update) when `.aof/controls/` is absent and `.aof/loops/` holds records. The ADR's §4 did not foresee it.
- **228/03 and 228/04 left three arch reds that only 05's wide run reached.** FF-12601 leg 9 pins the loop declaration's key count (13), and 03's `parent` made it 14. FF-11908 names `tune.mjs` as a module that must explain its registry ring, and FF-6301 checks `acceptor` and `tune` as board-deferred siblings; 04 deleted both commands. Neither story's recorded run named those suites. All three fixed at 05's review close.
- **Pre-existing reds seen this walk** (red on a clean `git archive HEAD` copy): FF-20801 (`item-status.mjs:543`, 228/01's). FF-19004, "the content key has one producer" (`packages/work/src/contract-snapshot.mjs`, 228/00's, committed in 617fd494). FF-6107's red ("the fixture and dispatch classification has exactly one home") left with its control when the observation census was deleted.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
