# 00 · Ask the configured advisor from either runtime — Outcome

## Delivered

### Advisor runtime resolution
`work.agents.advisor.runtime` accepts `claude` or `codex`; when it is omitted the runtime is inferred from a known Claude model family, and an opaque legacy id resolves to Codex as Story 220 accepted.

### Routing by runtime pair
`aof work advise` answers a Claude-parent, Claude-advisor pair with `route: "native"` and starts nothing; every other pair runs one bounded, isolated child of the advisor's runtime, and an advisor child, an unrecognised caller or a shell carrying both runtimes' markers is answered `ignored`.

### Claude one-shot advisor
A Claude advisor child runs through `claude -p` with the three-kind answer schema, the configured effort, no tools, the advisor guard and `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1`, and its answer is read from `structured_output`.

## Assumptions

- **Claude Code's print mode keeps `structured_output` and honours `CLAUDE_CODE_DISABLE_ADVISOR_TOOL`** — measured with Claude Code 2.1.336 (RESEARCH.md); a later CLI that drops either changes the child's answer path or its recursion guard.
- **A Codex parent's sandbox lets the Claude child reach its credentials** — under workspace-write with automatic review the child is reachable when the review grants it; a restricted sandbox makes the advisor unavailable and the parent continues without one.
