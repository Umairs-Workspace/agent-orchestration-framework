---
aof-generated: true
description: Refine a spec milestone in SPEC.md or break an acceptance-criteria milestone into stories and write task features. With --all, cover the full scope. With --autonomous, decide from evidence and ask only when blocked.
argument-hint: "<item ref — NN or slug> [--all] [--autonomous] [--solo | --orchestrated] [--thinking <level>]"
aof-invocation: /aof:refine
aof-runtime: claude
---

Resolve the exact scope with `aof work find <ref> --json`. Use the milestone's recorded
delivery, ignoring today's project default. Stop on unavailable or invalid delivery.

Before drafting an ADR, use the supplied project guidance once.
On direct entry or resume without a current brief, run
`aof guardrail brief <ref> --phase refine --json` for the individual item.
Recheck new boundaries with `--area <path> --decision "<phrase>"`. Record newly
discovered `areas` and `decisions` in the item's frontmatter during refinement.
For required peer evidence use `aof guardrail evidence <ref> --phase refine --input <file> --json`.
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

For either milestone method read `work.test.instructions` and keep the regression
strategy in SPEC.md under `## Testing`. Record the item's original base revision
before implementation. Preview provisional paths with
`aof test --suggest --item <ref> --base <revision> --intended <comma-separated-paths>`.
Treat suggestions as advisory. Review consumers, prior failures, mandatory checks,
unknown paths and cost. Keep full coverage for unbounded impact, an explicit full
mandate or `work.test.gate.allowTargeted: false`. Otherwise a reviewed targeted
plan needs `Regression: targeted`, `Rationale: ...` and a `- Suite: relative/path`
line for every required suite. Stories inherit the plan. No per-item TESTING.md.

Refine SPEC.md directly, even with `--all`. Settle objective, scope and dependencies.
Replace the placeholder under one `## Acceptance` with one line per observable promise.
Keep IDs unique and stable. Select the required verifier and use exact test case names.

- [order] agent | CSV rows follow the visible sort order.
- [headers] test export/empty | An empty table yields only column headers.
- [display] human | The operator confirms the preview is readable.

Keep the checkpoint and open questions in STATE.md. Create DECISIONS.md from its template
only on the first material choice or assumption, including autonomous work. Record stage,
evidence, reasoning and actual actor. Give assumptions a check and supersede corrected
choices without erasing history. Pause affected work for unresolved material questions.
Run `aof work assess <ref>` after edits. Stop before build. Skip breakdown, task features,
separate plan prose and sign-off. If scenarios or dedicated control documents become
mandatory, checkpoint and escalate on this ref with `aof work assess <ref> --delivery acd`.

**Other work, including `acceptance-criteria` (alias `acd`) and legacy milestones**

<objective>
Deepen a work item: break a milestone into **independent** stories (the doc-producing stage), or
author a story's task `.feature` files via Three Amigos.

**Decision checkpoint.** At Decide, before breakdown or any contract writer, and again before
each dependent contract, run `aof work drive decision-review <owner> --checkpoint <scope>`,
preserving `--all` and `--autonomous` when supplied. The owner is the milestone or standalone
story. Scope is the requested numeric ref or story span. Check the owner even on direct story entry.
Continue on off, deferred, covered, retained or skipped. A new choice requires another check.
On outstanding review stop before authoring tasks, including in autonomous mode. Inline review
cannot clear it. A driven turn yields to the loop. For interactive work close your refine run with
`aof work run-complete <ref> --outcome done`, repeat the checkpoint to save the remaining scope,
and hand back the reviewer, reason and `aof work drive decision-review <owner>`.
Show `aof work questions` and the displayed `aof work answer <owner> "<answer>"` for one pending
finding at a time. The operator alone may keep with a reason, return a choice or run
`aof work drive decision-review <owner> --skip-decision-review "<reason>"` for this revision.
After clearance re-enter refine for unfinished work, or use `aof work resume <scope>` for a paused loop.

A driven `--decide-only` turn ends immediately after Decide. With `--after-decide` continue
breakdown and unfinished contracts only. With `--revise-decisions <ids>` supersede only those
returned choices and yield for a fresh review. Preserve every delivered contract.

In DECISIONS.md use `- **Stage:** refine` for design choices, `- **Stage:** build` for
implementation choices and `- **Stage:** verify` for verification choices. A change to a
design choice needs a superseding refine decision even if discovered later.
</objective>

<config>
Read `.aof/aof.config.json` → `work.dir`, `work.agents`, `work.tags`. Parse `$ARGUMENTS` into the item
**ref** (`NN` / `NN/SS` / slug), optional **`--all`** and **`--autonomous`** flags, an optional **`--solo`** or
**`--orchestrated`** flag and an optional **`--thinking <level>`**. Resolve the ref by running `aof work find "<ref>" --json` (folder-name
lookup — never glob `**/*.md`).

**Step 0 — a BACKLOG ref is promoted first, here, before anything else.** When that `aof work find`
answers a row with `number: null`, the item is in the backlog: it has no number yet, and everything
this phase does afterwards is keyed by one — the run mint, every `aof work` call, the hand-back. Run
`aof work promote <slug> --json` and use the envelope's `created.ref` as THE ref for the rest of the
phase (ADR-003 §7, ADR-005 §3). The promotion APPENDS: a position is the operator's to name through
`aof:promote <slug> at <P>`, never this command's to choose. A promote REFUSAL IS A STOP — report it
and stop; `promote-depends-backlog` means the item's `depends:` names another backlog item, so the two
ways out are promoting that one first or dropping the entry. (`aof work refine <ref>` on the CLI
refuses a backlog ref outright as `phase-backlog-ref`, for the same reason this step is local: a mint
belongs where the operator is and is never dispatched to a worker.)

**Execution mode.** `work.agents.mode` governs the refine an operator types, and `--solo` or
`--orchestrated` overrides it for this run; the two together are contradictory, so STOP before any
work starts and report it.

- **`orchestrated`** — the default when the key is unset. **You decide how to tackle the work**: do
  it all in this session, hand parts to helpers, or run independent parts in parallel. Read
  `.aof/guides/delegation.md` before you start a helper: it names the helpers, when one pays for
  itself, and the rules every delegation keeps. Doing everything inline is a valid answer, and for
  a contract it is usually the right one: a contract is cheapest written in one context that already
  holds the story, its ADRs and the code, and a single author keeps sibling tasks consistent.
