# 201 · Recall hands an agent what applies — Outcome

## Delivered

### Recall blocks are picked across the fleet
Every aof project's `recall --block` is a model-picked block of at most 5 with no adoption step (m201/00, m201/01), and on live use it shows fewer irrelevant records per recall than the lexical block on every repo with a before, with no fewer decision-changing ones (VERIFICATION `### Live data since the ship`).

### The direction is checkable by an outsider
The improvement 177 measured is reproducible on any project's own ledgers with one command (m201/03), and was reproduced on three: this one (noise 1.75 → 0.38), project-sijil (1.90 → 0.60) and voice-vox-company-portal (1.40 → 0.23).

## Assumptions

- **The pick runs outside a tool sandbox** — a Codex agent's sandboxed recall gets the lexical block (201/F-04).

## Gaps

### Codex sessions get no pick
- **Status:** open
- **Discharge condition:** chore `recall-pick-follow-ups` skips the pick under Codex's sandbox with its own announced code; a pick inside it needs the operator to let `aof memory recall` out of the sandbox.
Inside Codex's `workspace-write` sandbox, `claude` cannot reach its keychain sign-in or the network, so every pick there fails soft to the lexical block.

### The ledger does not say what the pick did
- **Status:** open
- **Discharge condition:** chore `recall-pick-follow-ups` adds the pick's outcome and the shortlist size to each recorded recall.
A recorded recall cannot be told apart as picked, degraded or picked empty (201/F-06).
