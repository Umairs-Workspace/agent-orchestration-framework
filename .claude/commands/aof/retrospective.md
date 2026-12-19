---
aof-generated: true
description: Distil lessons from actual feedback and findings. Spec milestones keep optional lessons in OUTCOME. Scenario work keeps RETROSPECTIVE.md and supports backfill.
argument-hint: "[ref | range — omit for all done milestones without one]"
aof-invocation: /aof:retrospective
aof-runtime: claude
---

Resolve each selected owner with `aof work find <ref> --json`. Use the milestone's recorded
delivery, ignoring today's project default. Stop on unavailable or invalid delivery.

**Optional independent evaluation.** Leave this off unless the operator requests it. Human
feedback alone is sufficient. Preview `aof guardrail evaluate <ref> --json`, optionally adding
`--incident report.md` for a local report. Check attribution, gaps and sensitive text with
the operator. Preview makes no model call. Only on explicit instruction, repeat the same
command with `--run --runtime codex --revision <preview revision>` or choose `--runtime claude`.
Inspect `aof guardrail evaluations <ref> --json`. Preserve dissent and the original correction.
An incomplete call or missing evidence leaves the question open. No findings needs no proposal.
Treat findings as opinions. They cannot alter criteria, create evidence or approve changes.
Keep transferable ideas local for separate AOF review. Never rewrite an accepted receipt.

For `delivery: spec` follow this route only, retaining runtime, permission and ownership rules.

Exclude spec owners from retrospective backfill. For a direct request, read the
delivery, run evidence and original feedback. A clean run needs no session or lesson section. Capture a real lesson once in OUTCOME.md under
`## Lessons` before verification, following the existing lesson vocabulary and stable
`### R1` numbering. Preserve evidence references. Skip RETROSPECTIVE.md and never
rewrite an accepted receipt. Verification ingests lessons after acceptance.

**Other work, including `acceptance-criteria` (alias `acd`) and legacy milestones**

<objective>
Produce (or refresh) a milestone's `RETROSPECTIVE.md` — the distilled lessons from how execution
actually went. The same session the close runs, made standalone so you can **backfill** milestones
accepted before they had a retro.
</objective>

<config>
Parse "$ARGUMENTS":
- a **ref** (`NN`, or a story's `NN/SS`) or **range** (`NN-MM`) → resolve via `aof work find <ref> --json` / iterate the range;
- **omitted** → every milestone that is `done` and has **no** `RETROSPECTIVE.md` yet (backfill mode).

**A STORY REF IS A FIRST-CLASS TARGET, AND ITS RETRO LANDS IN ITS OWN FOLDER (story 85).** Nesting is
not a reason to skip it: `NN/SS` writes `stories/<SS>_story_<slug>/RETROSPECTIVE.md`, a parentless
`NN` writes the story's own folder, and neither is satisfied by the milestone's. They answer
different questions — the milestone's retro carries what running the milestone taught, the story's
what building that story taught — and a reader of one story finds nothing of it in the document
above. Measured before story 85: 57 `RETROSPECTIVE.md` at driver level and **zero** under
`stories/`.
</config>

<process>
For each target item (a milestone NN, or a story — the steps are the same, read against that item's
own folder; a story has no `STATE.md`/`VERIFICATION.md` of its own, so its evidence is its review
findings, its `## Findings` section and any recorded blocker stop):

Before triage, recall the target's domain with `aof memory recall "<domain / keywords>" --block`.
Use existing lessons to deduplicate, never as invented evidence; an empty block is harmless.
**Keep the result.** Retain this recall's actual result unchanged, with the instant it ran: the exact
query text and every returned line. Step 6 records it, and never re-runs the recall to rebuild it.

1. **Refresh observability (on by default).** Run `aof work observe NN --write --if-enabled` — the
   CLI self-gates on `work.observability.enabled`, which now defaults **ON** (set it to `false` to opt
   out), so it is always safe to call
   unconditionally (the CLI decides, not you). When enabled it (re)writes
   `NN/observability/{report.md,agents.json}` — the per-agent time / token / **stall** record mined
   from the session transcripts. It re-reads every transcript and overwrites, so a partial run is
   never wrong, only less complete; the close's run (all stories done) is the authoritative snapshot.
2. **Gather the evidence through recall** (read-only). First `aof memory ingest`, then
   `aof memory recall "" --item <ref> --area delivery --all --json` — ONE recall of the item's
   whole delivery history, after the observability refresh above. What it returns is the evidence,
   each record cited by its `source`:
   - **findings** → the defects/gaps caught at review, with their triage — the richest source for an
     already-accepted milestone;
   - **feedback** → the raw feedback captured while the item ran;
   - **runs** → each terminal run's outcome, `failureReason` and stalls. A **stall** (an agent idle
     past the threshold — dropped connection / interrupt / machine-off) or a grossly outsized
     time/token consumer is a candidate **process lesson** (Kind: blocker | near-miss · Area:
     process), never a product finding.

   Open a cited source to substantiate a record; never enumerate `VERIFICATION.md`,
   `FEEDBACK.ndjson` or run records as the evidence path. When memory is off, or the recall returns
   nothing, report the episodic evidence as unavailable — do not fall back to reading the raw ledgers.
   This retrospective's own run is still open, so it is correctly absent. **Keep the result** —
   retain this recall's actual result unchanged, with the instant it ran: the exact query text and
   every returned record. Step 6 records it. Beside it, read:
   - `STATE.md` → durable decisions, the closure record and carried follow-ups — anything recording
     a decision-with-hindsight. Its `## Feedback (for retro)` notes project feedback the recall
     already returned: do not count it twice.
   - Any recorded blocker stops.
