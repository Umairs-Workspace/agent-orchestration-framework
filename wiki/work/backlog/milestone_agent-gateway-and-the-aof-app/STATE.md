---
doc: state
---
# The AOF app runs a local agent gateway — State

## Progress

To be broken down. Built ahead of refinement at the operator's request, on `feature/prompt-version-2`:
the gateway, the `agentGateway` setting, `aof mesh gateway`, `aof app`, the tray line and the
architecture tests. None of it is accepted.

## Notes & decisions in flight

- 2026-12-24: the operator asked for `aof app` in place of `aof mesh desktop`.
- 2026-12-24: the service loaded the whole work store to read Claude's transcripts. Those readers moved
  from `@aof/work/observe` to `@aof/agent-gateway/claude-transcripts`, and the observer now uses them.
- 2026-12-24: the operator asked for a Windows service. It conflicts with 126/ADR-007 §5. Open.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off: the rebuilt app on macOS and on Windows, and a real `claude` and `codex`
      session through the service
