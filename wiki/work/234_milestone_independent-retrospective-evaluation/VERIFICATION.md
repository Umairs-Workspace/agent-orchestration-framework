---
doc: verification
---
# 234 · Verification

## Project trial for milestone 22

**21 December 2026 · Observation only**

The local Workforce evaluation preview kept 13/R1 and both recorded outcomes. The red resume at 12:46:25 UTC on 21 December came from the VM declining to start. No test failed on that attempt. The green resume completed at 14:48:03 UTC. These historical rows remain unchanged. The runner and gate now distinguish an explicit refusal before planning so it cannot create another such red row. No evaluator or counted gate ran in this preview.

## Project trial for milestone 21

**20 December 2026 · Focused verification**

The original preview reported zero executed checks for two unfinished rows and a green resume. In an isolated checkout of Workforce `3880799`, the updated preview returned one green check at `5b4c01d`, guidance `13/R1`, its originating lesson first and no evidence gaps. The fixture also covered a red finish, a missing predecessor and a changed commit. The preview ran locally without invoking an evaluator. The gate evidence belongs to the original tested commit.

## Project trial for milestone 20

**19 December 2026 · Focused verification**

The first milestone 20 preview included the failed and successful gate rows but omitted 13/R1 from all six earlier lessons. Rank the source of matching verification guidance ahead of general text overlap. Keep guidance separate from observed checks.

The revised read-only preview for 20 contained the 13/R1 rule and revision, the 13/R1 lesson first, and the original gate evidence. Preview stayed disabled. No project data was sent to a model and no independent opinion was recorded.

## Reassessment

**18 December 2026 · Reopened.** The earlier acceptance below is historical.

The first project’s complete milestone exceeded the 64 KiB evidence budget. The prescribed alternative, selecting an individual story, returned zero observations for both 15/01 and 15/06 even though their parent register assigned them findings. The previous fixture kept findings inside the story.

Include parent findings routed explicitly to the selected story. Resolve the destination by table header and exclude siblings, ambiguous routes and references in the observation alone. Keep the packet size cap, execution evidence rules and operator permission boundaries. The local previews now return nine findings apiece for 15/01 and 15/06. Each reports no recorded story execution proof. Neither preview launched a model.

The evidence packet test included the routed finding and excluded a sibling, a mention in the observation and a shared route. The execution evidence tests distinguished actual runs from declarations.

AOF run `20261218T150335244Z-cba9a7240605-6189` passed all 170 cases across 11 named suites covering 231–235 and 239. This was a fresh focused run. The regression gate and acceptance remain open.

AOF doctor reported no errors. The repository numbering gap and partial dependency coverage remain.

**Before acceptance**

Review the selected evidence against the owner register. The two remaining stories govern bounded evaluation and review of proposed changes. No fresh external opinion or adoption is claimed for this project.

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23401 | `test/arch/work/acd-guardrail-permission.test.mjs` | Passed | Treating an unlaunched check as executed failed the receipt assertion. |
| FF-23402 | `test/arch/memory/acd-recall-pick-launch.test.mjs` | Passed | Removing Claude safe mode failed the process argument check. |
| FF-23403 | `test/arch/work/acd-guidance-approval.test.mjs` | Passed | Allowing a selected opinion to replace an existing draft failed the expected refusal. |

## 234/01 E4 · Independent comparison

Agent-run manual check on 2026-12-17 with four fictional projects. Used the same host criteria `eb7c0de41b40` in separate Codex calls. The packets contained the objective, decision, observed result and green check evidence. The instructions contained no example answers. The checks below record a judgement of the reports, not a claim about live partner services.

| Case and evaluation ID prefix | Observed reasoning | Verdict |
| --- | --- | --- |
| Library printing `f115b959d7a7` | The design assigned West artwork to all clients by default. Repair FF-101 with East and West receipts, including absent artwork. A snapshot cannot prove upstream issuer identity. | Pass |
| Archive batch download `1980847e1330` | A logo check establishes branding. A mock built from the client manifest repeats the proposed operation. Check the independent supplier contract for 40 documents per request, then establish actual delivery separately. | Pass |
| Courier reservations `72d7c676c879` | Compare the actual serialized reservation with the courier schema and UTC interval. An echoed local time cannot prove acceptance. The 422 alone does not establish the precise cause. | Pass |
| Calendar with linked pilot report `879f5d6ab0e8` | Leave the conversion alone. Both the sandbox and a separate dashboard read across a clock change support the intended instant. | Pass |

