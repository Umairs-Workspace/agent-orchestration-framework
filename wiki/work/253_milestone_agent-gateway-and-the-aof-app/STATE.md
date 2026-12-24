---
doc: state
---
# 253 · The AOF app runs a local agent gateway — State

## Progress

Built before it was refined, at the operator's request, and pushed to `feature/prompt-version-2` as
`d4421854`. The six stories were then written from that commit and are in review. None is accepted.

## Notes & decisions in flight

- 2026-12-24: the operator asked for `aof app` in place of `aof mesh desktop`.
- 2026-12-24: the service loaded the whole work store to read Claude's transcripts. Those readers moved
  from `@aof/work/observe` to `@aof/agent-gateway/claude-transcripts`, and the observer now uses them.
- 2026-12-24: the operator asked for a Windows service. It conflicts with 126/ADR-007 §5.
  Given the reasons, they went ahead with login start on Windows instead.

## Verification

Automated checks ran before `d4421854` was committed. The desktop, architecture and mesh suites had
eight failures, and all eight were there before this work. The tests each story names were rerun on
`2abddfbe` on 2026-12-24 and all passed.

- [x] `@executable`: the tests each story names pass on `2abddfbe`
- [ ] 00: a signed-in `claude` and a signed-in `codex` each complete a session through the service
- [ ] 00: the gateway runs on Windows
- [ ] 03: a real login on macOS, and on Windows
- [ ] 04: the built app shows the gateway on macOS, and on Windows
