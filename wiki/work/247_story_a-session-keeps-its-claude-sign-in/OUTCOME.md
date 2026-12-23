# 247 · A session AOF starts keeps the Claude sign-in it was given — Outcome

## Delivered

### Environment sign-in for sessions
Every session AOF starts receives `CLAUDE_CODE_OAUTH_TOKEN` and the Bedrock, Vertex and Foundry switches from its environment; every other `CLAUDE_CODE_*` variable is still removed.

## Assumptions

- **The kept names are an exact list** — a new Claude Code sign-in variable is removed until it is added to `SIGN_IN_KEYS`.
