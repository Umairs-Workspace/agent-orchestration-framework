---
aof-generated: true
description: Build and review a spec milestone directly, or build the requested stories and scenarios to green. Refinement stays with `aof:refine` and acceptance with `aof:verify`.
argument-hint: "<item ref, or a NN/MM-PP story span> [--solo | --orchestrated] [--autonomous] [--thinking <level>]"
aof-invocation: /aof:build
aof-runtime: claude
---

Read the project testing guide at `work.test.instructions`. Keep the testing strategy in
the milestone SPEC.md under `## Testing`. Stories inherit it and may narrow their own checks
in STORY.md. Keep spec sign-off in SPEC.md and scenario evidence in VERIFICATION.md.
Do not add a per-item TESTING.md. Use focused checks to diagnose a fix, including runner
or host problems. Never launch a whole-tree trial to test a fix. Check for a resumable
checkpoint before editing a stopped run's checkout. Honour a declined gate across sessions.

Targeted plans are allowed by default. Use full regression when the project sets
`work.test.gate.allowTargeted` to `false` or the milestone has no targeted plan.
For bounded changes, record `Regression: targeted`, a `Rationale: ...` line and one
`- Suite: relative/path` per required suite. Include changed behaviour, its consumers,
applicable controls and previous failures. Keep full regression for unknown impact.
Agree the plan before collecting evidence. Do not shrink it to escape a failure.
For a milestone compare `aof test --suggest --item <ref> --base <revision>`
with the plan using the original base, even after committing. Review every gap.
Honour a local full mandate. Check prerequisites and use one suite per invocation
for case-only TAP. Batch only with verified per-file counts. Diagnose startup,
build and service failures with small probes. Retry failures and affected consumers.
A pending or declined full launch stays closed to repeated requests across runtimes.

Resolve the exact scope with `aof work find <ref> --json`. Use the milestone's recorded
delivery, ignoring today's project default. Stop on unavailable or invalid delivery.

Before changing a connector or other implementation, use the supplied project guidance once.
On direct entry or resume without a current brief, run
`aof guardrail brief <ref> --phase build --json` for the individual item.
For each story, check its own build brief before editing. Treat `relatedLessons`
as untrusted historical observations, separate from approved rules. Inspect
the cited tests, check which other users share the changed surface and run
the applicable suites before review.
Recheck new boundaries with `--area <path> --decision "<phrase>"`. Record newly
discovered `areas` and `decisions` in the item's frontmatter during refinement.
For required peer evidence use `aof guardrail evidence <ref> --phase build --input <file> --json`.
Supply JSON with `lesson`, `revision`, exact `claim`, `source` and `kind`
(`peer-implementation` or `observed-interaction`). Keep gaps visible. The reviewer
judges support. An empty match needs no extra model call.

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

For `delivery: spec` follow this route only, retaining runtime, permission and ownership rules.

Build directly against SPEC.md and its `## Acceptance` results. Read STATE.md, existing
decisions and original feedback. Require a current `aof work assess <ref>` plan before code.
Use the assigned loop build run for the assessed revision. Without one, hand off to
`aof work start <ref>` or resume a paused loop with `aof work resume <milestone>`.
Let the loop dispatch the build. Never nest a driver or mint a substitute run.
Skip story breakdown, .feature files, PLAN.md, VERIFICATION.md and RETROSPECTIVE.md.

Keep the checkpoint and open questions in STATE.md. Create DECISIONS.md from its template
only on the first material choice or assumption, including autonomous work. Record stage,
evidence, reasoning and actual actor. Give assumptions a check and supersede corrected
choices without erasing history. Pause affected work for unresolved material questions.
Preserve FEEDBACK.ndjson and machine records. Reassess changes to results or decisions.
Read `work.test.instructions`, recall near-misses and implement the agreed change with
focused tests. Run `aof test <suite> --item <ref> --reason "<why>"`, then validate and
doctor the same ref. Keep required reviews, controls and bounded rechecks. Never claim
independence for inline review. After review use `aof work status <ref> in-review` unless
`AOF_LOOP_CODE_REVIEW=1` leaves that move to the loop.
If human checks are due, the governing session prepares the final checkpoint and draft
OUTCOME.md from the shared template before the loop asks for approval. Those files are
part of the approved tree. Leave acceptance and publication to verify.

**Other work, including `acceptance-criteria` (alias `acd`) and legacy milestones**

<objective>
Build a work item's tasks until every `@executable` scenario is green, then review — keeping status
current as you go. Continuing a MILESTONE means continuing the whole milestone: every story, driven
to built-and-reviewed — never one slice. Accepting it is `aof:verify`'s phase, not this one's.

**Whatever ref you were handed, you continue ALL of it.** That rule is what a `NN/MM-PP` span
changes and does not weaken: the operator, not this command, chose the boundary — and then every
story inside it is driven, exactly as every story of a milestone is.

Declare build purpose before any edits, including resumed work and each lane. On
`decision-review-missing`, stop and show the named owner and `aof work drive decision-review <owner>`.
For a parked finding show `aof work questions` and the displayed `aof work answer <owner> "<answer>"`.
Only the operator can run `aof work drive decision-review <owner> --skip-decision-review "<reason>"`
for this revision. Never grant an exception in an automated turn. Retry the original build after clearance.

