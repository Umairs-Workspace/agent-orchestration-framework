---
doc: state
---
# 234 · A fresh evaluator proposes prevention from the evidence

## Current status · 20 December 2026

234/00 · Include the final verdict of an interrupted and resumed full gate exactly once. See [trial evidence](VERIFICATION.md#project-trial-for-milestone-21). Acceptance remains open.

## Previous trial · 19 December 2026

234/00 · Include applicable approved launch guidance and its originating lesson in the evaluation of a completed full gate. See the [project trial](VERIFICATION.md#project-trial-for-milestone-20). Acceptance remains open for the next project trial.

## Prior reassessment · 18 December 2026

Reopened after the first project trial. Earlier sign-off remains in the history. Acceptance is pending a fresh review of the following work.

- 234/00 — Carry findings explicitly routed by the milestone register into the selected story’s evaluation. Exclude unrelated sibling evidence and distinguish unavailable execution evidence from a pass.

See the [reassessment](VERIFICATION.md#reassessment) for evidence and remaining checks.

## Progress

*The entries below record the original delivery. Current acceptance is pending.*

Promoted on 2026-12-12. AOF selected acceptance criteria. All three stories were built against 4d32a84c and passed their independent security reviews. The first and third each required a correction and an independent recheck.

## Notes & decisions

D1–D3 separate preview, evaluation and project review. The runtime is optional. An operator can still propose a guardrail with evaluation disabled. Project guidance and checks still follow their existing approval paths. Provider access requires a decision about sharing the packet. The four fictional demonstrations used Codex. Claude used a stand-in for transport verification. The [operator walkthrough](../../retrospective-evaluation.md) shows the handoff from a finding to a proposal.

## Verification

- [x] All executable examples passed.
- [x] The three fitness functions passed and failed on their respective negative probes.
- [x] The agent-run demonstration passed on all four fictional cases.

The targeted gate passed all 2,094 cases across 108 suites on 17 December 2026. See [VERIFICATION.md](VERIFICATION.md) for the independent demonstration, control probes and focused results. Graphify was unavailable in the isolated checkout. Source inspection and lexical recall supplied the local context.

## Feedback

The following cases also failed on the original 4d32a84c checkout. The startup
and directory changes restore their invariants. The bundle correction tests the
existing exhausted-budget path. See VERIFICATION.md for the measurements.

- FF-16004 160/03 task01: a child's module count stays within its pinned ceiling, and --version loads no command surface
- arch/119 FF-11904: the real src/ and test/ trees are inside every declared ceiling, and the table and the tree agree in BOTH directions
- arch/119 FF-11904: the ceiling EQUALS the delivered count in every row — every allowance is declared, every one is zero, and every row states what the next growth should do instead
- arch/119 FF-11904: every flat layer under src/ and test/ is a row or a declared exemption, and an exemption is a checked claim about SIZE rather than a curated list
- arch/119 FF-11904: the detector FIRES on a synthesized sibling in a budgeted layer, and is quiet on the clean listing in the same lane — with nothing written to disk
- arch/119 FF-11904: a renamed budgeted directory REDS its row rather than emptying it, and a shrunk layer must lower its row
- arch/119 FF-11904: an unentered layer and an exemption that has outgrown its claim both fire on the shipped detector
- 138/00 task01 — terminal exemptions remain declared; 154/04 adds one owned Codex settings module without allowance
- 160/07 The bundle is built once per run, before the pool
