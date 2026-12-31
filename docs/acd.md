---
title: "ACD – Agent-Centric Delivery"
permalink: /acd/
---
<!--
  docs/acd.md – the ACD page (authored). Part of the committed shell; the first link on the landing
  page. Describes the delivery model aof implements, in prose, for a reader deciding whether to
  use it. Commands named here are real routes; keep them so.
-->

# ACD – Agent-Centric Delivery

`aof work` keeps each milestone's contract and evidence in the repository. Choose **spec**
for a change you can verify against a short list of observable results. Choose
**acceptance-criteria** for stories with Gherkin scenarios or dedicated security or
compliance documents. Both methods can share a stream and run autonomously.

New projects set `work.delivery` to `"spec"` in `.aof/aof.config.json`. An existing project
without that key keeps acceptance criteria. An explicit `--delivery` overrides the default
where policy allows. AOF records the resolved method in `SPEC.md` frontmatter at creation,
even in the backlog. Promotion, resume and changes to the default preserve that choice.
Older milestones without a `delivery` field keep acceptance criteria.

## Spec walkthrough

In Claude Code, enter `/aof:add-milestone Export visible rows --delivery spec --in-stream`.
In Codex, use `$aof-add-milestone Export visible rows --delivery spec --in-stream`.
Use the returned number for `<ref>`. Agree on objective and scope in `SPEC.md`, then give
each result a stable ID and a way to check it. Use the exact case name for a test.

```markdown
## Acceptance

- [order] agent | CSV rows follow the visible sort order.
- [headers] test export/empty | An empty table yields only the column headers.
- [display] human | The operator confirms the preview is readable.
```

Run `aof work assess <ref>` and then `aof work start <ref>`. The plan in
`execution/plan.json` takes the milestone directly through build and verification.
Follow the latest checkpoint and any blockers in `STATE.md`. The session records
material choices and assumptions in `DECISIONS.md` from the first such choice.
You can inspect the method and decision summary with `aof work find <ref> --json`.

Draft `OUTCOME.md` and checkpoint `STATE.md` before gathering evidence. When a human
check is required, finish both before the approval question and keep them unchanged
through verification. Edits require fresh approval. The outcome states what
the product now does and includes any remaining assumptions, gaps and reusable lessons.
Keep scratch files outside the checkout. Edits to the tested revision can invalidate checks.

| Check | How AOF gets the evidence |
|---|---|
| Test | Run `aof test <suite> --item <ref> --reason "check empty export"` with the suite containing `export/empty`. AOF saves case results in `execution/evidence/tests/`. |
| Agent | Compare the exported rows to a descending table. In the active verification run, submit the actual observation with `aof work status <ref> --run <verify-id> --observe <file>`. |
| Human | The loop pauses before verification, even in autonomous mode. Inspect the preview, answer the pending question with `aof work answer <ref> "Approve"` or `"Reject"` and resume. |

For a table showing 19 then 7 and a matching export, the observation file would contain
this JSON array.

```json
[{"id":"order","procedure":"Compare CSV to visible rows sorted descending","observed":"19, 7","verdict":"pass"}]
```

Inspect `aof work status <ref> --evidence --json` while the milestone is open. A CSV
showing 7 then 19 fails the order check. Record the failure, correct the export and
collect fresh evidence. A written claim cannot replace a missing check or approval.

Once all checks, required reviews and the separate regression gate pass,
`aof work status <ref> done` writes sign-off in `SPEC.md` and publishes `OUTCOME.md`
with a matching receipt. Retry the command if publication was interrupted. The receipt
keeps an unfinished draft out of memory. Spec needs no story tree, task features,
separate `PLAN.md`, `VERIFICATION.md` or `RETROSPECTIVE.md`. Run records and original
feedback remain available.

## When the requirements change

For a new milestone, use `--delivery acd` in the creation command to select
`acceptance-criteria`. Before execution you can reselect either method with
`aof work assess <ref> --delivery spec` or `--delivery acd` where policy permits.
After execution starts you can still escalate a spec. Run `aof work assess <ref> --delivery acd`
to record a checkpoint in `STATE.md` and a reason in `DECISIONS.md`. Refine the same milestone into stories.
Preserve work, decisions, feedback, evidence and outstanding checks. Verify the new
scenarios before acceptance. Completed milestones stay unchanged.

A confirmed requirement for scenarios, `SECURITY.md` or `COMPLIANCE.md` takes
precedence over a preference for spec. A review alone can stay on the spec plan.
If the requirement is unclear, pause the affected work for clarification.

## Acceptance-criteria delivery

**A milestone groups stories; a story groups tasks.** Each is a self-contained folder with a record
document and a frontmatter `status`. Three lighter item types sit beside them: a **chore**
(housekeeping with a ticked checklist as its deliverable), a **spike** (an investigation whose
deliverable is a recorded finding), and a **uat session** (a cross-milestone human acceptance gate).