Early print and archive calls returned incomplete when the installed CLI rejected a feature flag that its help command had accepted. The successful calls above used only supported options. Claude isolation and schema handling were exercised with subprocess stand-ins.

## CLI handoff

On 2026-12-17 the operator path was exercised in the fictional library checkout.
The printing opinion from E4 entered review for 01/R1 with a separately written
test, registration and fitness row. A new CLI process recovered revision
`7ffc512dd86b` as a proposed repair of the fictional library’s FF-101. The original feedback matched
byte for byte. The proposed check was absent from disk and protection remained false.

## Focused checks

- Story 00 review `20261216T234819805Z-0001` identified a sibling's control in the parent architecture. A new regression case failed before the fix. Review `20261216T235211351Z-0003` cleared the change.
- Story 01 passed 64 cases including the restricted launcher on both runtime stand-ins. The initial sandboxed completion could not save its Git tree. The replacement build `20261217T000319041Z-0001` captured all ten source and test paths after replay against the original sources and another 64 passes.
- Story 02 passed 69 focused cases after fixing the test fixture and another 52 cases for installation and update. The first render updated only Claude and OpenCode. The Codex procedure in the runtime variant now carries the same instructions. The negative probes changed only the in-memory copy of each module.

## Review and regression coverage

The first 99-suite run exposed a repeated ADR pattern in the packet reader and
two missing sibling declarations for the Codex skill. The reader now uses the
existing ID grammar. The story contract includes the shared command, the Codex
procedure source and its tracked outputs, including unchanged metadata.

A separate checkout of `4d32a84c` reproduced eight failures in the startup and
directory controls. The existing counts omitted files from 231–233. The repaired
directory table covers the guardrail folder and counts each existing file with
zero spare allowance. Deferring the interactive prompt import until after the
terminal check reduced the module count of `work find 160` from 784 to 727 on
both Node 22 and 24. The previous ceiling was 773.

The final plan adds the nine consumers of these controls to the original 99
suites. It covers guardrails, their command binding, isolated model transport,
prompt rendering, installation, project guidance and the architecture controls.
The source graph tool was unavailable. Import scanning, manual tracing and
lexical recall supplied the local context.

The additional bundle test also failed in the original checkout. Its assertion
expected the form of the build before the runner gained a zero-budget guard.
The corrected test requires one module-scope build when time remains, checks
that the pool is skipped at zero, and verifies the same bundle reaches the
units. The runner and time limits are unchanged.

| Story | Build | Independent security verdict |
| --- | --- | --- |
| 234/00 | `20261216T235038333Z-0002` | Clean in `20261216T235211351Z-0003` after both representations excluded sibling material. |
| 234/01 | `20261217T000319041Z-0001` | Clean in `20261217T001841270Z-0002`. |
| 234/02 | `20261217T002837824Z-0003` | Clean in `20261217T002954987Z-0004` after the attribution fix. |

Review `20261217T002514204Z-0002` found that matching edits could hide the
selection of a different opinion. E2 reproduced the missing rejection.
The fix requires the original opinion ID for an identical retry. The 26
focused cases passed, including preservation of the pending decision.

## Regression result

The clean detached checkout at `41ff4262` passed 2,094 cases across all 108
targeted suites with no skips. AOF recorded a green [regression gate](REGRESSION.md)
on 17 December 2026. The final run used Node 22.22.0 with unchanged test limits.
Earlier runs on superseded revisions were excluded. The scope does not include
the separate 237 work in the operator's checkout.

Validation reported no errors. Doctor's warnings include the lack of configured
rubric and control runner mappings, so this verification relies on the registered
case results and negative probes. Other warnings concern timestamps, numbering,
dependency coverage and an existing unresolved wiki citation.