- **`solo`** — start no helper at all; every part of the work is done in this session, in turn.

The loop composes a flag on every refine it drives: `work.loop.agents.refine.mode` when set, else
`work.agents.mode`, else the default. Either flag changes only WHO does the work, never WHAT is
produced: the same documents, the same contracts, the same gates.

**The work has lenses, not roles.** Each kind of judgement refine makes has a short guide under
`.aof/guides/`, read when that judgement is made — by this session, or by the helper it is handed
to: `framing.md` (SPEC scope, the break-down, a story's "so that"), `structural-review.md` (ADRs,
fitness functions, grounding boundaries in the codebase graph), `contract.md` (task `.feature`
files and their Examples tables), `design.md` (`DESIGN.md` and the binding checklist),
`research.md` (a blocking unknown), `security.md` and `compliance.md` (each states when it applies).

**`--thinking <level>` is a STOP, never a setting.** This session's effort was fixed when it started:
the Agent tool takes a model but no effort, and only `/effort` changes a running session's, which
this command cannot type for the operator. So when `$ARGUMENTS` carries `--thinking <level>`, STOP
before the run is minted and before any work starts, and print what to do: run `/effort <level>`
(spelling `extra-high` as `xhigh`; `low`, `medium`, `high`, `xhigh` and `max` are typed as
given), then re-run `aof:refine` without `--thinking`. Say plainly that the session's effort was NOT
changed, and that a helper this session starts inherits the session's effort unless
`work.agents.effort` pins it. A level outside the six accepted spellings — `low`, `medium`,
`high`, `xhigh`, `extra-high`, `max` — is named as unknown, with those six listed. Never report
an effort as set when it was not. (A loop-driven session is launched at its effort by
`aof work loop --thinking`, and is never handed this flag.)
</config>

<process>
**Mint this phase's run before any other work starts, and complete it at the close.**
`aof work run-start <ref> --brief '{"phase":"refine"}' --json` is this phase's first act on the item; `aof work run-complete <ref>
--outcome done` is its last. The **spike / chore decline below mints nothing** — refine is a strict
no-op on disk for those two types, and a run record is a write.

The mint's POSITION is a correctness requirement, not sequencing taste. The session id this phase runs
as is readable from the live session store for SECONDS after the prompt that invoked the phase — that
store's TTL is 120s and its reaper unlinks at every write seam — and is gone by the close. A run
minted late carries no id, and a run record with no id leaves `aof work observe` exactly the empty
index this mint exists to fill: it joins a transcript to an item on `sessionId` and on nothing else,
so a phase that mints nothing costs the milestone every number it could have reported about itself.

The mint also REPLACES the starting status move rather than sitting beside one: `run.started`'s
reactor (`packages/work/src/effects.mjs`) makes the `not-started → in-progress` move. Read the envelope's
`sessionSource` for which rung answered — `flag`, `live-store`, or absent, which is an honestly
unattributable run rather than a guessed one. A `duplicate-run` refusal means a run on this item is
still open from a phase that died; the mint reclaims a stale run before it writes, so the next attempt
recovers it. There is deliberately no heartbeat on a phase run.

Dispatch on the item's `type`. **`--all`** changes only *where you stop*, not *what you
produce* — without it each stage stops at its review gate; with it (see the block after the dispatch)
refine cascades through every sub-stage of the item and stops once, at the end, for a single review.

- **spike / chore — refuse, no Three-Amigos, no break-down (ADR-003).** Neither type is a refine
  target: both are **top-level drivers that group no stories** (ADR-001) and carry **no task
  contract** to author — a spike's deliverable is a recorded finding (`SPIKE.md` `## Finding`), a
  chore's is a ticked `## Definition of Done` checklist, neither a `.feature`. There is nothing here
  to Decide (no ARCHITECTURE/DESIGN/RESEARCH fork — the item itself frames its own question/intent),
  nothing to Break down (it groups no stories), and no Contract to author (no Three Amigos, no
  `tasks/`). **Decline and redirect:** report that this type has nothing to break down or contract for,
  and point at the item's own record doc as the next step instead — a spike is worked directly (fill
  `## Investigation` / `## Finding`) and closed with `aof:verify <ref>`; a chore is worked directly
  (tick `## Definition of Done`) and closed the same way. Create **no `stories/` folder and no task
  `.feature` file** under the item — refine is a strict no-op on disk for these two types.

