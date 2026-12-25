---
aof-generated: true
description: Verify and accept a work item. Run this command whenever the operator asks for an item to be verified; never do its checks by hand. For spec milestones publish evidence-based sign-off and OUTCOME. For acceptance-criteria run scenario checks, record findings, sign off and capture lessons.
argument-hint: "<item ref> [--url <baseUrl>] [--autonomous] [--skip-code-review <reason>] [--skip-step <step> --skip-reason <why>] [--thinking <level>]"
aof-invocation: /aof:verify
aof-runtime: claude
---

Read the project testing guide at `work.test.instructions`. Keep the testing strategy in
the milestone SPEC.md under `## Testing`. Stories inherit it and may narrow their own checks
in STORY.md. Keep spec sign-off in SPEC.md and scenario evidence in VERIFICATION.md.
Do not add a per-item TESTING.md. Use focused checks to diagnose a fix, including runner
or host problems. Never launch a whole-tree trial to test a fix. Check for a resumable
checkpoint before editing a stopped run's checkout. Honour a declined gate across sessions.

Both delivery methods allow targeted regression by default. If the project sets
`work.test.gate.allowTargeted` to `false`, resolve any conflicting plan before running
tests. Honour an explicit full mandate in the guide. For a milestone compare
`aof test --suggest --item <ref> --base <revision>` against the reviewed plan
using the original base. Treat it as advisory. Resolve unknown coverage before
acceptance. For `Regression: targeted`, reconcile each required result and its
provenance. Run only missing, failed or stale checks on the final content with
`aof test <suite> --item <ref> --reason "<why>"`. Check prerequisites and use one
suite per invocation unless the runner supplies verified per-file counts. The
gate checks the records without launching the whole tree. Explain any need for
broader coverage, why resume cannot cover it and how it fits the remaining budget.
Keep all required controls, reviews and approvals. For a full gate, check host readiness,
expected duration and margin first. Never repeat a pending or refused launch request.

When `work.regressionPreflight` is true, before a counted full launch run
`aof work assess <ref>` and commit any plan change. Reassessing later repeats these checks.
Then run `aof test --suggest --item <ref> --json` without a base override. Use the gate's
same checkout and `--config` throughout. Finish record writes, including recall
feedback, before the preview and keep the checkout stable. Check host load and
runner availability. Run only `reconciliation.due` in bounded batches with
`aof test <files> --item <ref> --expect-content <tree> --reason "regression preflight"`.
Set `<tree>` to the preview's `reconciliation.content`. Stop on drift or failure,
resolve it and preview again. Use one file at a time without per-file counts.
Even a selection covering every suite must pass first.
Save the full named batch result with `--json`. Review every suite and case
in `report.failures` before fixing a red batch. A log tail can omit failures.
On `regression-gate-runner-refused`, resolve the host condition and retry the
same command, preserving `--resume`. A `regression-gate-stale` at acceptance
requires checking the current content and repeating preflight and the gate.
A held launch spends no attempt. The full gate still supplies the final verdict.

Resolve the exact scope with `aof work find <ref> --json`. Use the milestone's recorded
delivery, ignoring today's project default. Stop on unavailable or invalid delivery.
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

Verify the milestone directly against every ID in SPEC.md `## Acceptance`. Use the current
assessed loop verify run. Without one, check `aof work assess <ref>` first and use
`aof work start <ref>` for new work or `aof work resume <milestone>` for a paused loop.
Let that loop dispatch verification. Never nest a driver or substitute a hand-written run. Keep required
reviews and controls. No story walk, .feature, PLAN.md, VERIFICATION.md or RETROSPECTIVE.md.

1. Before collecting proof, checkpoint STATE.md, preserve feedback and machine records,
   and record material choices or assumptions in DECISIONS.md only when needed. Reassess
   any changed contract or decisions. The governing session drafts or checks OUTCOME.md
   against the shared template with `## Delivered`, a `###` per capability and one line of product
   state. Include actual assumptions and gaps. Only for a real lesson add `## Lessons`
   with a stable `### R1 · Check descending exports`, Kind, Area, Stage, Owner, promotion
   status, Lesson and Refs to the original evidence. Follow this format for real entries.

   `**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Promoted to:** none`
   `**Lesson:** Compare exported rows against the visible sort.`
   `**Refs:** FEEDBACK.ndjson:1 (f-12)`

   Omit empty sections and skip a separate retrospective. A changed revision or
   tested tree requires fresh proof.
2. For `human` results the loop asks before verify, even in autonomous mode. Show the
   actual question via `aof work questions`. Only the operator may issue
   `aof work answer <ref> "Approve"` or `"Reject"`. Wait for the recorded answer.
   When no loop is asking, put the question to the operator in this conversation and record their answer
   with `aof work approve <ref>` or `--reject`. A request to verify does not answer it.
   Keep approved drafts unchanged. If the tested tree changes, have the loop seek
   fresh approval. Missing, withdrawn or rejected approval blocks acceptance.
3. Read `work.test.instructions`. For `test` results run the suite containing the exact
   named case with `aof test <suite> --item <ref> --reason "<why>"`. For `agent` results
   perform each check on the actual change. Save a JSON array outside the tested tree,
   using the real procedure, observation and `pass` or `fail` for each ID, for example
   `[{"id":"order","procedure":"Compare CSV to descending view","observed":"19, 7","verdict":"pass"}]`.
   Submit it via `aof work status <ref> --run <verify-id> --observe <file>`.