3. **Triage.** Keep only what carries a **lesson** — a mistake, blocker, near-miss, or misunderstanding
   worth not repeating. A finding that was a clean catch with no process lesson is **not** a retro
   entry (it already lives in VERIFICATION). Dedup against any existing `R<n>` entries.
4. **Distil + write** `RETROSPECTIVE.md` (`doc: retrospective`). One `R<n>` per lesson — **append**,
   never renumber:
   - **Kind:** mistake | blocker | near-miss | misunderstanding · **Area:** code | architecture | contract | security | process
   - **Stage:** refine | build | verify · **Owner:** the role/lane · **Raised by:** who flagged it
   - `aof work validate` holds this line on a live item: Kind, Area and Stage each start with one of
     the words listed above, and a qualifier goes after the word, as `near-miss (recurring)`; Owner
     must be present. A lesson with no meta line fails on all four. An archived item's lessons are
     flagged by `aof work doctor` and never rewritten.
   - **What happened** *(factual)* · **Why** *(root cause)* · **Lesson** *(what to do differently)* · **Refs:** the VERIFICATION `@finding-<id>` / ADR / commit / `observability/report.md` — **reference, never restate**
   - **Watermark first.** Before the first new `R<n>` is appended to a document, write
     `promotionFrom: <the next R number>` in its frontmatter (`1` for a new document). Lessons
     below it are legacy: never rewritten, never backfilled.
   - **Match before you write.** For each NEW lesson, run `aof memory recurrence "<the
     lesson's what-happened and lesson text>" --exclude <new lesson id> --json`, where `<new lesson id>` (`<item>/R<n>`) is
     the identity the new lesson is about to take. When `qualifying` names a reference, the meta
     line carries `**Recurs:** <item>/R<n>`; when it is null, the lesson has no Recurs field. The
     new incident keeps its own factual evidence and identity, and the prior lesson is not touched.
   - **Promoted to, always.** Every new lesson's meta line carries `**Promoted to:**` — `none`,
     `control:<qualified-id>`, `rule:<repo-path>` or `prompt:<repo-path>`, naming only a prevention
     that exists. A lesson with no completed promotion says `none`; never claim a planned control.
5. **Conditional.** If a milestone surfaced nothing worth a lesson, **write no doc** and say so —
   report no new lesson, leave every existing lesson body byte-identical, and invent no recurrence
   or promotion (absence is information). Never manufacture entries to fill the page. The
   `observability/` folder (when the opt-in is on) is written regardless — it is a diagnostic, not
   a lesson doc. A clean item ran both recalls all the same, so both observations of step 6 are
   still submitted.
6. **Record both recalls.** Once the lessons are written — or step 5 has found none to write — each
   of the two recalls above becomes one observation on the item this retrospective is for. From
   each recall's actual result, kept unchanged since it ran, take the exact query text and, for
   every returned record, its `item`, `id` and `recordType` (a lesson kind such as `near-miss`
   means `lesson`; any other word, such as `finding` or `run`, is the record type itself). Never
   re-run the recall to rebuild it. Write each observation to its own scratch file outside every
   work folder: `id` (a fresh UUID minted once per recall — two recalls, two ids; a retry reuses
   its id and `at`), `at` (the ISO instant of that recall), `edge`, `actor` `product-owner`,
   `query` (verbatim), `scope` and `records` — one `{item, id, recordType, verdict}` per returned
   record, each with an explicit verdict `honoured`, `departed` or `irrelevant`, never a default.
   - **The recall before triage** uses `edge` `retrospective-domain` and `scope` `{}`. `honoured`:
     the earlier lesson stopped a duplicate from being written, or earned a new lesson its
     `Recurs`. `departed`: it was judged close, and a new lesson was written anyway.
     `irrelevant`: neither. Submit it once:
     `aof memory record-recall <ref> --input <domain observation file>`.
   - **The evidence recall** of step 2 uses `edge` `retrospective-evidence`, `query` `""` and
     `scope` `{"item":"<ref>","area":"delivery"}`. `honoured`: a lesson cites the record.
     `irrelevant`: it carried no lesson. Evidence is never `departed`. Submit it once:
     `aof memory record-recall <ref> --input <evidence observation file>`.

   Memory may be off, and either recall may have returned nothing. An empty block is still
   submitted, as `"records": []`, and so is an empty evidence array: no verdict and no extra
   retrieval is invented.
