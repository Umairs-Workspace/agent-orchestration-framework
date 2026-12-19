---
doc: verification
---
# 240 · Verification

## Workforce trial · 18 December 2026

The project had 194 lessons, 58 declared controls, one check and two guidance histories. Both runtime scans were limited. Nine selectable windows covered 29 November through 18 December. Five approved windows contained 34 available turns. The review identified a UI review correction already addressed by 08/06/R1. The remaining sample did not establish a repeated gap requiring a new rule. No session text was retained. This sample cannot establish recall over all sessions.

The original inventory overlooked approved guidance absent from Claude. The corrected command reports per-runtime delivery before proceeding. The approved repair restored three rule files and refreshed the project procedures. The 232, 235 and 239 verification records distinguish checkout delivery, removal probes and focused tests.

AOF run `20261218T165720822Z-aac2c5c6e33f-72509` passed 187 of 188 cases in nine named suites. An old inventory assertion expected only the approval. The revised test checks unknown delivery, confirmed delivery and incomplete replay history. The 20-case guardrail suite passed in run `20261218T170058905Z-819a72282711-83665`. No full regression or operator sign-off is recorded here.

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-24001 | `test/arch/command/acd-harness-boundaries.test.mjs` | Passed | Removing the unowned update refusal in memory triggered “must refuse an unowned command”. |
| FF-24002 | `test/arch/command/acd-harness-boundaries.test.mjs` | Passed | Replacing the checkout predicate with true in memory admitted an extra message. The sibling exclusion assertion failed. |

## Project-only setup correction

After the initial reviews, the operator requested removal of the global installer. This supersedes the original 240/01 E1 shortcut scenario. The revised E1 checks that setup leaves user runtime directories untouched. The CLI also rejects the removed action in preview and write modes. Both checks ran with isolated runtime homes. All 88 cases in six focused suites passed. The earlier review results below describe the original build.

## 240/01 · Project setup

On 17 December 2026 AOF ran 17 named suites with 198 passing cases. The work-init suite exercises the public command with isolated runtime homes. Its command, project and refusal cases cover E1, E2 and E4, and E3 including a linked output, a different command and an external work directory. The registered boundary control also invokes the command through the application.

Inline self-review checked the paths and installer delegation against ADR-001. The local validation and loop controls had no errors. The checkout lacked Graphify and the optional diagram generator. No account files or real conversations were required.

Independent security review reproduced a config write on a rerun with an external work path. The corrected implementation checks containment before either branch. Both preview and write now refuse the same fixture without changing lock or config. All 38 cases in the focused recheck passed. Codex returned clean on run 20261217T183502323Z-0003.

## 240/02 · History review

On 17 December 2026 AOF ran the same 17 named suites with 202 passing cases. FF-24002 and the work-init CLI cases used synthetic data in isolated runtime directories.

- E1 covered Claude and Codex, repeated events and session IDs, a changed working directory, a sibling checkout, hidden and tool messages, missing, malformed, linked and truncated data.
- E2 checked the private user and assistant excerpts, an unavailable ID after a change and lack of transcript text in the summary.
- E3 kept two unrelated test corrections separate. Two sessions asking for Yarn produced a proposal with an allowed exception. A competing request, an existing pin and a competing lockfile each changed the assessment. The project contents stayed intact.

Inline self-review checked the read paths and evidence handoff against ADR-002. The terminal review of two synthetic Codex sessions showed counts, the requested tool, the absent protection, the proposed check and exception and two opaque IDs. The selected directory stayed empty.

Review 20261217T184404233Z-0001 found a coverage blocker and a discovery cost issue. A missing Codex session directory field and a missing turn directory both reproduced with zero reported exclusions. Each fixture now shows a skipped file. The directory walk uses a shared limit of 2,048 entries per runtime. With 520 Claude logs the test saw 501 entries, marked the sample limited and inspected 500 files. The two affected suites passed all 42 cases on the recheck. Independent Codex security review returned clean on run 20261217T184850608Z-0003.

## Native build-harness follow-up

On 17 December 2026 the follow-up ran 26 named suites with 390 distinct passing cases after rechecks. The first pass caught an extra memory recall outside the registered retrospective workflow and errors in the replay and evaluation fixtures. The command now uses the existing retrospective procedure. The sandbox denied the shell integration access to host uptime. That suite passed when rerun with host access.

- Installation and update exercised both prompt versions, Claude Code and Codex. All eight work-init baselines matched. Updating this checkout created five project files and skipped all 261 existing files. The next preview skipped all 266. The new files matched their lock hashes.
- The inventory test distinguished an installation alone, an outcome lesson, and unreadable history. Tests used check, guidance, challenge, independent evaluation and replay records from the existing workflows. In this checkout the inventory recognized existing lessons and controls without touching session stores.
- Synthetic histories tested implicit corrections, excerpt order, omission of sensitive and unrelated turns, the twelve-turn limit, runtime isolation and invalidation of stale references. The bundle tests check the warning and consent sequence in the installed text.

These checks exercise delivery and local helpers. The assistant's choices in a real conversation, including warning before reading, consent, recommendation quality and follow-through, still require operator UAT. No real transcripts or new independent provider reviews were used for this follow-up.

## Milestone gate

Full regression remains due at milestone acceptance. A separate workspace boundary check reported an unaudited Git call and a stale matching entry for packages/work-loop/src/commands/loop.mjs. Both that file and the audit list are unchanged from the base of this build.

## User sign-off

240/02 task 00 E4 remains open. The operator will run the native command in a real project, check the warning and the Extend, Review and Cancel paths, compare one suggestion with an existing control, defer or dismiss another, and check the original mistake and a legitimate variation in a fresh session. Record the judgement here without private excerpts. See [the trial guide](../../init-harness.md).
