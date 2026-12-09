---
doc: state
updated: 2026-12-09
---
# 225 · A version 2 project loses nothing a version 1 project has — State

## Progress

- Framed 2026-12-08 from PR #31 and the role-agent audit (`wiki/planning/work-prompts-v2/`). The
  operator confirmed Codex is part of the work (`codex-prompt-v2`), the default flip waits on the
  spike, and the spike runs in target repos the operator names.
- Refined 2026-12-08: ADR-001 to ADR-005, FF-22501 and FF-22502, six stories (06 added at 02's
  Contract by the operator's answer to `225/02 Q1`).
- 2026-12-08: 00 assimilated from `d9e44161`, its Blocker fixed, accepted. 01–06 built and reviewed
  solo. At verify, the stories' suites run together were red on six of 01's cases (F-01), the pre-gate
  sweep on ten cases of the directory budget and the plan restatement ban (F-03, F-04), and E9's
  figure contradicted its rule (F-02); all fixed in the run. Both FFs were probed red. All seven
  stories are accepted. One regression gate ran at `6e91e309`, green in 54.3 minutes. Ten cases ran
  not isolated (201/03's recall stand-in, CLI start-up and port cases), none in code 225 touches,
  and they do not fail the row, and 225 was accepted on it.
- [x] `00_story_prompt-v2-first-slice` — accepted 2026-12-08
- [x] `01_story_practice-prose-reaches-v2` — accepted 2026-12-08
- [x] `02_story_observe-splits-by-tier` — accepted 2026-12-08
- [x] `03_story_helpers-under-the-frozen-set` — accepted 2026-12-08
- [x] `04_story_prompt-audit-reads-helper-grants` — accepted 2026-12-08
- [x] `05_story_narrowed-agent-keys-reported` — accepted 2026-12-08
- [x] `06_story_run-spend-counts-each-message-once` — accepted 2026-12-08

## Decisions (graduated)

- Practice prose reaches a version 2 session through version-scoped fragments (`promptVersions`) in
  version 2 command slots; a twin names its brief's runtimes within Claude Code and OpenCode and
  never widens a practice's reach; `practice-brief-only` is per practice and runtime (ADR-001).
- The helpers' tool scopes come from a version 2 frozen-set overlay merged only at version 2; the
  base readers keep returning the shipped declaration, and every overlay refusal is
  `frozen-set-overlay-invalid` (ADR-002).
- `aof work observe` splits output by one declared tier table, reports inline work in its own
  bucket inside each run's window, and counts each message once by `message.id` (ADR-003 §6). Run
  records were corrected by 225/06; stamped records keep their numbers (`225/06 Q1`).
- The prompt audit reads a helper's grant per runtime, an OpenCode grant from its `permission:`
  block, and routes the helpers as agents at version 2 (ADR-004).
- At version 2, role-steering keys are narrowed, not inert: validate names what each still reaches,
  derived from the render (ADR-005).

## Archived

The build blow-by-blow and the `## Feedback (for retro)` notes have graduated. The lessons are in
`RETROSPECTIVE.md` (R1, R2) and in each story's own retrospective (00–05). The evidence is in
VERIFICATION. The open follow-ups are OUTCOME's gaps (Codex at version 2, milestone 227; version 1
and version 2 lifecycle drift) and the stories' recorded gaps (the practice-prose authoring page,
the per-message rule's two homes, the forbidding-clause blind spot). The full pre-compaction text is
in git at `918c5b0a`.

## Verification

- [x] `@executable` suite green
- [x] Fitness functions green
- [x] `@manual` signed off
