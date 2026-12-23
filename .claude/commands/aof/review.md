---
aof-generated: true
description: Review the operator's own build of a story — run its tests, walk build's gate ladder and review lanes over the change, and hand every finding back. Builds nothing and fixes nothing; a clean review moves the story to in-review for aof:verify.
argument-hint: "<story or task ref> [--solo | --orchestrated]"
aof-invocation: /aof:review
aof-runtime: claude
---

<objective>
The operator built this story by hand — usually after `aof:manual <ref>` handed them a
guide, or after `aof:teach <ref>` taught them through it. Either command may have made the story's
run and status move. Do not assume it was `aof:manual`. Review that build exactly as an agent's
build is reviewed, and hand every finding back to the operator, who fixes it. Build nothing, fix
nothing, and edit none of the operator's code: a clean review moves the story to `in-review`, ready
for `aof:verify <ref>`. A Blocker goes back to the operator; this command never starts
`aof:build` or any other fix. When the loop launches it as a build's independent reviewer, the
`<loop_owned>` region below governs instead, and the report goes to the loop.
</objective>

<config>
Read `.aof/aof.config.json` → `work.dir`, `work.agents`. Resolve `$ARGUMENTS`'s ref with
`aof work find "<ref>" --json`; an empty answer is a stop.

**It accepts a story or a task, and refuses a milestone, a span, a uat session, a spike or a
chore** — name the ref and its type, mint nothing, and stop. A milestone's stories are reviewed one
at a time, by their own refs.

**Execution mode.** As build resolves it: `work.agents.mode` governs, **an unset
`work.agents.mode` resolves to orchestrated**, and `--solo` or `--orchestrated` overrides it for the
run; the two together are contradictory, so STOP before any work starts. Under orchestrated you
decide how the lenses are performed — prefer one read-only `aof-judge` helper per lens
(`.aof/guides/delegation.md`); solo performs each lens in this session, in turn.
</config>

<where>
**The gate ladder and the review lenses have one home, and it is not this file.** The gate ladder is
the `<gate_ladder>` region, and the review lenses are the story lane's review step and its
`<review_rounds>` region, of the `build` command beside it. That command is rendered at
`.claude/commands/aof/build.md`, `.opencode/commands/aof/build.md` and
`.codex/skills/aof-build/SKILL.md`. Read the one your runtime installed, and walk those regions
as written. This file holds only what differs from them.
</where>

**Every role** can challenge an ADR without a guardrail. Read-only roles pass evidence to
the owning session. Use `aof work drive decision-review <owner> --challenge <file.json>`.
The owner is the consuming milestone or standalone story. In project-relative JSON supply
`decision` (e.g. `06/ADR-001`), exact `clause`, `affected` refs, `phase`, `role` and `kind`.

- For consequential choices, including inherited ones at first use, record `reliance` with
  `assumption`, `evidence` and the observation that would `overturn` it.
- To ask for support, use `request` with a `question` instead. Work can continue.
- For a `contradiction`, add `basis` (objective, principle or behaviour), `counterexample`
  and `consequence` to reliance. Report before proposing a peer change. Pause affected work
  and acceptance. Run the same command without flags for independent review. Only the
  operator can keep with reason and evidence or return for a successor. Resume with a fresh
  brief after the operator uses `--reconcile` for every affected contract and check.

<loop_owned>
**A loop-owned review.** When the launch opens with a `## REVIEW PASS` block and `$AOF_REVIEW_RESULT`
names a report file, the loop that owns this build launched you as its independent reviewer, in a
fresh session that did not build the change. The shell owns the run, the status and any fix:

- **Skip steps 1 and 7.** Mint nothing and close nothing: the run is the shell's (`AOF_RUN_ID`), and
  its `run-start`/`run-complete` answer "driven by the shell". **Move no status**, and start no fix,
  no ``aof:build`` and no build helper.
- **The change under review is the block's**, never step 3's merge-base diff: the build's captured
  change, or on a delta pass the fix delta and the prior Blockers it answers. A change already in
  the block's baseline is not the builder's, and is never reviewed as theirs.
- **Edit nothing.** Implementation, tests and task contracts stay exactly as you found them. The
  driver compares the worktree before and after the session, and any edit outside the work records
  makes the review incomplete. A read-only `aof-judge` per lens keeps that boundary under
  orchestrated mode.