```txt
wiki/work/125_story_the-loop-graph-gets-a-published-face/
  STORY.md            # the user story, the contract's reads:/files: declaration, status
  PLAN.md             # the build brief – advisory, never the contract
  tasks/00_….feature  # the acceptance criteria: Gherkin scenarios, one file per task
  VERIFICATION.md     # evidence, findings, sign-off, the accept decision
  RETROSPECTIVE.md    # what building it taught
  OUTCOME.md          # what the system now is, stated as product state
```

The **story is the unit of independence**: its boundary follows real coupling so stories build in
parallel, and a `depends:` graph orders what cannot. `aof work next` walks that graph.

## The contract is a `.feature`

A task's acceptance criteria are Gherkin scenarios. Every scenario carries exactly one
verification tag, and the tag decides who proves it:

| tag | proven by |
|---|---|
| `@executable` | an automated test, green in the suite |
| `@manual` | an agent running a procedure and recording the evidence |
| `@uat` | a human, at accept – the only point a person is pulled in |

The **litmus**: a scenario states observable behaviour, never implementation or visual fidelity.
A `Then` that reads like a design assertion is flagged; design is judged from a rendered
screenshot against `DESIGN.md`, not asserted in a feature. A delivered `.feature` is never edited
– a new rule lands in a new item's contract.

## The acceptance-criteria lifecycle

Three commands carry an item through, and each is a slash command in Claude Code
(`/aof:refine`, `/aof:build`, `/aof:verify`) or a Codex skill:

1. **Refine** – a milestone is broken into independent stories; a story's tasks are authored by the
   **Three Amigos**: the product owner writes the scenarios, QA the example tables, the developer
   the feasibility check. Architecture decisions land as numbered ADRs with **fitness functions**
   (`FF-NN`) – tests that make a structural rule fail when it is broken. Design and research
   records appear only when the item needs them.
2. **Continue** – the developer builds each task to green against the locked contract, then a
   structural review (architect) and a behavioural review (QA) run and their findings are fixed in
   the same round. The item ends `in-review`. To write the code yourself, `/aof:manual <ref>`
   hands the operator a guide instead – the scenarios still red, the contract, the files that matter
   and why, the tests to turn green and an order to take the tasks in – and builds nothing. Then
   `/aof:review <ref>` reviews the operator's build before `/aof:verify`: the same gate and review
   lanes, every finding handed back, no code touched. To be taught while you write it, `/aof:teach <ref>`
   (Claude Code only) opens by saying what you own and what AOF writes, then helps without ever
   writing your code, and hands back to `/aof:review <ref>` in the same way.
3. **Verify** – the `@executable` suite and fitness functions run; `@manual` procedures are run and
   recorded; a human is brought in for `@uat` alone. Findings are triaged as blocker or not, the
   validate gate must pass, and `aof work status <ref> done` accepts. At the same moment the
   retrospective is written, `OUTCOME.md` states what is now true, and both are ingested into
   memory for the next item's refine.

Each item also carries a **plan**: `execution/plan.json`, the steps it will run. `aof work assess <ref>`
writes it from facts it reads without a model – the item's type, its milestone's `SECURITY.md`, its
tagged scenarios and the code-review setting – so a security pass or a benchmark is on record before
anything runs. `/aof:assess <ref>` then adds the steps only the item's decisions reveal, each with
its reason, and draws the plan; a model only ever adds. Refine re-assesses at its close, and
`aof work controls check` refuses a plan that is malformed or unsafe.

`aof work start <ref|range>` is the one verb that begins work on the loop: it assesses an item that has no plan, runs
`/aof:assess` only when judgement is needed, then runs the plan on the loop (`--dry-run` shows the plan
and starts nothing). A range `NN-MM` gets a range plan: members `depends` leaves independent and graph
impact finds uncoupled run in parallel lanes, unknown coupling runs in sequence, a spike is followed by a
Go/No-go decision, and `--joint-gate` holds the whole set for one approval before any member is
verified. The accept door refuses an item until every step its plan requires has a passing record.
Every step is a verb you can run by hand, and the loop runs the same verbs: `aof work drive review
<story> --lens security` (`--since <commit>` when no recorded build names the change, or the recorded
change is stale), `aof work benchmark <ref>` and `aof work approve <ref>`. A story with no plan of its own owes the story steps its milestone's plan
requires, whether the loop built it or you did.
`/aof:start <ref>` completes one item in the session you are already in. It sets a session goal that the item is
accepted, then runs `/aof:refine`, `/aof:build` and `/aof:verify` itself, handing the work to subagents, and
launches no loop. When the session has no goal tool it gives you the `/goal` line to paste, and works on without one.
When you ask a session to verify an item, it runs `/aof:verify`. If the plan wants your approval before verify,
your request is that approval, and the session records it once the checks pass. A session a loop started is
refused (`approve-operator`), and a judgement only you can make is asked as a question.
Once a story's build has started, a task that leaves the story is refused at review, because a build that deleted it
looks the same. When you moved it yourself, approve that once in your own terminal: `aof work rescope <ref> --to
<where> --reason "<why>"`. It shows what is leaving and asks you to type the story's ref. Moving the story with `--base` instead asks for the same approval. An agent's session
is refused both.
`/aof:generate-goal <ref>` prints a line that sets the goal and starts the work together. The
accept door reads the same evidence either way: a spec milestone's build, verify and approval count
when they are recorded by hand (`aof work run-start <ref> --brief '{"phase":"verify"}'`, `aof work approve <ref>`)
exactly as they do from the loop.