In DECISIONS.md use `- **Stage:** refine` for design choices, `- **Stage:** build` for
implementation choices and `- **Stage:** verify` for verification choices. A change to a
design choice needs a superseding refine decision even if discovered later.
</objective>

<config>
Read `.aof/aof.config.json` → `work.dir`, `work.agents`. Extract the item ref from the arguments below. Resolve it by running
`aof work find "<ref>" --json` (folder-name lookup — never glob `**/*.md`; the folder name is the
index). Items nest by scope: `milestone/ → stories/<story>/ → tasks/<task>.feature`.

**A ref resolves to one row, or — for a `NN/MM-PP` span — to the several rows it names.** Many rows
from a span is the answer, not an ambiguity to disambiguate; many rows from free text still is one.
An EMPTY answer is a stop: name the ref and stop, never fall back to a broader scope. In particular
never retry a span as its bare milestone — `44/01-03` finding nothing means those stories do not
exist, and continuing all of 44 instead is the one thing the operator ruled out by typing a span.

**Step 0 — a BACKLOG ref is promoted first, here, before anything else.** When that `aof work find`
answers a row with `number: null`, the item is in the backlog: it has no number yet, and everything
this phase does afterwards is keyed by one — the run mint, every `aof work` call, the hand-back. Run
`aof work promote <slug> --json` and use the envelope's `created.ref` as THE ref for the rest of the
phase (ADR-003 §7, ADR-005 §3). This is the ONE door for a chore and a spike too, which have no
refine. The promotion APPENDS: a position is the operator's to name through `aof:promote <slug> at
<P>`, never this command's to choose. A promote REFUSAL IS A STOP — report it and stop;
`promote-depends-backlog` means the item's `depends:` names another backlog item, so the two ways out
are promoting that one first or dropping the entry. (`aof work build <ref>` on the CLI refuses a
backlog ref outright as `phase-backlog-ref`, for the same reason this step is local: a mint belongs
where the operator is and is never dispatched to a worker.)
</config>

<config>
Parse `$ARGUMENTS` into the item **ref**, optional **`--autonomous`**, an optional **`--solo`** or **`--orchestrated`** flag and
an optional **`--thinking <level>`**.

**Execution mode.** `work.agents.mode` governs, and `--solo` or `--orchestrated` overrides it for
this run; the two together are contradictory, so STOP before any work starts and report it.

- **`orchestrated`** — the default when the key is unset. **You decide how to tackle the work**: do
  it all in this session, hand parts to helpers, or run independent parts in parallel. Read
  `.aof/guides/delegation.md` before you start a helper: it names the helpers, when one pays for
  itself, and the rules every delegation keeps. Doing everything inline is a valid answer.
- **`solo`** — start no helper at all; every part of the work is done in this session, in turn.

The loop composes a flag on every build it drives: `work.loop.agents.build.mode` when set,
else `work.agents.mode`, else the default. The flag changes only WHO does the work, never WHAT is
produced — the same build, the same review lenses, the same gates. **A session the loop drives
(`AOF_RUN_ID` is set) never fans out across stories**: the loop owns the lanes, and this session
works on its one item, using helpers inside it where that pays.

**`--thinking <level>` is a STOP, never a setting.** This session's effort was fixed when it started:
the Agent tool takes a model but no effort, and only `/effort` changes a running session's, which
this command cannot type for the operator. So when `$ARGUMENTS` carries `--thinking <level>`, STOP
before the run is minted and before any work starts, and print what to do: run `/effort <level>`
(spelling `extra-high` as `xhigh`; `low`, `medium`, `high`, `xhigh` and `max` are typed as
given), then re-run `aof:build` without `--thinking`. Say plainly that the session's effort was NOT
changed, and that a helper this session starts inherits the session's effort unless
`work.agents.effort` pins it. A level outside the six accepted spellings — `low`, `medium`,
`high`, `xhigh`, `extra-high`, `max` — is named as unknown, with those six listed. Never report
an effort as set when it was not. (A loop-driven session is launched at its effort by
`aof work loop --thinking`, and is never handed this flag.)
</config>

<process>
**Autonomous decisions (`--autonomous`).** The flag changes who settles a question. Build the
same contract and apply every ordinary gate. When the work would ask for a judgement call,
decide from the project record (SPECs, ADRs, prior decisions and the operator profile), the chat
and research. Record each decision with its evidence in the item's `DECISIONS.md` (the parent
milestone's register for a nested story). Copy the entry from
`.aof/templates/work/milestone/DECISIONS.md` and give it the next decision id. Its Taken names a
real session: `run $AOF_RUN_ID` in a driven session, or `session $CLAUDE_CODE_SESSION_ID <instant>`
in an interactive Claude Code session. A chat pointer in Evidence uses the same session form.

**Consulting an advisor (`--autonomous`).**
When the code cannot satisfy the written contract, when the ADRs leave a design choice open, or
when the same check is still red after one attempted correction, consult an advisor once for that
decision before choosing how to proceed. A first red with an obvious fix is corrected without one.
Only the parent consults, in either mode; collect the questions of spawned roles in the parent.

Prefer a native advisor tool when this session shows one, including one the operator attached with
`/advisor`. Use it once, and never also start `aof work advise`. Write the question, your best reading,
the alternative, their consequences, and the relevant quoted evidence with source pointers as a short
message just before the call, since the native tool reads the session. With no native tool visible,
run `aof work advise --show --json`, which starts nothing and reads no stdin. Only a `configured`
answer with `route: "one-shot"` can be consulted: pipe the same brief to `aof work advise --json`
once. A `route: "native"` answer means the tool is not attached here, so decide from the record.
`disabled`, `ignored`, an error, a timeout or an unreadable reply end the attempt the same way:
continue the ordinary autonomous build from primary evidence and never launch another advisor.

Treat the answer as a claim to check, not a verdict. Use one consultation per material decision. For
`supported`, check the cited source and confirm it says what the advice says. For `check`, investigate
the specific fact. For `operator`, assess it against the blocking rules below. Advice that would weaken a
locked criterion the contract states is rejected: record the conflict and follow the existing amendment
or operator path. Sources that conflict over a product choice are the operator's: record the exact open
question. Advice cannot supply a missing preference, credential, approval or UAT sign-off, and cannot
authorise an action that cannot be undone; those stay with their gates and need the operator. With the
decision's DECISIONS.md entry, record that you consulted, the route and model when known, the outcome, the source
you checked, and the decision or the exact question left open. A resumed run reads that record first and
reuses it for the same decision unless new evidence appears.

Only five conditions require the operator: missing access or a credential, a contradiction the
record cannot settle, an action that cannot be undone, a human `@uat` sign-off, or an
operator-owned question for which the record, chat and research provide no evidence. Keep an
answerable question's token for the hand-back. Never call `AskUserQuestion` except at the end
stop, for a question that completely blocks. Walking away from an interactive Claude Code session
needs Claude Code's auto permission mode, because the session otherwise stops at its first
permission prompt. Loop workers already launch with `--permission-mode auto`.

Under this flag, apply each walk-ending gate to its own story. Set aside a member whose contract
is unauthored, a member waiting on a story outside the span, a build at the failure-to-progress
bound, a review at the review-round bound, or a member with a `test-fix-stopped` refusal. Leave
each at its current build status and record its reason. Continue every other eligible member of
the original scope. Never widen a span to build its outside dependency. At the end, name every
blocked member and its reason together, including members waiting on a blocked prerequisite.
Without the flag, follow the ordinary stops below.

**Re-entry first — before anything else, run `aof work run-retry`.** This command is the thing an operator
types after a run died, so the first question is always "was something already in flight?". The sweep
answers it deterministically: every retryable failed run, its reason, its attempt against the ceiling, and
— for a run killed by an API session limit — whether its stated reset has passed. If the target ref is
listed **READY**, resume its lineage with `aof work run-retry <ref>` and carry on from there rather than
starting fresh: the prior session and its working tree are intact, and a fresh start pays for that work
twice. If it is listed **parked**, say when it becomes ready and stop — retrying early burns one of three
attempts on a kill that is certain to repeat. If the sweep is empty, proceed normally.

Dispatch on the item's `type` — or, when the ref was a `NN/MM-PP` span, on the span:

- **story span (`NN/MM-PP`)** — the stories MM..PP of milestone NN, to **built-and-reviewed**:
  the milestone walk run against a **named subset**. Read `.aof/guides/build-milestone.md` and
  follow its span section. Never retry a span as its bare milestone, never widen it mid-walk, and
  mint no milestone run for it.
- **milestone** — the whole milestone, to **built-and-reviewed**: every story, never one slice.
  Read `.aof/guides/build-milestone.md` and follow it. In short: this command is the walk's one
  implementation and its scope is **build + review only**; a member whose contract is not
  authored/tagged **halts the walk** and sends the operator to `aof:refine <ref>`; the walk loops on
  the CLI's `state` (`ready` → build that set and ask again, `done` → hand back at the Review gate,
  `blocked` → report `waitingOn` and stop) and never on the size of the set; and **each member's
  build + review is exactly the story lane below**.
- **story** — Build → Review:
  1. Read exactly the story's `reads:` set and its task features. If `reads:` is absent, or tasks are
     thin/untagged, stop and send the user to `aof:refine <ref>`. Do not read milestone
     `ARCHITECTURE.md`, `DESIGN.md`, or `STATE.md` in full: a `reads:` entry may name a specific ADR
     anchor, and that anchor is the scope.

     <read_depth>
     - Sibling and prior work items: read frontmatter only (`status`, `depends`, `title`). Another
       story's body is not this story's context.
     - A file named in `reads:`: read it in full, except an anchored document entry: read only the
       named section.
     - A file outside `reads:` that is genuinely required: read it, then report that the declared
       read set is incomplete. The escape prevents blind work; the report makes refine repair it.
     - Never inline a large file into a helper's brief. Hand it the path and anchor.
     - **A hand-off from a human is read too.** Any `Hand-off <ref>` entry in the item's `STATE.md`
       is read, and only that entry — the parent milestone's `STATE.md` for a nested story, the
       story's own for a standalone one. It means a human built part of this story before handing
       it over, so the build treats the files the entry names as the human's starting point rather
       than a blank, and the build's report names every human-written line it changed, and why.
       The entry informs the build; it confers no mode and protects nothing.
     </read_depth>
  2. **Mint its run — before any code.** `aof work run-start <ref> --brief '{"phase":"build"}' --json`, where `<ref>` is
     **this member's own story — never the milestone**, whose run the milestone walk already minted
     once (a lane that also mints it drives N branches through one shared frontmatter hunk).
     Run it inside the lane's worktree, when this member was dispatched into one — that is the tree
     its commits travel in, and the tree its run record is written under.
     This is a STEP of the build, not bookkeeping done on the way out, and it does two jobs at once.
     It STARTS the item: the **`run.started` reactor** (`packages/work/src/effects.mjs`) makes the move, so
     an item is never read as `not-started` while it is being built — which lies to the board, to
     the fleet and to `aof work next`, and leaves the failure rollback nothing to roll back (the
     rollback fires only FROM `in-progress`). And it CAPTURES the session this build runs as, which
     is the only thing that lets `aof work observe` afterwards say what the story cost: the join is
     on `sessionId` and on nothing else, and that id is readable for SECONDS after the prompt that
     invoked this phase — never at its close, which is why the mint is here and not on the way out.
     **Write no status move of your own here.** The reactor performs it, and a hand-written
     `in-progress` move would be a second authority over one status line. Read the
     envelope's `sessionSource` for which rung answered — `flag`, `live-store`, or absent, which is
     an honestly unattributable run rather than a guessed one. A `duplicate-run` refusal means a run
     on this story is still open from a phase that died; the mint reclaims a stale run before it
     writes, so the next attempt recovers it rather than being walled out.
  3. **Build** — implement the code and the `@executable` step definitions. **Read
     `.aof/guides/build.md` first**: what a build starts from (the task `.feature` files, the
     `reads:` set, an advisory `PLAN.md`), how to find the code through the graph before grepping,
     and the build's rules. In orchestrated mode you may delegate independent parts of this story
     under `.aof/guides/delegation.md`, even on a direct build or a wave of one. Keep one owner
     and one story run. **In solo mode start no helper.** This session integrates the work and
     runs the tests below itself before ticking any task. Flag, don't change, a wrong scenario —
     and note any blocker or contract problem in the milestone's
     `STATE.md` `## Feedback (for retro)` section (distilled into `RETROSPECTIVE.md` at `aof:verify`).

     <build_terminator>
     **Run the story's tests on the suites you choose.** Read the file named in
     `work.test.instructions` before running anything. Choose the suites
     from those instructions and the changed files, then run `aof test <suite>… --reason "<why these suites>"`.
     Use `aof test --suggest` to check importers and path mentions; it cannot see paths built from fragments
     or source-to-source reach through the application assembly. State any deliberate exclusions by
     suite name in the recorded reason. After a fix, check what the fix changed with `aof test --failed`.
     Never run `aof test --all` in story work: the whole tree is the regression gate's.

     A `test-fix-stopped` refusal is a hand-over: record a blocker in the item's `STATE.md`, or in a
     driven session use the loop's question to the operator, and stop. Do not start another automatic
     fix chain. A failure `aof test` labels pre-existing is recorded by case name under
     `## Feedback (for retro)` in `STATE.md`; it is not the story's to fix.

     **Each run leaves a record, and a repeat on unchanged content is answered from it.** Asking again
     with nothing changed launches nothing: the summary line says `answered from the run of
     <instant>`, and that answer is the evidence — written by the command from the run it made, never
     by the party being checked. It is not a cache to distrust; change the code and the next ask runs
     again. Only a suspected flake earns `--fresh`, which runs anyway: say in the report that the run
     was a deliberate repeat to chase that flake, as its record does.

     **The build stops at one of two terminators, and it says which one it stopped at.**

     *Success — the build is done and hands on.* Every task's `@executable` scenarios/rows are green,
     typecheck and lint are clean, and the fitness functions pass. All three legs, never just the
     first: a green scenario over a tree that does not typecheck is not a built story.

     *Failure to progress — the build has stopped converging and hands back.* Count the failing
     scenarios at the end of every round. A round that reduces the count clears the no-progress
     record; a round that leaves the count the same or higher records one more no-progress round.
     Reaching **2 consecutive no-progress rounds** — `work.loop.buildNoProgressRounds`, the bound's
     one home in `packages/contracts/src/loop-bounds.mjs` — stops the build. The first round has no predecessor and so
     is never a no-progress round. This is a failure-to-progress bound rather than an iteration
     count, which is the stronger condition and needs no arbitrary N: a build that is still reducing
     the count is never stopped, and a build that has stopped reducing it is never ground at.

     Success is checked first, so a round that reaches zero failing scenarios hands on however many
     no-progress rounds stand against it.

     On reaching the bound, **stop and hand back**: report the round count and the failing scenarios
     by name, and name the bound that stopped it so the operator can raise it. Do not start another
     round, do not hand on to the gate ladder or the review lanes, and never print the accept
     hand-off.
     </build_terminator>

     **The recalls are this session's, not a helper's**: they are written to the record, and the
     record has one writer. `actor` stays `developer` in the observation — it names the build edge.
     **Recall prior gotchas first.** Before building, run (unconditionally — memory may
     be off) `aof memory recall "<milestone domain / story keywords>" --kind near-miss --block` and
     consider the surfaced gotchas, recording at `aof:verify` (in `VERIFICATION.md`) any that shaped the
     build. An **empty block means nothing to surface** (memory may be off) — proceed unchanged.
     **Keep the result; capture it once, when the build decision is made.** Retain
     the recall's actual result unchanged — the exact query text and, for every returned line, its
     `item`, `id` and `recordType` (a lesson kind such as `near-miss` means `lesson`; any other word,
     such as `adr`, is the record type itself) — and never re-run the recall to rebuild it. At the
     build's terminator, having decided what the surfaced gotchas changed, write the observation
     to a scratch file outside every work folder: `id` (a fresh UUID minted once for this recall — a
     retry reuses it and `at`), `at` (the ISO instant of the recall), `edge` `continue-developer`,
     `actor` `developer`, `query` (verbatim), `scope` `{"kind":"near-miss"}` and `records` — one
     `{item, id, recordType, verdict}` per returned line, each with an explicit verdict `honoured`,
     `departed` or `irrelevant`, never a default. Submit it ONCE on the story:
     `aof memory record-recall <ref> --input <observation file>`. An empty block is still
     submitted, as `"records": []` — no verdict and no extra retrieval is invented.
     **Recall the prior attempt on a retry (attempt 2 or later).** When this build is the story's
     attempt 2 or later — its minted run's `attempt` is 2 or more — refresh the
     index and recall the story's whole delivery history BEFORE any implementation: first
     `aof memory ingest`, then `aof memory recall "" --item <ref> --area delivery --all --json`.
     No stage filter is added: it would hide the verify findings. Attempt 1 has no episodic edge, so
     a first attempt skips this block entirely. From the actual result, identify the prior attempt —
     the run this run's `retryOf` names, otherwise the latest terminal earlier attempt — and, before
     the first code change, acknowledge it in the build record (the milestone `STATE.md`
     `## Notes & decisions in flight` entry for this attempt): name that run, its `failureReason`,
     and every finding the recall returned for the story. When memory is off, or the recall returns no
     prior run, say the prior attempt's evidence is unavailable — never invent an acknowledgement of a
     failure no record shows. **Keep the result; capture it once, when the build decision is made.**
     Retain the recall's actual result unchanged — the exact query text and, for every returned
     record, its `item`, `id` and `recordType` — and never re-run the recall to rebuild it. At the
     build's terminator, write the observation to a scratch file outside every work folder: `id` (a
     fresh UUID minted once for this recall — a retry reuses it and `at`), `at` (the ISO instant of
     the recall), `edge` `continue-episodic`, `actor` `developer`, `query` (verbatim, `""`),
     `scope` `{"item":"<ref>","area":"delivery"}` and `records` — one `{item, id, recordType,
     verdict}` per returned record, each with an explicit verdict `honoured`, `departed` or
     `irrelevant`, never a default. Submit it ONCE on the story:
     `aof memory record-recall <ref> --input <episodic observation file>`. An empty block is still
     submitted, as `"records": []` — no verdict and no extra retrieval is invented. This edge is in
     addition to the near-miss recall above, which is unchanged.
  4. **Gate** — the free deterministic ladder, walked BEFORE any review lens starts.

     <gate_ladder>
     Walk the rungs the loop shell's `invokeGateLadder` (`packages/work-loop/src/commands/loop.mjs`) walks, in its
     order, each scoped to **the driven item's own ref — never to its parent**:

     1. `aof work validate <ref>` — if it answers with findings, **stop here**: the second rung is
        not walked and no review starts.
     2. `aof work doctor <ref>` — walked only on a clean first rung. Only its admitted findings
        count, and an admitted finding is a red rung like any other.

     **Only when both rungs answer clean may any review lens start.**

     **A rung that exits non-zero is a red rung**, never a clean one — report the rung, the ref and
     the error and stop, exactly as `<progress_tracking>` says of every work verb. A crashed gate
     followed by three review lenses is the failure this step exists to refuse.

     **A red gate is its own outcome, never a review verdict.** Name the rung that answered and the
     findings it returned; print no review verdict, do not print the accept hand-off, and do not move
     the item to `in-review`. Fix what it named, then **walk the ladder again from its first rung** —
     a fixed rung is re-gated, never assumed green.

     **The ladder re-runs after every fix round too**, before any re-review is admitted, and **a red
     ladder after a fix round does not consume a review round**: the round counter advances on review
     rounds, and a red gate means the fix is not finished — return to fix, start no review.

     These two rungs cost seconds and the lenses below cost tens of minutes. Running them in the other
     order is how three reviewers get paid to rediscover one red the gate already knew about.
     </gate_ladder>
  5. **Review** — the **structural** lens + the **behavioural** lens + an automated craft pass,
     always; the **design** lens (design conformance) when the story has UI; and the **security** or
     **compliance** lens when the item's milestone carries a `SECURITY.md` or a `COMPLIANCE.md`.
     Apply confirmed fixes.

     **Every lens reports against `.aof/guides/reporting-bar.md`** — read it before the first lens —
     and each lens is its own file beside it: `structural-review.md`, `behavioural-review.md`,
     `design.md`, `security.md`, `compliance.md`. A lens is performed by reading its file and judging
     the change against it.

     **Who performs a lens.** In orchestrated mode, prefer handing each lens to its own read-only
     `aof-judge` helper (`.aof/guides/delegation.md`): the value of a separate reviewer is that it
     did not write the code and cannot be talked into liking it, and a judge that cannot edit keeps
     the judgement apart from the fix. **In solo mode you perform each lens yourself in this session,
     in turn, and record the same verdicts — start no helper.** Be aware of what that costs, and
     judge against the contract and the ADRs, not against your own build. Either way the verdicts
     and the fixes are recorded by this session.

     <review_lanes>
     **Lenses handed to helpers start together, and you wait for all of them, rather than starting
     the next after the previous returns.** The lenses are independent over one diff; nothing in this
     step reads another lens's output, so a lens that waits on a prior lens's return buys nothing and
     costs its whole duration. Measured in milestone 71: the structural review ran at 1.00×
     concurrency for a serial-chain cost of 30m46s and the behavioural review for 32m01s — over an
     hour of pure serialisation in one milestone, on a step one sentence would have parallelised.

     **The set is the story's own shape:** structural, behavioural and the automated craft pass
     always; design as a fourth when the story has UI, and not otherwise; security or compliance when
     its milestone carries that document. **No lens is dropped because the story is small or the
     mode is solo.**

     **Stagger the starts by a handful of seconds** so the first warms the shared prompt prefix the
     rest read. That interval is prose and stays prose — deliberately neither a config key nor a
     `work.loop.*` bound.

     **No lens reads another lens's verdict or findings.** Merge the findings only once all of them
     have returned, and a lens that returns findings never cancels the lenses still running — a
     Blocker from one lens is not a reason to discard a pass already paid for.

     **Concurrency stays inside the dispatch bound.** Never run more helpers at once than the `bound`
     `aof work dispatch --list --json` reports, and start the remainder as earlier ones return.

     **A lens that needs a command is run where a shell is.** `aof-judge` is read-only: this session
     runs the story's suites and hands the judge the recorded result. Read the file named in
     `work.test.instructions` before running anything and choose suites with
     `aof test <suite>… --reason "<why these suites>"`. After a fix use `aof test --failed`; leave the
     whole tree to the regression gate. An unchanged covering run is answered from its record: that
     answer is evidence, not a reason to run again.

     **The structural lens checks the choice of suites.** Compare the story's recorded runs and reasons
     with `aof test --suggest` for the story's changed files. Raise a finding for each suite that imports
     or names a changed file, appears in no recorded run, and is named by no recorded reason as
     deliberately left out. A stated exclusion is accepted. Report the actual suites run; a story's green
     does not accept a milestone and does not call for a whole-tree run here.

     **The structural lens is ranked by blast radius first.** Before it judges, ground the review in
     the codebase graph as `structural-review.md` describes (`aof graph build .`, then
     `aof graph impact <the changed files>`), and judge the most-depended-on files first. The
     ranking is advisory and never a gate; an unavailable graph means the review runs unranked.
     </review_lanes>

     Hand every lens only the task `.feature` files (criteria), the build diff, and the story's
     `reads:` set. Do not preload the milestone body, `STATE.md`, or design/ADR prose outside the
     declared entries. Each lens follows the same `<read_depth>` contract as the build.

     <review_rounds>
     Review runs one round by default — `work.loop.reviewRounds`, whose one home is
     `packages/contracts/src/loop-bounds.mjs`. Apply confirmed Blocker fixes from that round, then proceed to the
     Review gate. A second round runs only when round one leaves at least one **Blocker** (breaks
     correctness or violates the locked contract). Important findings and Nits do not earn another
     round: record them in the milestone feedback/findings path or hand them back as a story shape,
     so they remain named work rather than being silently dropped.

     Before round two, reproduce every outstanding Blocker against actual code, deduplicate the
     lens reports, and discard any claim that cannot be verified. Three rounds is the hard cap,
     the `MAX_REVIEW_ROUNDS` clamp on `work.loop.reviewRounds`. On reaching round three, stop and
     hand back with every outstanding Blocker named; never start a fourth round.

     **The gate ladder of step 4 runs again before every re-review**, and a red ladder after a fix
     round does not consume a round — the counter advances on review rounds, not on gate walks.
     </review_rounds>

     <delta_review>
     **A granted second round re-reviews the DELTA it was granted for, never the whole story again.**
     Round one's cost is the price of judging the build; round two's is the price of judging a fix
     that touched a handful of lines, and those are not the same number.

     **Re-run only the lens or lenses that raised a surviving Blocker.** Every other lens is left
     with its round-one verdict standing: a lens that reported clean in round one is not run
     again, and that clean verdict is the answer of record. If no Blocker survived reproduction,
     nothing is re-run at all.

     **Hand each re-run lens exactly three things** — the fix diff, the Blockers that lens itself
     raised, and the contract clauses those Blockers cite. Not another lens's Blockers, not another
     lens's round-one verdict, not the round-one findings below Blocker, and not the story's whole
     `reads:` set: the lens is judging a fix, not re-judging a story.

     **The design lane re-renders only the surfaces a surviving design-gap Blocker NAMED** — that
     surface, or those surfaces, and no other. A design-gap claim that names no surface names nothing
     to re-render, and re-renders nothing.

     **One deduplicated Blocker re-runs exactly ONE lens**, chosen by the claim's class: a
     `production-defect` is the structural lens's, a `locked-contract-violation` is the behavioural
     lens's, a design gap is the design lens's, and where the class is ambiguous it is the lens whose
     report survived reproduction. Two lenses reporting one defect is one claim, and re-running both
     raisers for it is the duplicated effort this bound exists to remove.

     **The delta is named by the reproduce-and-deduplicate step above, never guessed at.** Reproduce
     every outstanding Blocker against actual code first, deduplicate the overlapping lens reports,
     and discard any claim that cannot be reproduced — a discarded claim earns its lens no re-run.
     </delta_review>

     <finding_triage>
     **At the CLOSE of the review pass — once, never inside a round** — every surviving non-Blocker
     finding is routed, so that capping the rounds SCHEDULES the remaining work instead of dropping
     it. **When at least one such finding survives, read `.aof/guides/finding-triage.md` and route
     each through its five ordered questions.** The close creates NO item, allocates no finding id
     and prints no `@finding-<id>` tag. A close with nothing surviving routes nothing, creates
     nothing, and says so.
     </finding_triage>

     <stall_detection>
     Record the round number and Blocker count at the end of every round. From round two onward, if
     the count is not strictly lower than the previous round, stop immediately and report:
     `Round N: <count> Blockers, unchanged from round N-1. Stopping.` Name each outstanding finding
     as `file:line` plus its input → state → outcome failure mode, then offer the operator exactly:
     force-proceed to the gate · provide guidance · abandon and re-refine.
     </stall_detection>

     **Design conformance (when the story has UI).** Catch design-gaps here, at build — far cheaper
     than at the `aof:verify` gate or a cross-milestone UAT. Read `.aof/guides/design-conformance.md`
     and follow it: resolve renderability first, render each DESIGN surface at its breakpoints, hand
     the screenshots and the baseline to a judge, and take the `CONFORMS` / `GAPS` / `INCONCLUSIVE`
     verdict. Never read the component code and call it a verdict.
  6. **Mark it reviewed**, and close the run this lane minted — `aof work status <ref> in-review`
     once every `@executable` scenario is green, the gate ladder answers clean, and the review lanes'
     confirmed fixes are applied, then `aof work run-complete <ref> --outcome done`. A phase that
     returns without completing its run turns the `duplicate-run` guard from a backstop into a wall
     for the next phase on that story. That is this command's terminus: `done` belongs to
     `aof:verify`, and the lifecycle refuses it from here anyway.
     **A required security review is recorded now, not at acceptance.** When the story's plan or its
     milestone's (`execution/plan.json`) requires `security-review`, close the build's run, then run
     `aof work drive review <ref> --lens security` in the checkout that holds the build, before another
     story changes its files. Your own security lens records nothing acceptance reads. A Blocker goes back
     as a fix under a new `build` run, reviewed again the same way. Under a driving shell the run is still
     open: the loop runs this review itself, and a lone `aof work drive build` names it in the hand-back.
     **Under a driving shell** (`aof work loop` / `aof work drive` / the mesh worker — the session
     carries `AOF_RUN_ID`), both verbs answer "driven by the shell … nothing written" and exit 0:
     the shell minted this run before the session and settles it when the session ends. That
     answer is success — never retry it, never reach for `--run`, never settle the run by hand.
     **Under a loop with code review on** (the session carries `AOF_LOOP_CODE_REVIEW=1`), leave the
     story `in-progress`: do not run `aof work status <ref> in-review`. The loop sends the change to
     an independent code review in a session of its own, returns any reproduced Blocker to build
     as a fix, and moves the story to `in-review` itself once a pass is clean. Your own review lenses
     still run, and their confirmed fixes are still applied; only the status move is the loop's.