4. Run `aof work regression-gate <ref>` on a clean tree and inspect
   `aof work status <ref> --evidence --json`. Report gaps and repeat stale or failed
   checks after fixes. No skip or prose verdict can supply proof. Once all pass,
   `aof work status <ref> done` writes Sign-off in SPEC.md and publishes OUTCOME.md.
   Check matching receipts. Retry the same close after interruption. Never sign by hand.
   Run `aof memory ingest` after acceptance when lessons exist.

**Other work, including `acceptance-criteria` (alias `acd`) and legacy milestones**

<objective>
Confirm a work item is truly done, then accept it. Run the automated suite and the agent-runnable
checks; pull the human in ONLY when a scenario genuinely needs one (`@uat`).

Acceptance checks the owner's current decision review independently of code review.
A generic step skip cannot clear it. On a missing review show `aof work drive decision-review <owner>`.

In DECISIONS.md use `- **Stage:** refine` for design choices, `- **Stage:** build` for
implementation choices and `- **Stage:** verify` for verification choices. A change to a
design choice needs a superseding refine decision even if discovered later.
</objective>

<config>
Read `.aof/aof.config.json` → `work.dir`, `work.agents`, `work.ui.baseUrl`. Parse `$ARGUMENTS` into the
**ref**, optional **`--autonomous`**, an optional **`--url <baseUrl>`**, an optional **`--skip-code-review "<reason>"`**, an optional repeatable **`--skip-step <step>`** with its **`--skip-reason "<why>"`**, and an optional **`--thinking <level>`**. Resolve the ref by
running `aof work find "<ref>" --json` (never glob `**/*.md`), then detect which verification lanes
are in scope — `@executable`, `@manual`, `@uat`. The **design-review base URL** = `--url` if given,
else `work.ui.baseUrl` (may be absent — ACD never boots the app; the project serves it).

The ref may be a **milestone**, a **story**, a **uat session**, a **spike**, or a **chore**. A uat
session (`type: uat`) is a cross-milestone acceptance gate: its record doc is its own `SESSION.md` (not
a milestone `VERIFICATION.md`), and the scenarios in scope are the `@manual`/`@uat` ones across the
milestones it accepts (its `depends:` list). Run one integrated **regression sweep** (green) before
the manual/human lanes: a single `aof test --all` for the whole session, never one run per
accepted milestone. When the content has not changed since the newest gate run, that sweep is answered
from the gate run's record, and the answer is the evidence. The same
steps below apply — just write to `SESSION.md` and read scenarios across the accepted span.

**Spike/chore dispatch (ADR-003) — skip straight to `<spike-chore>` below.** A `spike` or `chore` is
verified on its **own per-type criterion**, never through the `<process>

**Testing step.** Read the file named in `work.test.instructions` before running anything. Choose the suites
from those instructions and the changed files, then run `aof test <suite>… --reason "<why these suites>"`.
Use `aof test --suggest` to check importers and path mentions; it cannot see paths built from fragments
or source-to-source reach through the application assembly. State any deliberate exclusions by
suite name in the recorded reason. After a fix, check what the fix changed with `aof test --failed`.
Never run `aof test --all` in story work: the whole tree is the regression gate's.

` steps below (no
`@executable` suite, no `@manual` scenario run, no design conformance, no human `@uat` step — neither
type carries a behavioural contract, and a chore/spike folder legitimately has no `tasks/`/`.feature`
to run). Detect the type from `aof work find` and branch there first.

**Execution mode.** `work.agents.mode` governs: under `orchestrated` (the default when the key is
unset) you decide whether a check is run in this session or handed to a helper, as
`.aof/guides/delegation.md` describes; under `solo` you start no helper. Either way **this session
writes every record** — `VERIFICATION.md`, `OUTCOME.md`, `STATE.md` and the status — and a helper
only runs a check or returns a judgement.

**`--thinking <level>` is a STOP, never a setting.** This session's effort was fixed when it started:
the Agent tool takes a model but no effort, and only `/effort` changes a running session's, which
this command cannot type for the operator. So when `$ARGUMENTS` carries `--thinking <level>`, STOP
before the run is minted and before any work starts, and print what to do: run `/effort <level>`
(spelling `extra-high` as `xhigh`; `low`, `medium`, `high`, `xhigh` and `max` are typed as
given), then re-run `aof:verify` without `--thinking`. Say plainly that the session's effort was NOT
changed, and that a helper this session starts inherits the session's effort unless
`work.agents.effort` pins it. A level outside the six accepted spellings — `low`, `medium`,
`high`, `xhigh`, `extra-high`, `max` — is named as unknown, with those six listed. Never report
an effort as set when it was not. (A loop-driven session is launched at its effort by
`aof work loop --thinking`, and is never handed this flag.)

**Code review at acceptance (222/03).** A story owes a code review when settings carry
`work.agents.codeReview`, or when the loop run that built its current change had code review on.
Its `done` is then refused `code-review-missing` until a clean code review is recorded for that
change. The refusal is the status verb's, never this procedure's to judge: read it as a finding about
the story and name its remedy, `aof work drive review <story>`, or `aof:review <story>` for a story the
operator built. **`--skip-code-review "<reason>"` is the operator's skip for ONE story.** Pass it
through unchanged as `aof work status <story> done --skip-code-review "<reason>"`, which accepts the
story and writes the reason into its record. A skip with no reason is refused, and nothing is
accepted. On a milestone ref the flag is refused: the status verb answers `code-review-skip-scope`,
naming the stories that owe a code review. Report that refusal and stop, accepting nothing.

