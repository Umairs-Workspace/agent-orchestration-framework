---
aof-generated: true
description: Assess a work item — run the mechanical assessment, add the steps only its decisions reveal (each with its reason), and draw the plan into its execution/ folder. Replaces aof:loop-diagram.
argument-hint: "<ref|range> [--decide <spike>] [--autonomous]"
aof-invocation: /aof:assess
aof-runtime: claude
---

Resolve each selected owner with `aof work find <ref> --json`. Use the milestone's recorded
delivery, ignoring today's project default. Stop on unavailable or invalid delivery.
For `delivery: spec` follow this route only, retaining runtime, permission and ownership rules.

Assess each spec owner directly with `aof work assess <ref>`. Read SPEC.md, STATE.md
and any DECISIONS.md. Preserve the assessed build and verify steps, dependencies,
reviews, controls and justified additions. Use the CLI plan in execution/ without
creating PLAN.md or requiring story contracts. Reassess after contract or decision edits.
A review alone keeps spec delivery. Clarify uncertain requirements. When scenarios or a
dedicated SECURITY.md or COMPLIANCE.md are mandatory, checkpoint work and run
`aof work assess <ref> --delivery acd` on the same owner. Preserve history and outstanding
checks. Follow the returned method before resuming. Never downgrade active work.

**Other work, including `acceptance-criteria` (alias `acd`) and legacy milestones**

<objective>
An item's plan names the steps it will run: `refine`, `build`, `verify`, and any step a signal or a
decision calls for, such as a security review or a benchmark. aof writes the mechanical half from
facts it can read without a model: the item's type, its milestone's `SECURITY.md`, its tagged
scenarios and the code-review setting. This command adds the judgement half. It reads the item's
decisions, adds the steps they call for, each with its reason, and draws the plan so the operator can
see the shape of the work at a glance.

aof owns the plan, its validation and the export. This session owns two things: deciding what the
item's decisions add, and drawing the diagram by following the instructions the plan answers. A model
only ever adds. It never removes a step, never weakens one, and never edits `execution/plan.json` by
hand. Nothing is spawned: no `claude -p`, no second session.
Reassess at Decide before contracts. A required decision-review step belongs between refine and build.
In DECISIONS.md use `- **Stage:** refine` for design choices, `- **Stage:** build` for
implementation choices and `- **Stage:** verify` for verification choices. A change to a
design choice needs a superseding refine decision even if discovered later.
</objective>

<config>
Parse "$ARGUMENTS": one work item ref (`NN`, `NN/MM`) or one range (`NN-MM`), an optional
**`--decide <spike>`** and an optional **`--autonomous`**.

**`--decide <spike>` is a different job (229/04 Q1).** `aof work start` runs it under `--autonomous`
when a range reaches the decision after a spike: should the item be built, now the spike has answered?
Do only this, then stop:
1. Read the spike's `SPIKE.md` `## Finding`, and the item's `SPEC.md` (or `STORY.md`). Nothing else is
   needed. A missing or empty Finding is not yours to fill: report it and stop, deciding nothing.
2. Decide **Go** (build the item) or **No-go** (leave it unstarted) from what the Finding says about
   the risk the spike de-risked.
3. Record the decision in the item's own `DECISIONS.md` (create it from
   `.aof/templates/work/milestone/DECISIONS.md` when it has none), as one entry whose heading asks
   exactly `Build <ref> after spike <spike>?` and whose `**Decision:**` line starts `Go` or `No-go`.
   `**Evidence:**` names `<spike> SPIKE.md#finding`, and `**Taken:**` names this run (`run $AOF_RUN_ID`).
   The range reads that entry and follows it; it moves no status and runs nothing itself.
</config>

<process>
1. **The mechanical half — the CLI.** Run `aof work assess <ref> --json` before reading any item
   document. It writes the item's plan to `execution/plan.json` and answers the plan and whether a
   model's judgement is still needed. Never re-derive a signal yourself: the answer is the record.

   - **A refusal from `assess`** (a non-zero exit) writes nothing. Report its code and message, and
     stop. `item-not-found` means no item has that ref. `phase-backlog-ref` means the item is still in
     the backlog: `aof work promote <ref>` first. `plan-invalid` means the written plan was edited by
     hand into something `aof work controls check` refuses: report it and stop.
   - **`"judgement": "not-needed"`** means there is nothing to add: the type resolves from signals
     alone, or the item's decisions have not changed since it was last assessed. Go on to draw (step 3).
   - **`"judgement": "needed"`** — go on to step 2.

2. **The judgement half — add, with a reason each.** Read the item's `SPEC.md` (or `STORY.md`), the
   ADRs in its milestone's `ARCHITECTURE.md`, and the files its stories declare they touch. Decide
   what the decisions call for that the plan does not already hold:
   - `security-review` when a decision changes authentication, authorisation, secrets, a trust
     boundary or anything an attacker reaches;
   - `benchmark` when a decision makes a performance claim the build must keep;
   - `irreversible` on a step whose effect cannot be undone (a data migration, a publish), together
     with an `approve` step whose `before` names it, so a person approves it first;
   - a step's `model`, `effort` or `runtime`, when one step needs a different session from the rest.

   Write the additions to a scratch file outside every work folder, as one JSON object:

   ```json
   {
     "add": [
       { "step": "security-review", "reason": "ADR-002 changes how the session token is signed" },
       { "step": "approve", "before": "build", "reason": "ADR-003 drops the legacy table" }
     ],
     "change": [
       { "step": "build", "irreversible": true }
     ]
   }
   ```

   `add` lists new steps; every one needs a `reason` that names the decision it comes from. `change`
   only widens a step already in the plan (`irreversible`, `model`, `effort`, `runtime`). Hand the
   file back with `aof work assess <ref> --add <file> --json`. The writer stores each addition with
   `"source": "model"` and refuses, writing nothing, an addition with no reason
   (`plan-step-unexplained`), a step outside the vocabulary (`plan-step-unknown`), an irreversible
   step with no approve before it (`plan-irreversible-unapproved`), and any change that would remove
   or weaken what the plan already holds (`plan-weakened`). On a refusal, correct the file and hand
   it back once. When the decisions call for nothing, hand back `{ "add": [] }`: that records that
   the judgement was made.

   Never edit `execution/plan.json` by hand. The writer is the only door.

3. **Draw — the CLI plans it.** Run `aof diagram plan <ref> plan --json`.
   - **`enabled: false`** (diagrams are off) or **`"available": false`** (the drawing engine is not
     installed; the answer's `fix` says how): the plan stays written and nothing is drawn. Report
     that, with the fix, and go to step 5.
   - **A refusal** (non-zero exit): report its code and message, and go to step 5.
   - Otherwise follow the answer's `instructions` exactly. They name the skill to read, carry the
     brief, and name `execution/plan.html` as the one file to write. Write nothing else, and do not
     export: aof does that next. Do not pause for confirmation while drawing.

4. **Export.** Run `aof diagram export <ref> plan --json`. It writes `execution/plan.png` beside the
   plan. When no PNG can be made it writes nothing and exits non-zero: report the answer's `png.code`
   and `png.fix`, and that `plan.html` is still there to open.

5. **Report.** Name the plan's steps in order, with the reason for every step beyond the default, and
   say which steps this session added. List the paths written. aof never commits `execution/`: leave
   the plan and its diagram for the operator to review and commit with the item.
</process>