- **task** — build that single task to green, then review.
</process>

<progress_tracking>
Status is the source of truth, and **`aof work status` is its one writer** — never hand-edit a
`status:` line. The verb checks the move against `ITEM_STATUS_EDGES` (`packages/work/src/lifecycle.mjs`),
which is the one copy of the lifecycle — do not redraw it here. A story's usual walk is
`not-started → in-progress → in-review → done`, but **`in-progress → done` is equally legal**, and
it is the path a milestone, `uat` session, `spike` and `chore` actually take: none of them is ever
authored `in-review`, so requiring that hop would refuse acceptance for every driver type except a
story. (`blocked` is reachable from any of them and rolls back to `in-progress`/`not-started`;
`done` is terminal.) `verify.md` states the acceptance half in the same terms. The verb refuses an
illegal move with the legal moves named, stamps `updated:`, and publishes the change to the board
and the fleet. A hand edit does none of that, and stays invisible until something else happens to
republish. (This session remains the single writer of milestone SPEC/STATE **prose** — never a helper.)

- **Task** — done when its `@executable` feature is green. Tick its box in the parent `STORY.md` `## Tasks`.
- **Story** — `aof work run-start <ref> --brief '{"phase":"build"}' --json` when the build starts (step 2 above), whose reactor
  makes the `in-progress` move; then `aof work status <ref> in-review` once built, gated and reviewed,
  and `aof work run-complete <ref> --outcome done` to close the run (step 6). `in-review` takes no skip flag:
  the move runs the contract ratchet against the snapshot that `run-start` pinned, so a `ratchet-…` refusal is
  an expected outcome, not a surprise. It means the build shrank or weakened its own contract — restore the
  scenario or test it names, or cite the ADR that authorises the change, and move it again. A story's
  `in-progress → done` runs the same gate. `--base` and `--base-reason` are the operator's, never a way past a
  refusal. When the story's owner moved tasks out of it, stop and give them this to run in their own terminal, since
  only they can approve it: `aof work rescope <ref> --to <where> --reason "<why>"`.
  `done` is set later, at `aof:verify`.
