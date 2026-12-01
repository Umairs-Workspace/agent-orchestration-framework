---
doc: verification
---
# 214 · Codex draws Claude Design mocks

## Task 00 · Authenticated canvas round trip

**Operator-confirmed end-to-end mocks run, 2026-11-30.** The operator reported success on Project Sijil milestone 23, Risk assessment and treatment. The evidence is in that project's `wiki/work/23_milestone_risk-assessment-treatment/mocks/`. Its README records page `m23`, canvas version `1796053515-ccb7`, design-system version `1795954392-3de8` and session approval at `2026-11-30T15:47:49Z`.

Local inspection found all 15 boards indexed on `m23`, each with a corresponding HTML source and PNG frame at twice the indexed board dimensions on both axes. The export includes `canvas.json`, `support.js` and readable `ds/sijil/tokens.json`.

The session named by the import approval records Claude Code 2.1.332 running `/aof:design-system mocks 23`. It read the existing canvas at `1796052833-474e`, published 15 milestone boards at `1796053515-ccb7`, received **Approve**, then read back that published version and ran import and capture. There was one canvas publish in that session. The earlier version is the starting canvas. E1’s second publish of a visible change to the same draft board remains unexercised.

### Live-project check

In a project with the updated AOF Codex and Claude assets, enter `$aof-design-system mocks 12` in Codex, substituting a numbered, unrefined UI milestone. Codex opens the project's Claude Code command interactively. Respond to the relayed prompts in Codex. Choose Revise once, then Approve to import and capture the revised version or Later to leave the draft on the canvas. A Later result alone does not establish the fresh pull.

The operator can report **pass** with the page and board identifiers, installed system version, two distinct canvas versions, the revised label and inspected paths, plus the CLI version and invocation. Private links and project names can stay in the live project's evidence and use consistent aliases here. For a **blocked** result, report the first failing operation and its error. The task stays open until the result is recorded.

## Offline checks

The existing `mocks.suite.mjs` and `mocks-target.suite.mjs` passed together through `aof test` on 2026-11-30. AOF recorded the green run as `20261130T134619834Z-08189355ee01-87928`. These suites exercise local import, capture planning and milestone targeting.

## Codex command checks

The project update installed the native skill. The registered design-system, runtime-variant, native Codex, bundle and runtime-scoping suites passed. All eight work-init and both work-update golden scenarios matched. A local PTY stand-in received the rendered slash command as one argument, then received Revise and Later in the same child session.

### Task 04 · Interactive subcommand handoff

The installed skill now handles both `mocks` and `extract`. AOF's package, installed-skill and runtime-variant suites passed. The installed-skill check renders a project without a design system and verifies launch instructions for milestone 12, first-time extraction and extraction from two directories including `Brand Mocks`. In a local PTY smoke check, the extraction invocation preserved the quoted directory in one slash-command argument. The same child prompted for a system and received the operator reply `Inventory`. These checks cover the handoff. The live project result belongs to task 00.

## Verification evidence

On 2026-11-30 the scoped AOF run passed 153 cases across 10 suites with zero failures. Run `20261130T155427912Z-3c1ec6705052-13010` covers the installed command, runtime variants and scoping, offline verbs, mock targeting and import, self-contained boards, design-role constraints and the interactive worker driver. Task 04 passed. The story’s criteria for refine integration, revision drift and capture retry extend beyond these suites.

| Task | Result |
|---|---|
| 00 · Authenticated round trip | Direct publish, approval, read-back, import and capture verified on Sijil. E1’s Revise step remains open. The print-mode negative check is recorded in [RESEARCH.md](RESEARCH.md). |
| 01 · Milestone page | The direct command passed on Sijil. Rendering the Codex refine skill and its procedure with the practice on and off produced identical text in both files. See F-01. |
| 02 · Draft review and recovery | A fixture gave the import planner valid v3 board content with v2 approval metadata. It returned a copy plan and labeled the README v2. The hosted workflow must compare the read-back receipt before calling the offline verb. See F-02. Interruption recovery also lacks end-to-end evidence. |
| 03 · Reuse of the baseline | The approved local baseline exists. Codex refine reuse depends on F-01. A retry after capture fails following a successful import still needs workflow-level verification. |
| 04 · Interactive command handoff | Passed the scoped install checks and the earlier terminal handoff checks. |

## User sign-off

The operator confirmed the live Project Sijil mocks run worked end to end on 2026-11-30 and supplied the export directory. This covers the observed approval path.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | Enabling the practice changes the rendered Claude refine workflow. Both Codex refine files remain byte-identical and omit the canvas workflow. | defect | high | blocker | Developer, [task 05](tasks/05_codex-refine-selects-the-canvas-workflow.feature) | fixed and checked |
| F-02 | Between review and import the canvas can advance. The drawing instructions pass the pulled version and the earlier approval to import without a comparison. The offline import planner accepts supplied provenance. | defect | high | blocker | Developer, [task 06](tasks/06_compare-review-and-pull-before-import.feature) | fixed and checked |

The earlier m198/F-05 concerns the page-selection procedure in Claude. F-01 here is a missing Codex runtime binding. The earlier m198/F-07 concerns omitted component files. F-02 here concerns revision identity even with a complete pull.

## Initial accept decision

**Declined for story acceptance, 2026-11-30.** The direct mocks command has live sign-off. The two open blockers return to development. After the fixes, rerun the scoped checks, the changed-revision and capture-retry cases, and the live Revise step for E1.

