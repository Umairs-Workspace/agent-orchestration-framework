---
doc: state
---
# 253 · The AOF app runs a local agent gateway — State

## Progress

Built before it was refined, at the operator's request, and pushed to `feature/prompt-version-2` as
`d4421854`. The six stories were then written from that commit. 01, 02 and 05 were accepted on
2026-12-24. 00, 03 and 04 are in review, waiting for the checks left open below.

## Notes & decisions in flight

- 2026-12-24: the operator asked for `aof app` in place of `aof mesh desktop`.
- 2026-12-24: the service loaded the whole work store to read Claude's transcripts. Those readers moved
  from `@aof/work/observe` to `@aof/agent-gateway/claude-transcripts`, and the observer now uses them.
- 2026-12-24: the operator asked for a Windows service. It conflicts with 126/ADR-007 §5.
  Given the reasons, they went ahead with login start on Windows instead.

## Verification

Evidence and findings are in `VERIFICATION.md`. Before `d4421854` was committed, the desktop,
architecture and mesh suites had eight failures, all there before this work. The regression gate will
meet any that remain. Checks:

- [x] 00: a signed-in `claude` completes a session through the service
- [ ] 00: a signed-in `codex` completes a session through the service
- [ ] 00: the gateway runs on Windows
- [ ] 03: a real login on macOS, and on Windows
- [ ] 04: the window's gateway control, and the tray menu, on macOS and on Windows
- [ ] 253: the full regression gate, once 00, 03 and 04 are accepted