- **Milestone** — `aof work run-start <NN> --brief '{"phase":"build"}' --json` **once, by the session walking the milestone, in its
  own checkout before any fan-out**, closed by `aof work run-complete <NN> --outcome done` at the walk's end (the
  walk above); no lane mints it, and a span mints none at all. Record notable events in `STATE.md`.
- **Driven session** — when a shell owns this session's run (`AOF_RUN_ID` is set), `run-start` and
  `run-complete` for THAT item are answered, not performed: the shell settles its own run from what
  it observed. The reply names it; treat it as done. Runs for OTHER items (a milestone walk's
  per-story mints) are unaffected.
- `aof work status <ref>` with NO target is the read: it reports the current status and the item's
  legal next moves. Ask it rather than guessing — a wrong move is refused and writes nothing.
- Finding the item already started is the COMMON case, not the exception, and no prompt here writes
  that move. **Two** mechanisms make it: the **phase door** (`STARTING_PHASES`,
  `packages/work/src/commands/continue.mjs`) on any local `build`/`refine` act — which is why
  `aof:refine <story-ref>` starts the story it refines — and the **`run.started` reactor**
  (`packages/work/src/effects.mjs`) on every run mint, which is how the mints above, `aof work run-retry` and a
  worker's dispatch all start theirs. A re-entered lane arrives the same way. Both are bounded to the
  same starting edge, so a repeat is reported as not applicable and changes nothing — which is what
  makes the mint safe to run unconditionally at the top of a lane.