- **milestone — Decide + Break-down:**
  1. **Decide** (only for genuine open questions; skip what it lacks): blocking unknown →
     `RESEARCH.md` (`.aof/guides/research.md`); non-trivial decision → ADRs in
     `ARCHITECTURE.md` + the fitness functions DECLARED in its register (the arch-test file lands with
     its subject) (move any invariant out of features) (`.aof/guides/structural-review.md`); UI →
     `DESIGN.md` (`.aof/guides/design.md`).

     **Ask the two conditional questions here, every time, and answer each in one line in
     `STATE.md`.** Does the work have a real attack surface — auth, secrets, tenant isolation,
     untrusted input, crypto? If yes, read `.aof/guides/security.md` and write the milestone's
     `SECURITY.md` from its template. Does the work handle regulated or personal data — PII,
     payments, tenant data crossing a boundary? If yes, read `.aof/guides/compliance.md` and write
     `COMPLIANCE.md`. Evaluate the two conditions independently. For each that does not apply, omit only its own document: the absence of the document IS the decision.

     **Diagram an ADR only when its design has moving parts** — a judgement call, and most
     ADRs get none. Write the ADR's `### Diagram` brief first (why a picture helps, the view, the
     components, the flows), then run `aof diagram plan <ref> <ADR-NNN> --slug <slug> --json`.
     `enabled: false` → drop the brief and record nothing. `available: false` → keep the brief,
     record `diagram not drawn: <code>` in `STATE.md`, and continue; it is never a stop. Otherwise
     the drawing agent follows the answer's `instructions`, then run
     `aof diagram export <ref> <ADR-NNN> --json` and paste the returned `block` under the brief — aof
     never edits `ARCHITECTURE.md`.

     **Declare each control where a runner can see it (the fitness register's form).** A fitness
     function is DECLARED at refine — id, invariant, intended path, source ADR — and that declaration
     is the reviewable artifact. The id stands ALONE in the first cell of its `## Fitness functions`
     row, or it declares nothing. Use `| id | invariant | enforced by | from |`.
     As soon as the register is written, run `aof work validate <ref>` and
     `aof work doctor <ref>`. Correct mislabelled columns before handing off to build.

     **A declared control must resolve to a path a runner can see** — the fitness register names the arch-test's INTENDED PATH in the runnable test tree, registered in a runner; a test-shaped file under the work tree is NOT that place, and a control whose file has not landed yet carries the token `pending` in its own entry rather than being parked anywhere.

     **Cite another item's id as `m?<itemRef>/<ID>`** — the `m` prefix is optional, because both spellings are real — **and cite only ids that resolve**: a bare id is addressable only inside its own item's documents, so a cross-item citation carries the ref.

     **When you QUOTE an id that does not resolve, write it APART (`item` + `id`), never joined** — a joined specimen is not a specimen: the grammar reads it as a real citation and plants it in your own register.

     Which places count, explicitly:
     - **a path in the runnable test tree, named by a runner** — the place a control belongs.
     - **a test-shaped file under `work.dir`** — **prohibited**. A staging folder parks guards where no
       test glob can see them; measured downstream, 8 of 13 staged guards changed on contact with a
       runner. Do not create one, and do not park the file anywhere under the work tree in the meantime.
     - **a `reference/` file renamed out of every glob** — the one admitted exception: a RETIRED suite,
       deliberately renamed out of every runner, never a staged one.
     - **an invariant with no path at all** — not a declaration a reviewer or a check can act on.
     - **a path that does not exist yet, its entry carrying the token `pending`** — admitted while the
       item is open, refused at accept.

     `pending` is ACD's `xfail`: a declarative statement that a control is known-absent, in the
     declaration's own entry, bounded by the item's own accept rather than by a date — nothing here
     records or reads one. **The token IS the marker** — no cell position or bullet shape is
     prescribed. It reports at **warn** while the item is open, and is **not admitted once the item is
     `done`**. Every declared control also owes a **red probe** in the item's `VERIFICATION.md` fitness
     register once it lands — what was changed to make it fail, and the message observed.

     **Do not accept an item whose `ARCHITECTURE.md` register declares a control that does not resolve** — marker or no marker. Nothing refuses the transition for you: `aof work doctor <ref>` reports each one as `control-unresolved`, a standing `pending` marker downgrades it to `warn`, and a warn-only doctor result does not fail `aof:validate`. What clears it is landing the file or dropping the declaration, never re-marking it `pending`.

     **UI / design path — elicit a mock, or make the binding checklist mandatory (ADR-003).** When the
     milestone has UI and `DESIGN.md` is authored, **elicit mocks from the user at refine**:
     ask, per surface, whether they have a mock (an image / a local HTML export from Figma / claude.ai
     design / a screenshot). This gives the read-only judge a baseline it can actually `Read` at review
     time (the root cause being fixed: a mock left as a remote design-tool link is one the read-only
     judge cannot open). For each surface:
     - **An existing mock is committed under the milestone's `mocks/` dir** — `wiki/work/NN_milestone_<slug>/mocks/<surface>.png`,
       committed as a locally-readable artifact. Export any remote design into `mocks/` and commit the
       file; never leave a remote design-tool link as the sole reference.
     - **The committed mock is referenced from `DESIGN.md` as the conformance source of truth** for that
       surface — a locally-readable artifact, never a remote-link-only reference.
     - **With no mock, the binding checklist is mandatory and is the source of truth** — fill
       the surface's mandatory binding checklist in `DESIGN.md` (layout regions in order, the
       components each region holds, the states empty/loading/error/populated, the design ramp each uses)
       so the surface still has a baseline the review can judge against (rather than an INCONCLUSIVE on a
       missing baseline). A surface with neither a committed mock nor a checklist has no baseline.

     **The mocks are drawn on the project's design system — always (198/ADR-002, ADR-006,
     amended 2026-11-27).** The design-system practice is on: `work.ui.designSystem` names the
     system and the canvas every mock is drawn on, and the config is the decision. **This step
     replaces the mock elicitation above:** do not ask how the operator wants the mocks, and do not
     offer the binding checklist alone or the operator's own mocks instead. The one question this
     step asks is the approval (step 4). This session runs every Artifact call itself: the
     designer's tools never change. In orchestrated mode `aof-designer` writes the brief (the
     surfaces, states, breakpoints and binding checklist) and this session draws from it; in solo
     mode this session is the designer. Steps 1–5 are the drawing steps
     `/aof:design-system mocks <milestone>` runs too (212); what follows them is refine's own.

     **Resuming an approved import with unfinished capture:** if the milestone's import README
     records approval and its frame table or a listed PNG is missing, run
     `aof design-system mocks capture --item <NN> --json` locally first. For a capture retry,
     return its result without drawing, importing or requesting approval again. For a new draw
     request, continue with the requested scope after capture succeeds.

     1. **Resolve the system (ADR-005 §4).** An `artifact` link is the system. A `name` is resolved
        here and only here: list the Design System artifacts the operator can open, and take the one
        whose title equals `name` exactly. **No match, or more than one, is a stop** before anything
        is drawn: name `name`, and every candidate's title and link, and create no canvas. Never
        guess between two.
     2. **Find the milestone's page on the project's one canvas** (ADR-006 §0).
        `work.ui.designSystem.canvas` is that canvas, and every milestone's mocks live on it, never
        on a canvas of their own.
        - **No `canvas` yet:** create one from the Design type, titled for the project, and record
          it at once with `aof design-system use --canvas <its link> --json`.
        - **The page, through the verb, never by eye.** Read `project/canvas.json` back and run
          `aof design-system canvas pages <it> --out <file> --item <NN> --json`. It answers the
          milestone's `page` and the boards already on it: the page the canvas already has for the
          milestone (`m<NN>`, or one the operator made whose name starts with its number, such as
          "05 · Exhibits"), else a new `m<NN>`. That id is `<page>` below; never assume `m<NN>`.
          When it reports `changed`,
          publish `<file>` as the canvas's `project/canvas.json`. When its `moved` list is not
          empty, the canvas had no pages and the verb sorted every board onto a page by the
          milestone number its title starts with: show the operator that sort (each page and its
          board count) in the approval question of step 4, since it changed only each board's
          `page`. Never move, change or remove a board or note on another milestone's page. A
          refusal (the type's limit of 40 pages) is a stop: the operator names a new canvas with
          `use --canvas`.
     3. **Draw on the page, starting from what is there.**
        - **Boards already on the page** are the starting point, never redrawn from scratch beside
          them. Bring each onto the system: its colours, type, spacing and radii become the system's
          tokens where it typed literal values. Then add a board for each surface, state and
          breakpoint the milestone needs and the page lacks, and change a board only where the
          milestone's scope differs from it.
        - **An empty page:** draw one board per surface, state and breakpoint.
        - **The milestone's `mocks/` already holds an import** of this page (its README has a
          `Canvas:` line and `Page: <page>`): when the page has not changed since that version and
          the scope still matches, there is nothing to draw and nothing to ask; the import stays the
          baseline. Otherwise revise the page, and the approved version replaces the import.
        - **Hand-made mocks** under `mocks/` (no `Canvas:` line) are a reference for the drawing,
          never the baseline: draw their surfaces on the page with the system.
        - Every board you add carries `"page": "<page>"`. Install the resolved system when the canvas
          does not hold it yet, following the type's own instructions. In `reference` mode, what the
          system lacks is drawn with its existing tokens, and each such gap is noted as one line of
          plain text for the system's owner: step 5 passes each one to the import as `--gap`.
     4. **Ask for approval** — one question that carries the page's link
        (`<canvas link>#page-<page>`): "Approve these mocks?", answered **Approve**, **Revise** (the
        change is in the answer's text) or **Later**. In a driven session (`AOF_RUN_ID` is set) it
        is one question per ask, which the loop posts. On Revise, revise the same page and ask
        again with the canvas's new version. Read the published page and its canvas version before asking, and include both in the first
        review and each revision. Stop on an unreadable version or an HTML response in place of a
        canvas. Keep that version with its answer. The question also says, in a line each, any sort step
        2 made, which existing boards step 3 brought onto the system or changed, and every gap.
        `mocks/` is untouched while the question is open: **only an approved canvas becomes a
        baseline.**
     5. **On Approve, pull it back and commit it — through the verbs, never by hand.** Read back
        `project/canvas.json`, every board on the milestone's page, every component those boards
        mount with `<dc-import name="X">` (the sibling `project/X.dc.html`, on whatever page it
        sits, and the components it mounts in turn), `project/ds/*/tokens.json` and
        the type's `artifact-type/dc-runtime.js` into one directory under the scratchpad, keeping
        their published paths. Pin every read to the approved version and check the read-back
        receipt for that version on every file. If that revision is unavailable, or any receipt
        identifies another version, discard the scratch pull and return to step 4 with the
        current page and its readable version. Wait for fresh approval before import or capture.
        If a receipt is missing, stop and report the failed read. Then run, in order:
        ```
        aof design-system mocks import <pulled-dir> --item <NN> --canvas <canvas link> --canvas-version <approved-version> --pulled-canvas-version <read-back-version> --page <page> --system <system link> --system-version <version> --approval "<reference>" [--gap "<gap>"]… --json
        aof design-system mocks capture --item <NN> --json
        ```
        Pass each gap step 3 noted as its own `--gap`, so the import's README lists it under
        `## Design-system gaps`. The approval's reference is `run <runId> ask <n>` in a driven
        session, and `session <sessionId> <ISO instant>` interactively. A refusal from either verb is
        a stop: report it. If capture failed after import, report the approved version as
        imported with frames pending. Retry capture locally and name frames only after it succeeds.

     **On Later, nothing is imported:** `mocks/` is untouched, and the page stays on the canvas,
     where the next drawing starts from its boards (step 3). **Nothing is ever published to the
     system** here, in either mode: the canvas installs it, and that is all. The system and the
     canvas stay two artifacts; never copy one into the other.

     With `--autonomous`, decide step 4 without asking. Choose Approve when every surface, state
     and breakpoint in scope is drawn on the system. Otherwise choose Later. Never choose Revise
     without a requested change. Record the decision in the milestone's DECISIONS.md with Settles
     `refine <NN> mock approval, page <page>` and evidence identifying the canvas version and scope.
     On Approve run step 5 with `--approval "decision D<n>"`. On Later name the page as awaiting
     approval in DESIGN.md and use the binding checklist as the baseline.
     **Refine records the baseline in `DESIGN.md`.** These are refine's own steps, after steps 1–5:
     - **On Approve,** name each captured frame in `DESIGN.md` as its surface's conformance source
       of truth.
     - **With nothing to draw** (step 3: the import in `mocks/` is current, because the page has not
       changed since its version and the scope still matches), no approval is asked. Still name
       each frame the import's README lists under `## Frames` in `DESIGN.md` as its surface's
       conformance source of truth, as on Approve. A milestone whose mocks
       the standalone mocks command drew and approved ahead of refine arrives here.
     - **The gaps.** Copy every gap under `## Design-system gaps` in `mocks/README.md` under
       `## Design-system gaps` in `DESIGN.md`, on the nothing-to-draw path and when the page is
       redrawn alike. On Later, name there the gaps step 3 noted.
     - **On Later,** name the page's link in `DESIGN.md` as **awaiting approval**. The surface's
       binding checklist is its baseline until then, and `aof:verify` puts the canvas to the
       operator again before it judges.

     Refine's hand-back lists every `## Design-system gaps` entry, for the operator to pass to the
     system's owner.

     **The binding checklist names the system's parts.** For each region of a surface, the binding
     checklist in `DESIGN.md` names the design system's tokens and components that region is drawn
     with. In either mode, this session never asks for the system itself to be changed.

     **Recall prior lessons first (before authoring ADRs/stories).** Two recalls, run unconditionally
     (memory may be off — see below) and by this session, which is the record's one writer: the
     **architecture** recall, before writing an ADR — `aof memory
     recall "<the decision in a few words>" --area architecture --block`; and the **framing** recall,
     before the break-down, on the item's title — `aof memory recall "<the item's title,
     verbatim>" --block`, with no item filter and no area filter. An item that has just entered the
     stream has no records of its own, so a recall scoped to it returns nothing; its title finds what
     earlier items recorded about the same subject. Read the returned block and acknowledge any surfaced
     **near-miss** relevant to a decision — honoured, or consciously departed from, in `ARCHITECTURE.md`
     (or `STATE.md`). An **empty block means nothing to surface** (memory may be off) — proceed
     unchanged.
     **Keep each recall's result; capture each recall once, at the decision it informed.** Retain
     each recall's actual result unchanged — the exact query text and, for every returned
     line, its `item`, `id` and `recordType` (a lesson kind such as `near-miss` means `lesson`; any
     other word, such as `adr`, is the record type itself) — and never re-run the recall to rebuild
     it. When the decision a recall informed is recorded, write that recall's observation to a
     scratch file outside every work folder: `id` (a fresh UUID minted once per recall — two recalls,
     two ids; a retry reuses its id and `at`), `at` (the ISO instant of the recall), `edge`, `actor`,
     `query` (verbatim), `scope` (the filter that recall really used) and `records` — one `{item, id,
     recordType, verdict}` per returned line, each with an explicit verdict `honoured`, `departed`
     or `irrelevant`, never a default. The architecture recall uses edge `refine-architect`, actor
     `architect` and scope `{"area":"architecture"}`, then is submitted with
     `aof memory record-recall <ref> --input <architecture observation file>`. The framing recall uses
     edge `refine-po`, actor `product-owner`, the item's title as its `query` and scope `{}`, then is
     submitted with `aof memory record-recall <ref> --input <framing observation file>`. (The edge and
     actor names are the record's vocabulary and are unchanged.) Each is submitted exactly once,
     on the item being refined. An empty block is still submitted, as `"records": []`, with no
     verdict invented. The prose that acknowledges a near-miss cites the recall id it explains.
  2. **Break down** (`.aof/guides/framing.md`): partition into **independent** stories — minimise
     cross-story coupling to maximise parallelism. For each, create `stories/<SS>_story_<slug>/`
     (`STORY.md`, `parent:` this milestone) and list it in the milestone `SPEC.md` `## Stories`.

     With `--autonomous`, write each proposed policy choice and its supporting evidence in
     STORY.md Notes as a decision candidate for Contract. A proposal alone is not approval.

     **Declare each story's context and write ownership at the same authoring moment.** Populate the
     story frontmatter's inline lists before the breakdown is reviewable:

     **DERIVE the two sets, then SUBTRACT — never recall them.** `packages/work/src/story-contract-derive.mjs`
     proposes both from three sources and says which proposed each entry: the story's own subject
     files, the coupling the codebase graph already holds around them (imports and call sites, read
     from the artifact `aof graph build` wrote — never rebuilt here), and the `file:line` citations
     the milestone's SPEC and ADRs already carry. It adds the leg that is pure convention and is the
     one most often missed: the suite that owns each declared source file. Start from that proposal
     and remove what the story does not need.

     **The proposal is never applied.** It is rendered for you to act on; nothing writes a
     `STORY.md`, and there is no flag that would. The asymmetry is deliberate and measured: an
     over-broad set costs a serialised wave, which is cheap and visible in `aof work next`, while a
     set silently narrowed by a tool costs a builder an unplanned cold read later with nothing in the
     stream saying why. 63/R4 records read- and write-set escapes across four consecutive stories,
     and a downstream retrospective records `files:` short of the test lane three stories running —
     the sets are short when they are recalled, which is why they are derived. A proposal derived
     against an absent or unreadable graph says so and is not a complete one; treat it as the
     citations alone.
     - `reads:` is the exact whitelist of project files the build/review needs. Name an architecture
       decision as `<path-to-ARCHITECTURE.md>#<adr-anchor>`, never as the whole milestone document.
       **A forward reference is legal**: an entry naming a path a sibling story's `files:` claims
       validates clean even though nothing has created it yet, so a stage-2 story declares the
       stage-1 modules it composes rather than standing sibling `STORY.md` paths in their place.
     - `files:` is every project file the story may write. A file in `files:` may also be in `reads:`.
       Keep paths project-root-relative with forward slashes so sibling write sets compare exactly.
     - Do not infer either set later from story prose. If the boundary changes, update the declaration
       here; an agent that discovers an undeclared read/write reports the contract gap.

     **Ground boundaries in the codebase graph first.** Run unconditionally (a silent no-op when graphify
     is absent — mirrors the memory-recall hook above): **before** drawing any story boundary, build the
     codebase graph fresh — `aof graph build .` (the project root, where call/dependency coupling
     lives; NO `--backend` — that is the code-only build: no key, zero egress, docs in the tree are fine;
     read back the `builtAt`/`egress`/counts the `BuildResult` returns so freshness is visible) —
     then run `aof graph impact <the candidate modules / files at each boundary>` to get the **exact**
     dependents + dependencies of each from the graph's edges (deterministic — not the fuzzy
     similarity-seeded `graph query`, which you may still use for open-ended "what's the god-node here"
     exploration). Draw boundaries that **follow the real call/dependency coupling** `graph impact`
     reports — a boundary that cuts a file away from the modules that import it is a bad cut — and **cite
     the graph-derived coupling** in the breakdown rationale / `ARCHITECTURE.md`. **Advisory only:** YOU
     draw the partition using your own judgment — the graph informs it, never auto-rewrites it; no graph
     output feeds a gate or work-mutation. Graphify extraction replaces the single project graph; never
     target a package or `src` subtree, because doing so evicts every file outside that subtree. A module
     `graph impact` reports `present: false` for is **not covered** by the graph — its coupling is UNKNOWN,
     so never draw a boundary on the strength of an empty answer. A build reporting `unchanged: true`
     **succeeded**: graphify rewrites only when the graph's topology actually changed, so that is "already
     current", and the graph is yours to use. Only if `aof graph build` returns the structured
     `graphify-missing` miss — or FAILS with `graphify-build-failed` / `graphify-no-persist`, which means
     no usable graph was produced — note the graph is unavailable and draw boundaries from reading the
     source exactly as before: no block, no crash, no noise, and no reading of a stale artifact as if it
     were this build's output.
     A `graphify-spawn-failed`, `graphify-timeout`, or sandbox permission failure (including `EPERM`)
     has the same advisory fallback. Record the unavailable graph and reason, then inspect source
     files to ground the boundaries. Do not request elevated access, change permissions, install
     tools, or retry outside the sandbox just to obtain this advisory graph.

- **story — Contract (Three Amigos):** author the task `.feature` files under `tasks/`.

  Discovery comes first, and ONLY when the project has turned it on: read `work.examples.enabled`
  from `.aof/aof.config.json`. It defaults to **off**, and only the boolean `true` turns it on —
  absent, `false` or any other value (the string `"true"` included) is off. When it is off, write
  no `EXAMPLES.md`, ask no question, and author the Contract exactly as the rest of this section
  says; nothing else in the Contract changes. When it is on, before any `.feature` exists:

  Under `--autonomous`, decide each business question that the evidence supports without asking a person.
  For each supported decision write a DECISIONS.md entry whose Settles is the question's token.
  Mark the question `decided D<n>` and each example it settles `[decided D<n>]`. Carry those
  examples into the contract under their rule. Run doctor as usual. An
  `example-decision-unanchored` error stops the Contract stage for this story.
  When every question is settled, proceed directly to the Contract after doctor passes.
  The instructions below for asking, confirming and parking apply without `--autonomous`.
  In a driven autonomous session, use the ask format only at the end for an answerable blocker.

  - **The PO drafts the example map** — one `EXAMPLES.md` in the story's own folder, from the
    story's user story and the milestone SPEC. It holds the rules, two or three key examples per
    rule with real values including the awkward edge, and every question the PO cannot answer from
    the record. Its form is the template at `.aof/templates/work/story/EXAMPLES.md`; copy that,
    never a grammar from memory. Every example the PO writes is `proposed`, and only a person's
    recorded answer makes one `confirmed` or `stated`. A story with no rule a person owns
    declares the map not applicable in one line, as the template shows.
  - **Which answer licenses which label.** An example's `confirmed` is written only after the
    person's recorded answer to the example's own token, `<story ref> E<n>`. An example's
    `stated Q<n>` and a question's `answered` are written only after the person's recorded answer
    to the question's token, `<story ref> Q<n>`.
  - **The architect reviews every question the PO labelled `technical`**, and relabels one that is
    really policy as `business`. A technical question may take a documented default, recorded as
    `defaulted <pointer>`; a business question never does.
  - **Strike before asking.** Before any question reaches a person, strike every one the record
    already answers (the story's user story, title and Notes, the SPEC, the ADRs; a decision
    candidate in Notes answers nothing), and relabel every engineering choice `technical`.
    A map with no business question left is a good outcome.
    Each question that remains carries the context the person needs to answer it (what was
    measured, and what each option costs), in the person's terms, never an internal name or number
    they were not given.
  - **The main session asks** each business question through `AskUserQuestion`, in solo and in
    orchestrated mode alike: a spawned agent drafts and returns its questions, it never asks them.
    Each question opens with its token — `<story ref> Q<n>`, or `<story ref> E<n>` when a
    proposed example is put to the person to confirm. Worked, for story 7/2:
    `7/2 Q1 · Does a reserved book count toward the five?` and
    `7/2 E2 · Is a sixth loan refused while five are out?`. The token goes at the head of the
    question text, never in its header, and one call carries at most four questions. The agent
    writes the answer into the map, but it is the harness's record of the answer, not the map,
    that makes the label hold.
  - **In a driven session, one question per ask.** A driven session is one whose environment
    carries `AOF_RUN_ID`: a loop drives it, and its `AskUserQuestion` call becomes the loop's ask.
    If several questions need a person, include the count and the other pending tokens in the
    first ask so the operator knows what remains. Record each answer against its own token.
    The session stops, the question is posted, and the answer comes back when it resumes. One ask
    carries one answer text, so in a driven session each `AskUserQuestion` call carries exactly one
    question; the at-most-four rule above is the interactive session's. The question opens with its
    token, then names itself a discovery question, the rule it bears on as `R<n> · <rule>`, and the
    example it would settle, or that it would add a new one. All of that goes on its first line,
    which is what the loop's one-line account and its Discord preview show. Worked:
    `7/2 Q1 · Discovery question — rule R1 · A member may hold at most five loans; settles E2.`
    Then come the loop's four lines, `Decision needed:`, `Options:`, `I would pick:` and
    `What the answer changes:`, under 1,500 characters, with the options also given as the tool's
    options. Mark the question `asked` before the call. A business question is never given a
    default in a driven session, and is never sent as the NEEDS_INPUT sentinel, whose free text has
    no option list; a technical question still takes its documented default. The answer arrives as
    the next input of the resumed session: write it into the map (the question `answered`, and its
    example `stated Q<n>` or `confirmed`), then run `aof work doctor <story> --json` as the next
    bullet says. A question parked unanswered leaves the story at the Contract gate, with no
    `tasks/` written.
  - **Then ask the doctor.** Once the questions are asked, run `aof work doctor <story> --json`.
    Any error-severity `example-*` finding stops the Contract stage before the first headline
    Scenario, and no `tasks/` is written; settle the map and run it again. A warn does not stop
    the stage.

  - **Every question on the map is labelled.** This session labels each question it drafts
    `business` or `technical`, and labels one it cannot place `business`, so that it reaches the
    person who owns the rule rather than a documented default.

  - **An ADR never settles a business question.** A business question is answered by the person
    who owns its rule, or, under `--autonomous`, by an evidenced decision in `DECISIONS.md`, however
    closely an architecture decision seems to cover it.

  **Formulation.** Three passes, in this order: write the headline Scenarios; write the Examples
  tables; check feasibility against the code. `.aof/guides/contract.md` is the lens for all three.
  **With an applicable example map, formulate from it.** This holds only when the discovery beat
  above ran and the map is not declared not applicable. Otherwise formulation is exactly as this
  paragraph says without it: no `Rule:` block and no example id is asked for. The PO reads the map
  first. It writes one `Rule:` per map rule, titled with the rule's id and text
  (`Rule: R1 · A member may hold at most five loans`), and under it one headline Scenario per key
  example, titled with the example's id and its outcome
  (`Scenario: E2 · a sixth loan is refused while five are out`). QA writes its outlines inside the
  rule they test, and a row that restates a map example carries the example's id in a column
  headed `example` (a row `| E3 | 5 |` under `| example | loans |`). Where a map example and a
  table row say the same thing, the key example stays the headline Scenario and the table keeps
  only the edges. Every `confirmed` or `stated` example must be carried this way, under its own
  rule: `aof work doctor` reports one that is not as `example-untraced`, and continue refuses the
  build until it is restored. A project whose runner does not bind `Rule:` writes one feature per
  rule instead, titled with the rule's id (`Feature: R1 · …`) and holding no `Rule:` line.
  When this session writes a story's Examples tables, it reads the map's rules before the first
  table, so that each outline is written inside the rule it tests from the start.
  **Write a story's contract in one context.** The Examples tables for all of the story's tasks are
  written in a single pass that sees every task at once — by this session, or, in orchestrated mode
  and only when it pays, by ONE helper handed the whole story. **The pass is never split into one
  helper per task**: each such helper re-reads the same story, ADRs and code at full cost, and none
  of them sees its siblings (measured 2026-09-27: about eleven agents in flight on one story's
  refine). **In solo mode you make all three passes yourself, in that order, in this session — no
  helper is started.** The three passes still happen and the contract is the same. **Litmus**
  every line; tag each scenario (one verification — `@executable`/`@manual`/`@uat` — +
  layer/refinement/domain from `work.tags`); defect-origin → `@bug` + `@finding-<id>`. List the tasks
  in `STORY.md` `## Tasks`.

  **Gate check (before authoring):** resolve each entry in the story's `depends:` (`aof work find <dep>
  --json`). If any is a **`uat`** session that is **not `done`**, surface it loudly: this story
  implements that gate's findings, so the gate stays **open** until these amendments are built *and*
  its findings verified — it is closed later with `aof:verify <uat-ref>`, **never** by hand-ticking it
  done. This is expected (you refine amendments while the gate is open); the flag exists so the loop
  isn't forgotten. Tag each amendment scenario with the originating finding's `@finding-<id>` so the
  fix traces back to the UAT finding it closes.

  **Finish the story contract, not only its tasks.** Before handing back, author `reads:` and `files:`
  in `STORY.md` using the same rules as milestone breakdown. `reads:` may be empty only when the task
  criteria and files being changed are genuinely sufficient; its presence is mandatory. `files:` may
  be empty only for a documentation/verification-only story that writes no project file.

  **The build brief — ONLY when the project has turned it on.** Read `work.plan.enabled` from
  `.aof/aof.config.json`. It defaults to **false**, and when it is absent or false you author **no
  plan document at all** — its absence is the normal state and nothing reports it. When it is true,
  write one `PLAN.md` in the story's own folder, from what you already read while drawing this
  story's boundary:

  - It carries **the mechanism** (the seam the change hangs off, in a few sentences) and **the
    verification step** (the end-to-end check that proves the story works) — the two things the
    frontmatter cannot express — plus what is deliberately out of scope.
  - **It restates no declared path.** The read and write sets have ONE home and it is the
    frontmatter you just authored; a table, a path list, or an enumeration in prose here is the
    second copy, and the third is whichever agent transcribes it. A single inline mention of the
    module a seam lives on is fine; an inventory is not.
  - **One page.** Aim at ~60 lines; the doc-budget lane warns past 80. Overflow is a sizing signal,
    not a budget to raise — a story you cannot brief in a page is a story that should be split.
  - **It is the BUILDER'S, and advisory.** No reviewer reads it, and a deviation from it is not a
    finding. Do not make it binding, and do not restate the contract in it: the task `.feature`
    scenarios are the contract.

**`--all` — cascade, review once at the end.** Drive the item to *fully refined* without pausing
at each intermediate gate (the framework's balance is review-stops vs. autonomous runs — refining
story-by-story is needless friction once the breakdown is trusted):

- **milestone** → run Decide + Break-down, then immediately author **every** resulting story's Contract,
  fanning out the Three Amigos in parallel (the stories are independent by construction). Take
  **documented default decisions** for non-critical open questions (record them in `STATE.md`); **stop
  early only** for a genuine blocking unknown or an unsafe/irreversible decision — a real gate, never
  routine breakdown or contract authoring.
  With `--autonomous`, skip the single end review and present the hand-back without waiting unless a story is blocked.
  With `--autonomous`, apply the autonomous decision procedure to every story before reporting
  any remaining blockers. Without `--autonomous`, use the following review.
  When `work.examples.enabled` is on, a business-rule
  question from a story's example map never takes a default. The cascade runs the discovery beat for
  every story, and authors a story's Contract only when its map has no open business question. Every
  open business question from every story is asked at the single end review, through
  `AskUserQuestion`, as a question and never as a default, each carrying its map token (an
  interactive cascade asks in batches of four; in a session whose environment carries
  `AOF_RUN_ID`, each call carries one question, and each such question is its own ask and its own
  wait, one after another). An answered question is written into its story's map, and the contracts the answers
  unblock are authored inside that same stop, each once its story passes the beat's doctor stop. A
  question the person does not answer — deferred by the person, or refused by the harness — leaves
  its story at the Contract gate with no `tasks/` written; the other stories go on.
- **story** → author its full Contract (already a single stage).
- **spike / chore** → the refuse/redirect above applies unchanged; `--all` has nothing to
  cascade (no sub-stage exists for either type).

**Autonomous decisions (`--autonomous`).** This flag changes who settles a question. The required
outputs and the `--thinking <level>` stop still apply. Without the flag, ask every question as
the ordinary procedure directs. With it, settle each question from the project record (SPECs,
ADRs, prior decisions and the operator profile), the chat and research. Copy the entry format
from `.aof/templates/work/milestone/DECISIONS.md` into the milestone's `DECISIONS.md` or the
standalone story's register. Give each decision a unique id and record Settles, Decision,
Evidence, Why and Taken. Never ask for confirmation of that decision or record it as a person's answer.
Taken names a real session: `run $AOF_RUN_ID` in a driven session, or
`session $CLAUDE_CODE_SESSION_ID <instant>` in an interactive Claude Code session. A chat pointer in
Evidence uses the same session form.

**Consulting an advisor (`--autonomous`).**
When the evidence still permits two readings that change which story owns a requirement, an
acceptance criterion, or whether to park a story, consult an advisor once for that decision before
settling it. Consult at those points only: wording that leaves the acceptance identical, and anything
the record already settles, are decided without one.
Only the parent consults; collect specialists' questions in the parent.

Prefer a native advisor tool when this session shows one, including one the operator attached with
`/advisor`. Use it once, and never also start `aof work advise`. Write the question, your best reading,
the alternative, their consequences, and the relevant quoted evidence with source pointers as a short
message just before the call, since the native tool reads the session. With no native tool visible,
run `aof work advise --show --json`, which starts nothing and reads no stdin. Only a `configured`
answer with `route: "one-shot"` can be consulted: pipe the same brief to `aof work advise --json`
once. A `route: "native"` answer means the tool is not attached here, so decide from the record.
`disabled`, `ignored`, an error, a timeout or an unreadable reply end the attempt the same way:
continue ordinary autonomous refinement from primary evidence and never launch another advisor.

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

Only five conditions completely block a story: missing access or a credential, a contradiction
the record cannot settle, an action that cannot be undone, a human `@uat` sign-off, or an
operator-owned question on which the record, chat and research provide no evidence. Reasoning
alone cannot settle that question. A value the build can take as configuration is not a block:
the contract specifies its purpose and limits, and execution supplies the value. Before parking,
finish the independent rules and examples in the same story. Leave the blocked story at its
Contract gate with no `tasks/` written and continue every other story in scope.
Stop once at the end and name each blocked story and its block. Ask an answerable block by its
token and report a block no answer can clear.
Never call `AskUserQuestion` except at the end stop, for a question that completely blocks. Tell
each helper you start that the run is autonomous: it settles what the evidence settles, returns its
open questions to this session and never asks the operator itself. Walking away from an interactive Claude Code session needs
Claude Code's auto permission mode, because the session otherwise stops at its first permission
prompt. Loop workers already launch with `--permission-mode auto`.

<amendment_ratification>
**The Decide stage CLOSES before the Contract fan-out begins.** The ADR set is finished there — every
delta the architecture pass raised folded in, in that stage — and only then does contract authoring
fan out. **No step re-applies an architecture delta to a contract after the fan-out**, and each
contract has exactly ONE authoring beat named: the beat that authors it.

The measured cost of getting this wrong: in milestone 52, **thirteen agent runs existed only to
re-apply ADR deltas to contracts that had already been authored** — 38% of agent-active time and
661.6k output tokens, 41.8% of the whole milestone, against five authoring runs and one build run
at 7%.

**An amendment ratifies in the beat that raised it**, so where a delta lands is decided by WHEN it was
raised:

- **During the architecture pass** → in the ADR set, before the fan-out. No contract is re-opened,
  because none has been authored yet.
- **While a contract is being authored** → in that contract, in the same authoring beat. No contract
  is re-opened.
- **While the fan-out is still in flight** → as a finding, routed by the triage rule at the review
  close. The contracts already authored are not re-opened.
- **After the contracts are authored** → as a finding, routed by the triage rule. No contract is
  re-opened.
- **After the item is delivered** → in the ACCEPTING item's own contract, as a new superseding ADR.
  The delivered `.feature` is not edited, not annotated and not tagged — delivered acceptance
  criteria are immutable.

**The one delta that still earns its round** is the one that would leave a delivered criterion wrong.
That is a `locked-contract-violation`, and therefore already a **Blocker**, handled inside the round
bound the review lane already carries. It licenses fixing that criterion — never a re-authoring wave
over the other contracts.

**A re-authoring wave is not a legal response to a delta.** No stage here starts an authoring helper
whose only work is re-applying a decision to an already-authored contract.
</amendment_ratification>

Produce the whole tree, then hand back **one** consolidated review (the breakdown + all contracts).
Still **doc-producing only**: stop before any build.
</process>

<progress_tracking>
- Created stories start `status: not-started` and are listed (unchecked) in the milestone
  `SPEC.md` `## Stories`.
- Created tasks are unchecked boxes in `STORY.md` `## Tasks`.
- The refined item reaches `in-progress` through the run this phase minted at its top — the
  `run.started` reactor makes that move, so **write no starting status move here** and never
  hand-edit a `status:` line. The phase door (`STARTING_PHASES`, `packages/work/src/commands/continue.mjs`) has
  usually made it already; both are bounded to the same starting edge, so a repeat is reported as not
  applicable and changes nothing. `aof work status <ref>` with no target reports the legal moves, and
  any other refusal still fails and still means stop and look.
- **Publish a completed refinement.** After the refined scope has passed its contract gate, run
  `aof work publish-board <ref> --refinement-complete --json` for the scope's concrete item refs
  before closing their runs. Publish a parent before its refined children. Use `--descendants` for
  a milestone only when every child was refined in that cascade. Local file mode reports a skip.
  A pending board result keeps its journal and local documents available. Retry the same publication
  before closing the run as done.
- **Re-assess the plan before the close** (229/ADR-002 §6). Once the contracts are written and the
  board is published, run `aof work assess <ref> --json` for the refined item, before its run is
  completed. It re-reads the signals this refine produced (a new `SECURITY.md`, tagged scenarios, the
  touched files) and adds the steps they name to the item's `execution/plan.json` at
  `stage: refined`, never dropping a step already there. When it answers `"judgement": "needed"`,
  a new ADR or a new `SECURITY.md` appeared: say so in the hand-back and name `aof:assess <ref>` as the
  next step that adds the steps only those decisions reveal. A refusal is reported and does not
  stop the close: the plan is assessed again when the item starts.
- Close the run at the phase's close — `aof work run-complete <ref> --outcome done`. A phase that
  returns without completing its run turns the `duplicate-run` guard from a backstop into a wall for
  the next phase on that item. **Under a driving shell** (the session carries `AOF_RUN_ID`) both the
  mint and the close are answered "driven by the shell … nothing written" — the shell settles the run
  it minted when this session ends. That answer is success; do not retry or settle by hand.
- **spike / chore** — refine touches nothing: no run, no `status` change, no `stories/`, no `tasks/`.
</progress_tracking>

<output>
**Default** — report what was produced + what's still open.
**`--all`** — present the full refined tree (the milestone breakdown + every story's authored
contract) as a single review surface, calling out any default decisions taken and anything still open.
With `--autonomous`, list every decision (id, question and option) separately from defaults and examples settled by research. Name each story left at the Contract gate and its block.
When `work.examples.enabled` is on, it lists the business questions asked and their answers apart from
the default decisions taken, and names each story a deferred question left at the Contract gate.
**spike / chore** — report the decline (nothing to break down/contract) and point at `aof:verify <ref>`
as the type's own close path; produce nothing on disk.
Either way — Next: `aof:build <ref>`. If a story feeds a `uat` gate, restate that the gate is
**still open** and is closed only by `aof:verify <uat-ref>` once these amendments verify — so it isn't
left dangling.
</output>