**A plan's required steps at acceptance (229/03).** When the item's plan (`execution/plan.json`)
requires a `security-review`, a `benchmark` or an `approve`, its `done` is refused `plan-step-missing`
until that step has a passing record. A story with no plan of its own owes the story steps its milestone's
plan requires. The refusal names each step, the plan's reason for it and the verb that records it, none of
which needs a loop: `aof work drive review <story> --lens security` (add `--since <commit>`,
the commit the story was started from, when no recorded build names its change or the recorded change is
stale), `aof work benchmark <ref>` and `aof work approve <ref>`. Run a missing security review or
benchmark yourself with its verb. **`--skip-step <step> --skip-reason "<why>"` is the operator's waiver**:
pass it through unchanged on `aof work status <ref> done`, which writes the reason into the item's record.
An `approve` is never skipped (`step-not-skippable`), and it is always the operator's decision.

**The operator asking you to verify this item is their approval of the step before verify.** They typed this
command, or asked for the verify in this conversation. Once every other check has passed, record it yourself,
`aof work approve <ref> --as "operator, asked for verify"`, and say so in the report. Never hand them the
command to type. The request is not theirs, and approves nothing, when `AOF_RUN_ID` is set, when `--autonomous`
was passed, or when another command, session or agent asked. Then finish everything else, leave the item
`in-review` and ask "Do you approve <ref>?" with the plan's reason. A driven session only reports it. An
approval before another step, a `human` result and a `@uat` scenario are never covered by the request: ask each
as a plain question. When the operator answers in this conversation, record their answer (`--reject` for a no).

**Never pass `--skip-step` yourself**, under `--autonomous` too: set the item aside and report the refusal with its remedy.

**Autonomous verification (`--autonomous`).** Run all automated and agent-run checks, including
those on stories with human acceptance pending. Settle judgement calls from the project record,
the chat and research. Record each decision with its evidence in the milestone's `DECISIONS.md`
(the standalone story's own register when applicable), copying the entry from
`.aof/templates/work/milestone/DECISIONS.md`. Its Taken names a real session: `run $AOF_RUN_ID` in
a driven session, or `session $CLAUDE_CODE_SESSION_ID <instant>` in an interactive Claude Code
session. A chat pointer in Evidence uses the same session form. Triage and route each finding
using the findings step and include its route in the decision entry.

Run each `@manual` check yourself. Start the local apphost, seed disposable test accounts and
write dev-only configuration and generated test secrets as needed. Check current permissions
and use supported local tools. Never expose secrets, change shared environments or take
an action that cannot be undone without authority. Restore local state after the check.
A previous deferral is evidence to investigate, never a requirement for human acceptance.
Record the actual outcomes in VERIFICATION.md and leave failed or unrun checks open.

Ask once only for a personal credential or a product decision the evidence cannot settle.
For credentials, request sign-in through the provider, never the credential itself.
Check `aof work questions` and reuse an existing question across retries and resumes.
Continue all independent work before waiting. Report each block with its
story at the end. Include the token for any question the operator can answer. Never call
`AskUserQuestion` except at the end stop, for a question that completely blocks. Walking away from
an interactive Claude Code session needs Claude Code's auto permission mode, because the session
otherwise stops at its first permission prompt. Loop workers already launch with
`--permission-mode auto`.

Defer the human acceptance step for each story with outstanding `@uat` scenarios. Leave that
story `in-review` pending human sign-off. Skip brokering those scenarios and
continue with its siblings. Accept every other story that passes its gates. Keep the milestone
open while a story awaits acceptance. Report the outstanding sign-offs together at the end,
naming each story and its scenarios. Without the flag, broker human acceptance as directed below.

A story refused `code-review-missing` is set aside and left `in-review`. **Never pass
`--skip-code-review` yourself**: the skip is the operator's alone, and `aof work loop` never passes it.
Report each such story at the end with the exact skip command,
`aof:verify <story> --skip-code-review "<reason>"`, beside the code review that would clear it.
</config>

<spike-chore>
**Spike → finding-recorded (ADR-003).** Read the spike's `SPIKE.md`. The close criterion is the
`## Finding` section alone:
- **Accept** when `## Finding` is present and filled with a real, resolved finding (not empty, not
  absent, not a placeholder/template stub). Cite the recorded finding as the close
  criterion in the report — a spike carries no separate `VERIFICATION.md`; `SPIKE.md` is its whole
  record, so nothing else is written. Run **no scenario suite** and report **no "tests green" step** —
  the spike's code is a throwaway prototype, not shippable behaviour. **A spike carries NO
  `OUTCOME.md`** — a stated decision, not an omission (story 80): its whole deliverable is the recorded
  `## Finding` — knowledge, not system state — so there is nothing an outcome would say that
  `SPIKE.md` does not already say. Accept it with `aof work status <ref> done` (the verb stamps
  `updated:` itself).
- **Decline** when `## Finding` is empty, absent, or placeholder-only. **Placeholder = unfilled**: the
  section is placeholder-only if its body is (or still contains) the shipped template stub — the
  angle-bracket text `<the answer, and the evidence/reasoning behind it>` — or *any* residual `<…>`
  angle-bracket placeholder, or a bare stub like "TODO"; a finding still holding the template's own
  placeholder has not been filled. Report the finding as unresolved and leave `status` unchanged,
  stating plainly what is missing (heading absent / body empty / body still the `<…>` stub) so the
  owner knows what to fill in before re-running `aof:verify`.

**Chore → checklist + validate-green (ADR-003).** Read the chore's `CHORE.md`. The close criteria are
**both**, together:
1. Every box under `## Definition of Done` is ticked (`- [x]`), none left `- [ ]`.
2. `aof work validate` (scoped to the chore, or the whole stream if scope is ambiguous) reports
   **PASS** — no regression.
- **Accept** only when both hold: cite the ticked checklist and the green validate as the close
  criteria in the report. Run **no `.feature` and no behavioural-verify step** — a chore carries no
  acceptance scenarios by design. **Then author the chore's `OUTCOME.md`** (story 80) — a chore's tick
  is an ACT ("pinned the rendered tree `text eol=lf`"), its outcome is the STATE that ticking made true
  ("the rendered tree is byte-stable across platforms"), and it is the state a later reader needs.
  Instantiate it from `.aof/templates/work/shared/OUTCOME.md` into the chore's own folder (leading
  marker stripped) and fill **`## Delivered` alone** — one `### <Capability name>` plus one line of
  product state; Assumptions and Gaps stay optional and are normally empty. This does NOT turn the
  chore into a story: the deliverable is still the ticked checklist, plus one statement of what the
  ticking made true. `CHORE.md` stays the identity record — `recordDoc` never resolves to
  `OUTCOME.md`. Accept it with `aof work status <ref> done` (the verb stamps `updated:` itself).