## Follow-up verification · 2026-11-30

- **F-01, tasks 01 and 05.** The installed Codex refine procedure now launches an interactive Claude terminal with the current milestone brief and the shared drawing steps. The render check exercises the enabled and disabled configurations and checks that the pre-refine eligibility command is absent from the handoff. The standalone mocks command retains its eligibility check. The scope test compares every other rendered runtime asset.
- **F-02, tasks 02 and 06.** The hosted procedure retains the version shown at review, checks each file's pinned read-back receipt and returns to review on drift. The import command requires both versions. The regression fixture captured version 4, then presented changed board bytes from version 5 with the version 4 approval. The importer refused both the mismatch and a missing read-back version. A byte-for-byte snapshot, including PNGs and the approval README, matched afterward. A new version 5 approval accepted the revised bytes.
- **Task 03.** A fixture imported an approved canvas, failed capture with a missing browser, and retried the capture verb on the existing directory with a working renderer. It produced two frames and retained the original import and approval. Both drawing entry points carry the local retry instructions. Refine names captured frames and listed gaps in DESIGN.md.
- **Task 02 recovery.** A controlled PTY stand-in disconnected after reporting page `inventory`, board `b1`, version `v2` and a session ID. Resuming with that ID recovered the draft. A simulated Revise followed by Later left the fixture's draft at `v3` and its baseline at `v1`. This exercised the Codex-side terminal exchange. Authenticated revision remains the live acceptance check in task 00.
- All eight work-init, both work-update and all five project-init golden scenarios matched on a read-only comparison after regenerating the installed project assets.

The final scoped run passed 180 of 180 cases across 11 suites, recorded as `20261130T161222732Z-b7085684af28-29710`. An earlier run overlapped regeneration and failed seven render comparisons. All seven passed against the final installed files. A subsequent work-update dry run found zero pending asset updates. Story validation passed and doctor reported zero errors. Review was a solo structural and behavioural self-review.

The broader run `20261130T162039709Z-830aaa5877e5-25476` passed 1,020 of 1,022 cases across 35 suites. FF-7106 flagged missing generated-file declarations in this story. FF-15405 flagged the slash command in the quoted Claude child prompt. The story now declares the generated siblings. The native-target check recognises the quoted interactive child invocation and still detects a direct Codex slash command, a print invocation and a chained slash command. The enabled Codex refine procedure also uses a runtime-neutral reference to the standalone mocks command. All eight cases from the two affected architecture suites passed when run directly after those edits.

The registered fix-chain rerun returned `test-fix-stopped` because these were newly failing suites in its second round. It launched no tests. The broader run has no subsequent recorded green result. Story 214 is in review. Live acceptance still needs the same-board Revise, Approve and read-back evidence in task 00.

## Verification rerun · 2026-11-30

A fresh named AOF run passed **1,098 of 1,098 cases across 42 suites**, with zero failures. Run `20261130T171818992Z-4232c1821231-84353` covered the union of the previous 11 story suites and 35 broader suites. It includes the corrected FF-7106 generated-file declarations, the FF-15405 native command targets and their negative controls. This clears the earlier automated verification blocker.

Story validation had no findings. The workspace loop registry reported zero errors and 33 warnings. Story doctor reported zero errors and four advisories concerning a numbering gap, the missing rubric report, unchecked dependency edges and example-map size. The framework checkout's work-update dry run reported zero pending changes across 240 assets.

**Task 02, E2 · controlled failure checks.** Codex exercised the six outline rows through a terminal using a missing executable and a stand-in for the Claude child. The last two child responses both returned exit 0. Codex stopped before import and capture in every case. The SHA-256 digest over the relative paths and contents of all 34 Sijil baseline files was identical before and after the checks (`f01274e6691d35d33cfedaff77ba6ba2b6156619e8f06e3f398585c515fce8e1`). These six session checks are additional to the registered test count.

| Child result | Failed step | Recovery |
|---|---|---|
| Executable missing, exit 127 | Launch Claude Code | Make the interactive Claude CLI available on PATH and retry. |
| Authentication required, exit 1 | Open an authenticated session | Sign in to Claude Code, then resume the request. |
| Artifact unavailable, exit 1 | Access the canvas tool | Resume in an authenticated session with Artifact access. |
| Connection denied, exit 1 | Read the hosted artifact | Restore approved network access and retry the read. |
| HTML sign-in page, exit 0 | Read the published canvas | Reauthenticate and read the expected canvas and version. |
| Artifact link with a null version, exit 0 | Identify the reviewed revision | Obtain a versioned read-back before asking for approval. |

**Task 00, E1 · live evidence.** Read-only inspection of the Sijil milestone 23 export confirmed page `m23` at version `1796053515-ccb7`, with all 15 indexed boards, HTML sources, correctly sized 2× PNGs, local runtime and installed tokens. The existing session records direct approval. A dry run of `aof work update` in Sijil identified five generated workflow updates, including the Claude command that supplies the new read-back version argument. Apply those updates before testing the revised workflow in Sijil.

## Accept decision

**Accepted by the operator on 2026-11-30.** The operator waived task 00, scenario E1, the live same-board Revise → Approve → read-back test. Its result is **skipped**. The Sijil run verified direct approval and capture of 15 boards. All 1,098 automated cases passed across 42 suites.