7. **Index the authored records.** Run `aof memory ingest` only AFTER the lesson pass has
   authored `promotionFrom`, `Recurs` and `Promoted to`, and after step 6 has submitted both
   observations; this is safe when memory is off. Keep the shared Kind / Area / Stage / Owner
   vocabulary above.
8. **When the operator raises a concern, offer a project check.** One incident suffices.
   Cite the feedback or finding in the lesson. Reuse its identity (e.g. `01/R1`) and run
   `aof guardrail inspect 01/R1 --json` first. Reuse existing proposals and respect prior decisions.
   Search the returned fitness entries and project checks. If one missed the incident, explain the
   gap and repair that control. Otherwise choose the smallest reliable lint rule, static
   check or test using the project's existing tools.

   For a selected independent opinion, use the operator’s existing lesson and the matching
   `recommendations[].opinions[].id`. Add `--evaluation <opinion-id>` to the propose command.
   Supply only `control`, `fitness`, `check`, `registration` and `examples` for a check, or
   just the `guidance` object with `--guidance` for guidance or review. The recorded opinion
   supplies the other fields. Compare its assumptions and limits with the original evidence.
   Keep the same human approval and verification steps.

   Prepare a project-relative scratch JSON file with `source` (lesson identity), `wording`
   (verbatim correction), `cause` (inference), `scope`, `approach` (`repair` or `new`) and
   `rationale`. Include `control` (qualified fitness id), `fitness` (complete register row),
   `check` and `registration` (each with `path` and full proposed `content`, registration
   naming the check file), and `examples` (`reject` and `allow`, the two unique case names
   the normal runner will report). For judgement alone use `guidance`, explain why and
   omit the control through examples.
   Run `aof guardrail propose 01/R1 --input <file> --json`. Show the revision and proposed
   changes. Leave a bare guidance concern open. Keep a new lesson's `Promoted to` at `none`.

   Only the operator decides. Record their choice with
   `aof guardrail <approve|defer|decline> 01/R1 --revision <revision>`, adding
   `--reason "<why>"` for defer or decline. Feedback grants no permission to run scripts,
   install tools or change permissions. After approval, land the exact files and the
   `ARCHITECTURE.md` fitness row through project review. Only with separate execution
   permission and outside story work, run
   `aof guardrail verify 01/R1 --revision <revision> --run` for the approved suite only.
   If selection is unavailable, stop. Explain any wider test scope and obtain separate
   explicit approval before running it.
   Let successful verification write the promotion. For withdrawal, reverse the edits
   through review before `aof guardrail revert 01/R1 --revision <revision> --reason "<why>"`.
   Inspect again and report `protected` and the decision history.
9. **Where judgement remains**, inspect `aof guardrail inspect 01/R1 --guidance --json`.
   A scoped proposal can coexist with a check. Use the six fields through `rationale`
   with `approach` set to `guidance`. Add a `guidance` object with nonempty arrays
   `decisions` (phrases), `paths` (project directories or anchored patterns) and
   `phases` (refine, build, review or verify). State `mechanical` coverage and the
   remaining `judgement`. Include at least one literal `rule`, review `question` or
   independent evidence `claim`. Use `aof guardrail propose 01/R1 --guidance --input <file> --json`.
   Only the operator can approve, defer, decline or revert. Keep `--guidance` on each
   decision with its revision and any required reason. Apply approved rules or their
   withdrawal through `aof assets apply` after previewing with `--dry-run`. Report
   scope warnings. Guidance never uses `verify` or changes the check promotion.
</process>

<output>
Per item: created / updated / skipped-clean, with the `R<n>` count and a one-line digest of each
lesson; note whether an `observability/` snapshot was written (or skipped: `work.observability.enabled: false`). Of the work records, edit only
`RETROSPECTIVE.md` by hand. Step 6's two submissions append two recall rows to the item's
`FEEDBACK.ndjson`, and `aof work observe` writes the `observability/` folder. Keep any scratch
proposal outside the work records. The guardrail command owns its history under `.aof/`.
</output>