- **Decline** when either fails: an unticked box, or a red/failing `validate` (or both) — report which
  gate(s) failed (name the unticked item(s); quote the validate finding) and leave `status` unchanged.

Neither path runs `aof:validate <ref>`'s milestone-acceptance/retrospective machinery (progress_tracking
below is for milestone/story/uat only) — a spike/chore closes standalone, on its own record doc.
</spike-chore>

<process>
Record results in the milestone `VERIFICATION.md` (or, for a uat session, in its `SESSION.md` — its
`## Live / environmental checks`, `## Findings`, `## Sign-off / verdict`). **Write only the sections
that have content** — no empty "None" placeholders (absence of a section is information).

1. **Automated + agent-run (always; no human).** Run the `@executable` suite + fitness functions and
   confirm green. For each `@manual` scenario (agent-runnable — run a command, hit an endpoint, inspect
   state), execute it — in this session, or through a helper that can run commands
   (`.aof/guides/build.md` covers `@manual` evidence) — and record procedure + result + a
   `verifies →` pointer under **## Verification evidence**. Never restate the outcome.

   **Scope the suite to the item.** Verifying a **story** runs that story's own scenarios + the fitness
   functions. Under full regression, the full suite runs **once**, at the **milestone** gate,
   where the per-story commits make bisecting a cross-story poisoner mechanical. Re-running a long lane
   per story multiplies its cost by the story count to catch a class of defect that only has to be
   caught before the branch merges. If a story's own scenarios can't be selected from the suite, say so
   and run the narrowest lane that contains them — never silently widen to everything. The honest cost:
   a poisoning story is caught at the gate, not immediately, and may need rework after being marked
   done. That is the intended trade, not an oversight. **At the milestone gate that full run is
   `aof work regression-gate <NN>`, and its recorded row is what the accept door reads** — see the
   regression gate under `<progress_tracking>` below.

   **Design conformance (UI items) — render → hand to a judge → run the browser checks (ADR-001/002/003).** When
   the item has UI (a `DESIGN.md` / frontend surface), run the design-conformance review and log every
   divergence as a **design-gap** finding (step 3). This session is the only party that bridges
   "run the browser" to "judge the result" — it renders, then hands the screenshot to a read-only
   judge; the judgement itself follows `.aof/guides/design.md`. A green `@executable` suite does **not** prove design fidelity (the litmus keeps
   visual fidelity out of the `.feature`), so catch the drift here. The step:
   - **An approved canvas first (198/ADR-006).** Before the precondition below, read `DESIGN.md`
     for a canvas page link (`<canvas link>#page-<page>`) it names as **awaiting approval**. Under `--autonomous`, judge that surface against its
     binding checklist and name the canvas as still awaiting approval in the hand-back. Leave the
     canvas pending without asking for approval or importing frames. Without the flag, put
     each one, with its readable canvas version, to the operator before the fidelity judge runs, as one question that carries the
     link, "Approve these mocks?", answered **Approve** or **Later** (one question per ask in a
     driven session).
     - **On Approve,** resolve the system `work.ui.designSystem` names (an `artifact` link is the
       system; a `name` is the one Design System you can open with exactly that title, and no
       match or more than one is a stop naming every candidate's title and link). Read back the
       canvas's `project/canvas.json`, every board on the milestone's page, every component those
       boards mount with `<dc-import name="X">` (the sibling `project/X.dc.html`, transitively), `project/ds/*/tokens.json`
       and the type's `artifact-type/dc-runtime.js` into one scratchpad directory, keeping their
       published paths. Pin every read to the reviewed revision. If its files are unavailable or
       any receipt differs, present the current version for fresh approval before importing. Then run `aof design-system mocks import <pulled-dir> --item <NN> --canvas
       <link> --canvas-version <approved-version> --pulled-canvas-version <read-back-version> --page <page> --system <link> --system-version <version> --approval
       "<reference>" --json`, then `aof design-system mocks capture --item <NN> --json`, where `<page>` is
       the link's own page id, and name the frames in `DESIGN.md`. **Those frames are the baseline handed to the judge.** A refusal
       from either verb is a stop: report it.
     - **On Later,** nothing is imported, and the binding checklist stays the baseline the judge
       is handed.
   - **Renderability precondition — evaluated BEFORE any render is attempted, and before any helper is started.** Resolve both halves: **(a) a base URL** — `--url` when given, else `work.ui.baseUrl`; and **(b) a renderer** — `work.ui.renderer` when declared, else the highest-revision Chromium found by GLOBBING the platform's `ms-playwright` cache. Glob it, never template a path: the cache layout is not stable (`chromium-1187 → chrome-win`, `chromium-1234 → chrome-win64`, plus `chromium_headless_shell-<rev>`), so a templated path is a bug with a release-number fuse. **Resolvable means EXISTS AND IS EXECUTABLE**, not merely that the key is set — a declared path that is not there is this precondition's finding, named with the path that failed, rather than a render-time crash. If either half is unresolved, or the surface declares no `Route`: **attempt no render at any breakpoint** — record the reason naming the missing key, the missing binary or the missing `Route`, return `INCONCLUSIVE`, start no judge and run no browser check, and continue the gate. The precondition is per surface, so a surface that resolves is still rendered and judged when a sibling surface does not.
   - **Render** each DESIGN surface by driving the resolved renderer directly, one render per breakpoint — `<renderer> --headless=new --disable-gpu --hide-scrollbars --window-size=<W>,<H> --screenshot="<absolute forward-slash path>" "<baseUrl><Route>"`. The output path is made absolute and forward-slashed on every platform before it is passed. A render that exits non-zero, exits zero but writes no file at the named path, writes a zero-byte file, or does not return within the step's own wait is `INCONCLUSIVE` with that failure recorded as the reason.
   - **Breakpoints.** Take the render at the defined breakpoints — the `390` / `768` / `1280` default (mobile / tablet / desktop), DESIGN-overridable per milestone (a surface's `DESIGN.md` may state its own widths). The breakpoint's width is what `--window-size=` carries, so each breakpoint is one invocation at its own width and one screenshot at its own output path; a render that dropped the width would be rendering a different surface than the one being judged.
   - **Playwright stays off the dependency list.** It is NOT a `package.json` dependency and does not become one — the render above drives an already-cached browser binary (browser availability is a build-time `@manual` confirmation, never a refine blocker or a hard dep). The browser checks are untouched: the Playwright harness is still run and still owns the `toHaveScreenshot` regression.
   - **Hand off to a judge.** In orchestrated mode, start `aof-judge` to JUDGE the rendered screenshot it is handed (the ADR-001 hand-off) — give it `.aof/guides/design.md` as its lens, the screenshot path(s) and the conformance baseline (the committed mock under `mocks/` and/or the binding checklist), and have it return the region-by-region verdict. Do NOT instruct the judge to run the browser itself — it has no shell; it only judges the screenshot it is handed. In solo mode, judge the screenshot yourself against the same baseline, by the same lens — from the screenshot, never from the component code.
   - **Run the browser checks.** Run the browser harness / regression / a11y as `.aof/guides/behavioural-review.md` describes — the Playwright harness, the `toHaveScreenshot` visual-regression that locks the approved baseline, and the optional axe-core-via-Playwright a11y lane. These need a shell: run them in this session, or hand them to a helper that can run commands, never to `aof-judge`.
   - **Verdict.** The verdict is `CONFORMS` / `GAPS` / `INCONCLUSIVE`. It is `INCONCLUSIVE` when no base URL / screenshot is available or no baseline exists (no committed mock AND no binding checklist). A DESIGN surface with no renderable `Route` collapses to `INCONCLUSIVE` naming the missing `Route`. Name the missing baseline as the gap rather than inferring from component code — never read the component code and call it a `CONFORMS`/`GAPS` verdict; the honest answer is `INCONCLUSIVE` + "produce the missing baseline / render".

   **The design system's re-sync (198/ADR-007) — a milestone's accept only, and only when
   `work.ui.designSystem.mode` is `owned`.** The code is the system's source of truth: at a
   milestone's accept the session re-syncs the system from the code, then checks that nothing
   drifted. It does not run when a story is accepted: the milestone's accept follows. With `"mode":
   "reference"` nothing is re-synced and nothing is published to the system, whatever the code
   holds: the system is its owner's. Nothing is ever written from the system back to the code. The
   steps, in this order:
   1. **Resolve the system (ADR-005 §4).** An `artifact` link is the system. A `name` is the one
      Design System you can open whose title equals it exactly. No match, or more than one, stops
      verify before anything is published: name `name`, and every candidate's title and link.
   2. **Read the system's `tokens.json` back** into the scratchpad, with its version, and run
      `aof design-system check --tokens <it> --json` against the configured `source`.
   3. **When it drifts**, run `aof design-system tokens --merge <it> --out <file> --ref <the
      accepted commit> --json`. Drift before the re-sync is the expected input, and is not a
      finding: the code moved, and the system follows it.
   4. **Record it before publishing,** under `## Design-system re-sync` in `VERIFICATION.md`: the
      system's link and its version, and what the merge changed, added and removed, as its `--json`
      answer lists them.
   5. **Publish the merged tokens** to the system, with the type's own procedure, keeping
      `"editing": "code"`. Each component `DESIGN.md`'s `## Design-system changes` names has its
      README and preview updated from the milestone's committed mocks, and is published with the
      tokens.
   6. **Read the tokens back and run `aof design-system check` again,** recording the new version
      under `## Design-system re-sync`. Drift this second check still reports is logged under
      `## Findings` with the check's report, and triaged in the findings step like any other finding.

   When the first check exits 0 and `## Design-system changes` names no component, nothing is
   published: `VERIFICATION.md` records the system as in sync at its version. When it exits 0 but
   `## Design-system changes` names a component, there is no merge: each named component is
   updated from the milestone's committed mocks and published, its tokens untouched, and the
   record and the second check follow as above.
2. **Human acceptance — only if `@uat` scenarios exist.** Broker it in this session: **stop and
   prompt the user** to perform each `@uat` procedure, then record their result + sign-off under
   **## User sign-off**, one bullet per task in the form
   `- **<story ref> task <NN> — <title>: PASS** (<who>, <date>)` — the form the move to `done` reads. Skip this step entirely when there are no `@uat` scenarios (most
   technical/foundational milestones — so the user is not pestered for nothing).
3. **Findings.** Log each defect/gap found in either step under **## Findings** (id, observed, type,
   severity, triage, routed-to, status), with the **id ALONE in the first cell** — that is what makes
   the block a register a check can read. Triage (`.aof/guides/framing.md`): **blocker** → new `@bug` (+ `@finding-<id>`)
   task scenario + fix (back to `aof:build`); **non-blocker** → defer to backlog; **design-gap** →
   the `DESIGN.md` rule is set first (`.aof/guides/design.md`). Findings live in `VERIFICATION.md`, never in a task folder.

   **Developer handback on a blocker decline.** After recording the finding and its new `@bug`
   task, return a declined story that is `in-review` to development with
   `aof work status <ref> in-progress --if-applicable` (the story ref); a story already
   `in-progress` stays there, and the flag reads that as data, not a refusal.
   Use the status verb, never edit frontmatter directly, and check that it succeeded before
   reporting the handback complete.
   Record the decline and routing in the accept decision. This status is the loop's durable
   instruction to run `aof:build` next, including after restart; a story genuinely awaiting
   review stays `in-review`. Missing human sign-off alone is not developer rework.
   A recorded decline with findings routed completes the verify procedure; it is not a phase
   execution failure, even though the story has not been accepted.

   **Recall prior findings at triage.** Before a finding's triage is decided, refresh the index and
   recall the stream's earlier findings: first `aof memory ingest`, then
   `aof memory recall "<the finding's text>" --kind finding --block` — across the whole stream,
   with no item and no stage filter. The candidates support the triage and never decide it: compare
   each by cause and evidence, excluding the finding's own identity (its `item` and `id`). A
   candidate with the same cause and evidence is cited as the prior occurrence (`<item>/<id>`) and
   the new finding stays open for its owner — a match is never closed automatically; otherwise record
   a distinct incident and say why. A bare `F-` id on another item is not a duplicate by id alone.
   Finding ownership stays with this session. **Keep the result; capture it once, when the triage
   decision is made.** Retain the recall's actual result unchanged — the exact query text and, for
   every returned line, its `item`, `id` and `recordType` — and never re-run the recall to rebuild
   it. With the triage decided, write the observation to a scratch file outside every work folder:
   `id` (a fresh UUID minted once for this recall — a retry reuses it and `at`), `at` (the ISO
   instant of the recall), `edge` `verify-finding`, `actor` `verifier`, `query` (verbatim),
   `scope` `{"kind":"finding"}` and `records` — one `{item, id, recordType, verdict}` per returned
   line, the finding's own identity included, each with an explicit verdict `honoured`, `departed`
   or `irrelevant`, never a default. Submit it ONCE on the item being verified:
   `aof memory record-recall <ref> --input <triage observation file>`. An empty block is still
   submitted, as `"records": []` — no verdict and no extra retrieval is invented.

   **Who fills the `id` column, and when.** Reviewers report findings UNNUMBERED — an ordered list,
   one line each — and you number them here.

   **The single writer allocates ids at the moment of landing them in the register** — for a `VERIFICATION.md` that is the session running `aof:verify`, already the sole author of the record documents. Nobody is asked to check first, because a stale read is impossible when there is no second reader.

   That is the prevention, and it is not a restatement of "check the register first" — that
   countermeasure is not weak, it is **unsound**. An architect executed it exactly: read the
   register's last entry, saw `D-28`, allocated `D-29` — and collided anyway, because `D-29` had been
   allocated hours earlier in a concurrent lane. **A stale read looks exactly like a fresh one**, and
   concurrent story dispatch makes that the normal case rather than the unlucky one.
   `register-duplicate-id` (`aof work doctor`) is the **residue-catcher, not the prevention**: the
   rule prevents the collision and the check proves the rule held. The check alone is never
   sufficient — it reports a collision two lanes have already written.

   **Record the red probe per declared control.** Under **## Fitness functions** — a CITING register,
   one row per `FF-NN` declared in the sibling `ARCHITECTURE.md` — record `id | enforced by | result |
   red probe`. The `red probe` cell records what was changed to make the control fail, and the message observed.
   An untouched template placeholder is a MISSING probe, not a recorded one. This catches an assertion
   nobody has ever seen fail, and the boundary is the SAME paragraph the template ships, word for word:
   - This field does NOT catch a fabricated probe, which no declarative model catches.
   - This field does NOT reach any assertion that is not a declared control — the obligation reaches `FF-NN` ids alone, never every scenario in every `.feature`, and never an assertion inside a behavioural suite.
   - This field does NOT record whether the probe was performed on the bytes that actually shipped.
   - This field does NOT survive a reflow of its own placeholder: the check compares the probe cell against one frozen literal, so a placeholder that gains an extra internal space reads as a RECORDED probe rather than a missing one.

   **Cite another item's id as `m?<itemRef>/<ID>`** — the `m` prefix is optional, because both spellings are real — **and cite only ids that resolve**: a bare id is addressable only inside its own item's documents, so a cross-item citation carries the ref.
4. **Gate.** Run `aof:validate <ref>`; require **PASS**. Then apply the accept rule yourself, because
   no gate applies it for you:

   **Do not accept an item whose `ARCHITECTURE.md` register declares a control that does not resolve** — marker or no marker. Nothing refuses the transition for you: `aof work doctor <ref>` reports each one as `control-unresolved`, a standing `pending` marker downgrades it to `warn`, and a warn-only doctor result does not fail `aof:validate`. What clears it is landing the file or dropping the declaration, never re-marking it `pending`.

   So run `aof work doctor <ref>` and read the `control-unresolved` findings at BOTH severities before
   you set `status: done` — the marker changes what doctor prints, never whether the control exists.
5. **Retrospective (conditional).** Run `aof:retrospective <ref>` — the retrospective session: it
   triages the milestone's STATE `## Feedback (for retro)` notes + the VERIFICATION findings + any
   blocker stops, and distils the lessons into `RETROSPECTIVE.md` (no doc if the run was clean).

   **EVERY STORY GETS ITS OWN `RETROSPECTIVE.md`, IN ITS OWN FOLDER — nesting is not a reason to
   skip it (story 85).** Accepting a story runs the session on THAT story's ref, so the doc lands
   beside its `STORY.md`; accepting a milestone runs it on the milestone, whose retro carries the
   milestone-level lessons. They are different documents answering different questions, and a
   reader of one story finds nothing of that story in the milestone above it. Measured before story
   85: 57 `RETROSPECTIVE.md` at driver level and **zero** under `stories/`. The conditional is
   unchanged — a story that surfaced nothing worth a lesson writes no doc, and says so. Then
   **fold the just-written lessons into memory**: run `aof memory ingest` so this milestone's
   `R<n>` entries + `ADR-NNN` blocks become recallable in the next milestone's `aof:refine`/`aof:build`
   (a no-op when memory is off — safe to run always). Then **archive** the STATE `## Feedback (for retro)`
   section as part of the compaction — its lessons have graduated, exactly as durable decisions graduate
   into ADRs.
6. **Outcome (every DELIVERING item — 39/ADR-004/ADR-006, widened at story 80).** At the SAME juncture
   as step 5 (STATE compaction / RETROSPECTIVE / `memory ingest`), instantiate `OUTCOME.md` from
   `.aof/templates/work/shared/OUTCOME.md` (leading-marker stripped, exactly like any scaffolded doc)
   if the item's own folder does not already carry one, then **author it yourself** — never hand this
   to a helper (helpers with `Write` and have been observed to clobber records and
   fabricate decisions — the exact failure mode this artifact exists to counter).

   **THE ONE-WRITER RULE, STATED AS WHAT IT PROTECTS (story 85).** 39/ADR-004's threat model names a
   SUBAGENT, and that is the whole of it: a record doc is authored by the **main-session govern
   command that ACCEPTS the item**, and by nothing else. `aof:verify` is one such command;
   `aof:assimilate-code` is the other, and it reaches `status: done` in its own step without ever
   meeting this prompt — so it authors the same two records, under the same type table below. A
   subagent still may not, ever. The rule was never "only `verify.md`"; that was its implementation,
   and an accepted story that structurally could not carry the record every other accepted item
   carries is what the distance cost.

   **Which types get one, and which do not — both halves are DECISIONS, not omissions.** An omission
   reads as an oversight and gets "fixed" by the next person to notice it, so each answer is written
   here:
   - **`milestone`** — authored, when accepting a milestone whose stories are all done.
   - **`story`** — authored, whether it sits under a milestone or is parentless. A parentless story
     delivers a capability with no milestone above it, so without one the delivered state is
     recoverable only by reading its accept block.
   - **`chore`** — authored. A chore's tick is an ACT ("pinned the rendered tree `text eol=lf`"); its
     outcome is a STATE ("the rendered tree is byte-stable across platforms"), which is what a later
     reader needs. This does NOT turn a chore into a story: the deliverable stays the ticked
     `## Definition of Done`, and the outcome adds `## Delivered` alone — Assumptions and Gaps stay
     optional and are normally empty.
   - **`spike`** — **none.** Its whole deliverable is a recorded finding in `SPIKE.md` `## Finding` —
     knowledge, not system state.
   - **`uat`** — **none.** Its deliverable is a verdict in `SESSION.md` over items that already carry
     their own outcomes, so an outcome here would index the same capability twice under two items.

   Fill each section as **product state, never motive**:
   - `## Delivered` — one `### <Capability name>` per capability this item now provides, each followed
     by ONE line stating what the system now IS ("`warnings_delivered` is written only by test
     fixtures; no production path populates it"), never why it was built ("for testing purposes" is
     reasoning, not an outcome — that belongs in `RETROSPECTIVE.md`).
   - `## Assumptions` — a `- **<assumption>** — <condition>` bullet under the nearest-preceding
     capability for each condition its delivery rests on.
   - `## Gaps` — one `### <declared-but-unfilled surface>` per gap this item declared but did not
     fill, each carrying `**Status:** open` (or `discharged`) and `**Discharge condition:**` — the
     condition that stops the gap being true. Leave NO residual `<…>` placeholder in any section.

   **A milestone's outcome is AUTHORED, never a concatenation of its stories'.** The aggregation
   happens in the INDEX — `aof memory ingest` unions every item's records into one recall surface
   — so a milestone that restates its stories' capabilities writes one fact twice, and every recall
   then has to dedupe it. State what is true AT THE MILESTONE LEVEL that no single story's outcome
   states alone; where a story states a capability whole, CITE it as `m<NN/SS>/<id>` rather than
   repeating it.

   `OUTCOME.md` stays an ADDITIONAL artifact for every type, never the record doc — `SPEC.md` (or
   `AOF.md`) / `STORY.md` / `CHORE.md` stays the item's identity record, validate still runs on the
   identity record, and `recordDoc` never resolves to `OUTCOME.md`.
</process>

<progress_tracking>
Accept only when validate passes and **no blocker finding is open**. **`aof work status <ref> done` is
how an item is accepted** — never a hand-edited `status:` line: the verb checks the move against the
lifecycle, stamps `updated:`, and publishes the acceptance to the board and the fleet. `done` is
reachable from `in-progress` or `in-review` and from NEITHER `not-started` NOR `blocked` — so an item
nobody ever started cannot be accepted, and a blocked one must be unblocked first. If the verb refuses,
read it as evidence about the item (it never started; it is still blocked), never as a reason to edit
the file by hand. Whether a STORY has been through `aof:build`'s Review gate stays YOUR gate here:
a story you are accepting should already read `in-review`.
- **Story** — `aof work status <ref> done`; tick its box in the milestone `SPEC.md` `## Stories`.
  A story that owes a code review is refused `code-review-missing` here. Pass the operator's
  `--skip-code-review "<reason>"` through when they gave one, and never add it yourself.
  A story whose plan requires a step with no passing record is refused `plan-step-missing`, and a
  milestone likewise for its `benchmark` and `approve`. Pass the operator's `--skip-step` through, never your own.
  A story with `@uat` work is refused `uat-unsigned` until each `@uat` task carries a PASS sign-off
  under **## User sign-off** — the milestone's `VERIFICATION.md`, or a standalone story's own — one
  bullet per task in the form `- **<story ref> task <NN> — <title>: PASS** (<who>, <date>)`. Only `PASS` signs, a later
  entry for the same task replaces an earlier one, and there is no skip flag: the sign-off is the human's.
- **Milestone** — `aof work status <NN> done` **only when ALL its stories are done**; then **compact**
  `STATE.md` (graduate durable decisions into ADRs / the next SPEC; archive the blow-by-blow).

  **The milestone's own scoped audit runs at this door (228/ADR-002).** The move to `done` runs the
  audit scoped to the milestone, in process, and is refused `audit-red` on any error it finds (a
  fitness-register control that stopped holding, or an audit with no record to escalate to). Its warnings
  are printed with the acceptance. A milestone with no fitness register is reported as declaring none,
  and that is not a refusal. There is no separate audit step before the move
  and no override: fix the control or the register, then move it again.

  **The regression gate is a REFUSAL at this door, and it is not something you report (96/ADR-008).**
  A milestone's `done` is refused — `regression-gate-missing` / `regression-gate-red` — unless the
  selected regression strategy has passed and its row is recorded. Story-scoped lanes are what make it
  load-bearing: 63/R7 records a story lane green while the failure appeared only at the full-suite
  gate, so **never accept a milestone on story-scoped greens alone.**
  - **The ordinary path is `aof work regression-gate <NN>`.** For full regression it runs the whole tree on a CLEAN
    checkout (a dirty one is refused, naming what is dirty), and appends a row to the milestone's own
    `REGRESSION.md` carrying the commit, the instant, the scope and the result. Run it, then accept.
  - **A `not-finished` row is no verdict on the code (160/ADR-006).** The run was held to its budget
    and stopped, or a unit ran out of time, or the gate's own deadline expired; the door refuses it as
    `regression-gate-not-finished`. Its repair is `aof work regression-gate <NN> --resume`, which
    re-runs only the units the stopped run left, on the same content, and appends one row for the
    whole. A resume refuses when the content has changed since that run — half a run of one tree and
    half of another is no run of either — and then the repair is
    to re-run the gate, or to speed the run up so it finishes inside its budget.
    **Never route a not-finished row to a code repair**, and never count its unfinished units as
    failures: only a `red` row names failing cases.
  - **The escape is `--gate-override "<reason>"`, for an ENVIRONMENT that cannot host the run** — the
    case m66 and 63/R12 both name (a node with no browser lane, a runner that cannot start here). It
    permits the move and writes the reason into `REGRESSION.md` as its own row. It is not the way
    past a slow gate: an override with no reason is refused, and a silent override is
    indistinguishable from no gate at all within two milestones.
  - **Reporting the gate as passed is not a form of evidence.** There is no flag, environment
    variable or sentence you can write that substitutes a claim for a run — the two admissible
    inputs are a recorded run and a recorded reason, and both are written by the command rather than
    by the party being checked. This is milestone 59's `@manual` thesis applied to the last thing
    that should carry it.
- **UAT session** — `aof work status <NN> done` once every check has a result and **no blocker
  finding is open**; record the verdict in `## Sign-off / verdict`. Accepting it **unblocks** anything
  that `depends:` on it (`aof work next` advances past the gate).
- Bump `updated:` on every record you touch by hand (the status verb stamps its own); record the
  **## Accept decision** (for a uat session, the **## Sign-off / verdict**) in the record doc.
</progress_tracking>

<output>
Report the verification evidence, any human sign-offs, findings (with triage + routing), the validate
result, and the accept decision. For a spike/chore, report the per-type close criterion checked (the
recorded finding, or the ticked checklist + validate result) and the accept/decline decision — no
scenario-run or human sign-off section applies.
Next, for a milestone just accepted: `aof work archive <NN>` moves its folder under `archive/` — the operator's act, never this ceremony's (127/ADR-004).
</output>