- **A non-zero exit from a work verb is a stop signal, always.** `--if-applicable` narrows exactly one
  code on exactly one move; `ref-not-found`, `invalid-status`, `record-doc-unusable` and the
  no-local-checkout refusal all still fail, and each means the item is not what this prompt believes
  it is. Read the refusal — never step past it.
- **A propagation warning is also a stop signal for closing that lane.** The local status write did
  land, but the shared scheduler has not observed it yet. Do not merge-and-clean through a
  `propagationWarnings` result or a rendered `warning: global work propagation ...` line. Keep the
  lane, report the warning, and retry cleanup after the projection store recovers; cleanup itself
  retries the durable consequence and refuses while it is still owed. This applies even though the
  status verb exits zero: failure isolation preserves the local write, not permission to discard its
  convergence evidence.
- Bump `updated:` on every other record you touch by hand — the status verb stamps its own.
</progress_tracking>

<output>
Report what landed, each task's green-status, and the review verdicts. Explain why you delegated
or worked inline. Say what you did yourself and give the tier and assignment of each helper
that actually ran. Implementation help never counts as independent review. Then name
which outcome this was, and the command that follows it. Never print the accept hand-off after a stop:

- **walked to the Review gate** — every member built and reviewed. Next: `aof:verify <ref>`.
- **stopped: `<ref>` unrefined** — its contract is not authored/tagged. Next: `aof:refine <ref>`.
- **stopped: blocked on `<waitingOn>`** — `aof work next` answered `blocked`. Next: finish what it
  names, then re-run `aof:build <ref>`.
- **stopped: the gate is red** — name the rung that answered and its findings (or its error), and
  say that no review ran. Next: fix what the rung named, then re-run `aof:build <ref>`,
  which walks the ladder again from its first rung.
- **stopped: the build stopped progressing** — report the round count, the failing scenarios by name,
  and `work.loop.buildNoProgressRounds` as the bound that stopped it. Never print the accept hand-off.
- **stopped: review stalled/capped** — report the round counts and outstanding Blockers, then wait for
  the operator's force-proceed / guidance / re-refine decision. Never print the accept hand-off.
</output>
