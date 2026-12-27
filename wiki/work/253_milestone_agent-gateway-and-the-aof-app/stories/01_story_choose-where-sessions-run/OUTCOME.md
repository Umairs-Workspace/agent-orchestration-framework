# 253/01 · Choose where sessions run — Outcome

## Delivered

### One machine setting places every supervised session
`agentGateway` in `~/.aof/aof.config.json` runs supervised sessions in AOF (the default), in a module it names, or in the gateway service. AOF reads it when each session starts, and ignores the key in a project's config.

### A session that cannot be placed fails by name
An unreachable gateway, an unknown mode or an unusable module fails the session with a message that names the cause. Nothing starts in the other mode.