`aof work stop [<ref>]` stops what was started (the first request drains, a second cancels the session in
flight) and `aof work resume [<ref>]` picks it back up, an item or a range; `aof work run-retry` is the one
command that re-creates a failed run's lineage, and with no ref it lists what is waiting to come back.

Statuses move `not-started → in-progress → in-review → done` (or `blocked`), and only the status
verb moves them – the transition is checked against the lifecycle, stamped, and published to the
board.

## The team

The commands spawn a team of scoped subagents: `aof-product-owner`, `aof-architect`,
`aof-developer`, `aof-qa`, `aof-designer`, `aof-researcher`, and the conditional `aof-security` and
`aof-compliance`. Each can read and write only what its role owns; the record documents are
authored by the governing session, never by a subagent.

## The gates

- `aof work validate` – the stream is well-formed: every item's record, contract, tags and
  `depends:` edges resolve. Refuses to accept a red stream.
- `aof work doctor` – health: unresolved controls, over-budget documents, register duplicates,
  drift between a record and its folder.
- `aof work audit <NN> --strict` reruns each cited fitness control. Milestone acceptance runs
  the same scoped audit. When `work.test` is configured, its `selectArgs` must include `{file}`.
  The runner must identify the suite in TAP output through a `# file <path> <seconds> <count>`
  marker or a flat `<path> > <case>` title. A workspace-relative path must uniquely identify
  the cited suite. Skipped, incomplete or unidentifiable results cannot confirm a control.
  Projects without `work.test` retain the built-in driver for exported test arrays.
- `aof work regression-gate <NN>` – a milestone is accepted only after the whole suite ran on a
  clean checkout and the run is recorded; story-scoped greens are never enough. The gate runs
  `work.test.gate` when the project declares one (this repository declares its sharded runner),
  else `work.test`. `--serial` runs `work.test` instead, and `--jobs N` sets the gate program's
  worker count; neither narrows what runs. Each row records how the run ran and its wall time, logs
  any case that failed under load but passed alone as `not isolated`, and notes an overrun of
  `budgetMinutes` without turning a green row red.
- The **drift checks** – a generated document (the loop graph, a changelog) is regenerated by a
  test and compared byte for byte, so it cannot outlive what it describes.

## The loops

Since milestone 53 the lifecycle runs as declared **control loops** – build-to-green, review → fix
→ re-review, verify → triage → accept, the plan cascade – each a registry record naming its
reference, measurement, actuator, cadence and ceiling. `aof work loop <ref|NN-MM>` drives an item or
a range through them in code, with the gates, retries and stop conditions enforced by the shell
rather than by prompt discipline. Pointed at a backlog slug, `aof work loop <backlog-slug>` promotes
the item first – through `aof work promote`, appended to the stream – and then loops at the number it
was given (a path to the item's folder, `wiki/work/backlog/milestone_x`, or its record doc names the
same item); a later `aof work resume` names that number, not the slug. `work.loop.refine` sets how it refines:
`per-story` (the default) drives one story's contract per refine session, and `whole_item` makes a
milestone's break-down drive `/aof:refine <ref> --all`, which authors every contract in one
session (`whole-item` is the older spelling and still works); `--refine per-story|whole_item`
overrides it for one run. Each phase's session runs on the
model and effort the operator names — `aof work loop <ref> --model sonnet:high --model refine=opus:xhigh
--model verify=fable:high` — where a value with no `PHASE=` applies to every phase and a phased one
overrides it; `--thinking [PHASE=]LEVEL` sets the effort alone. The run record says which model ran
which phase, and an `aof work resume` reruns on those choices unless new ones are given. A halt about the
loop's own bookkeeping – a lane that will not merge home or will not reopen (`lane-open-failed`,
`lane-merge-refused`, `lane-merge-conflict`) – is handed to a fresh session typed `/aof:repair`,
which diagnoses the cause from the hand-over the loop wrote and fixes only that; a repair that ends
done resumes the loop by itself, on the choices it started with, and one that does not stops the loop
for the operator with the repair run named. Each halt gets one repair. Every other stop still ends
the loop as before, and `--no-repair` (or `work.loop.repair: false`) turns the hand-over off. [The loop graph]({{ '/loops/' | relative_url }}) is that registry,
rendered.

## Starting

```sh
aof work init --runtime claude   # render the commands, agents and templates into the repo
aof work validate                # the stream is well-formed
aof work next                    # the next item the depends graph allows
```

Use `/aof:add-milestone` to frame the work. For an agreed spec, go straight to
`/aof:build` and `/aof:verify`. For acceptance criteria, run `/aof:refine` first.
`aof work start <ref>` runs the assessed plan for either method. To have
the session you are in do the whole item, use `/aof:start <ref>`.