- **One lens when the block names one.** A `Lens: security` line means this pass is the plan's
  security review: judge the change through the security lens alone (`.aof/guides/security.md`,
  against the milestone's `SECURITY.md` when it has one), give every finding `"lens": "security"`,
  and run no other lens. A block with no `Lens:` line is the whole review.
- **Write the report, then finish.** Write ONE JSON object to the report file. Without it the pass is
  incomplete, whatever the session says:
  `{"schema": 1, "ref": "<Story>", "buildRunId": "<Build run>", "changeId": "<Change>", "reviewRunId": "<Review run>", "status": "complete", "findings": []}`.
  Copy the four identifiers from the block exactly, as `null` where it says `none`. Each finding is
  `{"severity": "blocker" | "important" | "nit", "lens": "...", "summary": "...", "file": "...", "line": 12, "evidence": "...", "class": "..."}`.
  A **Blocker** carries `file`, `line`, `evidence` (what you ran or read that reproduces it) and
  `class` — `production-defect`, `guard-protects-nothing` or `locked-contract-violation`. A Blocker
  without them makes the whole report incomplete. A clean review is `"findings": []`.
</loop_owned>

<process>
1. **Mint the run before anything else** — `aof work run-start <ref> --brief '{"phase":"review"}' --json`, exactly as build's
   story lane does at its step 2. A `duplicate-run` refusal means a run on this story is still open
   from a phase that died; the mint reclaims a stale one.
2. **Run the story's tests first.** Read the file named in `work.test.instructions` before running anything. Choose the suites
from those instructions and the changed files, then run `aof test <suite>… --reason "<why these suites>"`.
Use `aof test --suggest` to check importers and path mentions; it cannot see paths built from fragments
or source-to-source reach through the application assembly. State any deliberate exclusions by
suite name in the recorded reason. After a fix, check what the fix changed with `aof test --failed`.
Never run `aof test --all` in story work: the whole tree is the regression gate's.
   When nothing has
   changed since the build's own run, it is answered from that run's record, and the answer is the
   evidence. **A red scenario
   stops the review before the gate ladder**: name every red scenario, start no review lens, and do not
   move the status. Close the run with `aof work run-complete <ref> --outcome done` and hand back:
   the build is not finished, and judging an unfinished build pays a review to rediscover what the
   test run already said. **Every run this command closes, closes `done`** — the review did its job
   whatever it found, and a `failed` outcome would roll the operator's story back to `not-started`.
3. **Name the change under review.** It is the diff against the merge-base with the default branch,
   uncommitted changes included — `git diff $(git merge-base HEAD <default branch>)` plus the
   untracked files `git status --short` lists. **A changed path outside the story's `files:` is
   reported as a contract gap**, a finding in its own right: the declaration is what the wave
   planner and the review trusted.
4. **Walk the gate ladder** — build's `<gate_ladder>`, scoped to this ref. A red rung is its own
   outcome, exactly as there: name the rung and its findings, start no review lens, and close the run
   as in step 2.
5. **Rank the review by blast radius, before the structural lens.** Run `aof graph build .` (the
   project root, NO `--backend` — the code-only build; never a package or `src` subtree, whose build
   evicts every file outside it), and read back its `builtAt`, `egress` and counts so freshness is
   visible. Then run `aof graph impact <the changed files>`. Rank the changed files by their
   dependents — `imported/called by ←`, the exact edge-derived answer — and hand the structural lens
   the most-depended-on first. The lens READS the impact as ranking context and judges for itself.
   **The ranking is advisory and never a gate.** Advisory only: it is never an auto-block input to
   the verdict. A file reported `present: false` is ranked UNKNOWN, never zero. A
   `graphify-missing`, `graphify-build-failed` or `graphify-no-persist` answer means the review runs
   unranked, with no block; a build reporting `unchanged: true` is a current graph, so rank with it.
   A `graphify-spawn-failed`, `graphify-timeout`, or sandbox permission failure (including `EPERM`)
   has the same advisory fallback. Record the unavailable graph and reason, then review the source
   without graph ranking. Do not request elevated access, change permissions, install tools, or
   retry outside the sandbox just to obtain this advisory graph.
6. **Run the review lenses** — build's review step and its `<review_rounds>` region, over the
   change named in step 3, with these differences and no others:
   - **No helper is started to build or fix, and no review lens applies a fix.** A lens reports; the
     operator fixes.
   - **Each run is one review round, and the next round is the operator's re-run after a fix.** The
     round counting, the delta re-review and the stall detection all apply across those re-runs,
     not inside one.
   - **Every finding goes to the operator** — none is routed to a fix at the close.
7. **Hand back.**
   - **No Blocker** — `aof work status <ref> in-review --reviewed clean` (`--reviewed findings`
     when Important findings or Nits were reported), then `aof work run-complete <ref> --outcome done`.
     The flag records the clean review on this run, bound to the story's current change: it is the
     code review `aof:verify` reads when code review is required. Report the Important findings and Nits for the
     operator to take or leave. Next: `aof:verify <ref>`.
   - **A Blocker** — the story is left `in-progress`, and the run is closed with
     `aof work run-complete <ref> --outcome done`. Report each finding with its file and line, its
     lens and its severity. Next: the operator's fix, then `aof:review <ref>` again.
   - **A task ref** carries no status line of its own — it is a `.feature`, not a record doc — so
     no status is moved for it: report the verdict, and the story it belongs to moves to
     `in-review` when `aof:review <story>` reviews it whole.
</process>

<output>
Report the test run's summary line and the scope it ran as, the ladder's answer, the blast-radius
ranking (or that the review ran unranked, and why), and each lens's verdict with its findings — file
and line, lens, severity. Say plainly that no code was changed. Then name the outcome:

- **reviewed: `<ref>` is in-review** — no Blocker. Next: `aof:verify <ref>`.
- **stopped: `<ref>` has Blockers** — the operator fixes them. Next: `aof:review <ref>` again.
- **stopped: `<ref>` is red** — scenarios red, or a gate rung red; no review lens ran. Next: the
  operator's build, then `aof:review <ref>`.
</output>
