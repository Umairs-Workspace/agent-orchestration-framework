---
doc: state
---
# 221 · Autonomous refine and continue sessions can consult an advisor on either runtime — State

## Progress

- Framed and refined 2026-12-06. Build order is 00 (route and bounded response), 01 (native launch), then 02 (installed procedures and live acceptance). All three contracts are ready for operator review.

## Notes & decisions

- 2026-12-06 (operator): use Claude Code's native advisor for Claude→Claude rather than building one;
  aof's job is where `aof work advise` (or the native tool) is consulted.
- 2026-12-06 (operator): consult points for refine and continue only in this milestone.
- 2026-12-06 (operator): an advisor attached by `/advisor` counts as configured without
  `work.agents.advisor`.
- 2026-12-06: `advisorModel` in project settings rejected — uncontrolled, applies to every session.

- Technical defaults from refinement: preserve Story 220’s provisional Codex resolution for opaque legacy IDs, parse Claude’s structured answer, and require an identifiable eligible pair for native loop attachment. The native tool visible to the parent determines actual availability. See the [architecture decisions](ARCHITECTURE.md).
- The restricted sandbox and the authorized host produced different Claude results. [Research](RESEARCH.md) records both. The eight live workflow checks belong to build verification.

## Feedback (for retro)

- 221/01 review: the native pair is refused at the phase drive's door (before any run mint or spawn), not at the loop's start. A loop that runs an ineligible pair therefore sees the refusal when its first refine or continue drive starts, and a child drive that refuses is a failed attempt like any other. Halting the loop at its start would need each phase's resolved runtime, which the loop does not hold before its first drive. Recorded, not fixed: a story shape for the operator if it matters.
- 221/00 build: `AOF_ADVISOR_CLAUDE_EXECUTABLE` and `AOF_ADVISOR_CODEX_EXECUTABLE` name stand-in CLIs for the advisor verb's tests, as `AOF_RECALL_PICK_EXECUTABLE` does for the memory pick. They are test seams; no procedure should set them.
- 221/01 build: Claude's aliases resolve to a family's built-in default, which advances with Claude Code. The table in `runtime-selection.mjs` holds what 2.1.336 answered (fable 5.2, opus 5.5, sonnet 5.5, haiku 5.5), measured 2026-12-06. A later Claude Code can move an alias; a full model id pins a pair.
- 221/02 build: the story's file list assumed authored Claude variants (`variants/claude/refine.md`, `continue.md`). Measured, they are refused at load: every fragment filling a slot of `refine` would need its own Claude body (15 across three packages), and the copy would drift from the 407-line source. ADR-004 records the replacement, an always-on runtime-scoped fragment. The build therefore also changed `bundle-compose.mjs`, `bundle-compose.suite.mjs`, `acd-fragment-lands-on-every-runtime.test.mjs`, `acd-runtime-scoped-prose.test.mjs`, the `work-update` and `all-practices` goldens, and the `commands/*.md` sources, none of which the story declared. Refine should declare a loader change when a story's mechanism needs one.
- 221/02 build: task 02 (`02_live-matrix.feature`) is `@manual`: seven real-provider consultations in disposable projects. It is `aof:verify`'s lane and was not run or ticked here.
- 221/02 build: `aof work update` in each repo delivers the installed procedures; no config key gates them.

## Verification

- All three example maps passed doctor before task formulation. Milestone validation returned no findings. Milestone doctor and loop validation reported zero errors. The project's runner lists and rubric report are unconfigured, so doctor cannot join the contracts to executed cases. Both intended fitness suite files are imported by their respective test indexes.
