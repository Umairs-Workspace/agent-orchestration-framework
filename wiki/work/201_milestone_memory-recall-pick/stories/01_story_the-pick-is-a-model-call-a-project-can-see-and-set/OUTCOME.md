# 201/01 · The pick is a model call a project can see and set — Outcome

## Delivered

### The pick is one lean `claude` call
Each picked recall runs `claude -p` once, at `haiku` by default, with no tools, no MCP servers, no slash commands, no saved session and auto-memory off, from an empty directory outside the project, with the instruction and the request on stdin and a 20 s limit.

### A project sets the pick
`memory.recall.pick` takes `enabled`, `model` and `timeoutMs` (1,000 to 120,000), read only by `readMemoryConfig`; anything else is refused with `invalid-memory-recall-pick`, and absent keys mean the pick is on.

### A project sees the pick
`aof memory status` prints `recall: pick <model>, <n> s (<source>) · claude resolves` (or why it does not), and `aof project show` names the pick and what it sends.

## Assumptions

- **`claude` is signed in where the recall runs** — a node or sandbox where it cannot reach its sign-in gets the lexical block (201/F-04).

## Gaps

### The reason a pick failed
- **Status:** open
- **Discharge condition:** chore `recall-pick-follow-ups` makes `askModel` read the failed result on stdout and the announcement carry it.
A failed pick is announced as `pick-failed` with no reason, because `claude` reports its failure on stdout and the launch reads only stderr (201/F-05).
