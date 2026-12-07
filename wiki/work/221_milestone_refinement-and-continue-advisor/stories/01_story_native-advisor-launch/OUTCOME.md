# 01 · Attach an eligible Claude advisor to a driven session — Outcome

## Delivered

### Native advisor on loop-driven sessions
A loop-driven autonomous refine or continue on a Claude session with a Claude advisor launches with exactly one `--advisor <model>`, spelled only in the session driver's launch seam; a Codex parent's native drive attaches none.

### Eligibility preflight
A Claude parent and advisor pair that Claude Code's published eligibility table does not accept, or whose models cannot be identified, is refused as `advisor-ineligible` at the phase drive's door, before any run is minted or session spawned.

## Assumptions

- **Claude's aliases resolve as Claude Code 2.1.336 resolved them** — `fable`, `opus`, `sonnet` and `haiku` map to fable 5.2, opus 5.5, sonnet 5.5 and haiku 5.5; a later Claude Code can move an alias, and a full model id pins the pair.
- **An accepted pair is available to the signed-in account** — eligibility is checked against the table, not the account; an account without the experimental feature runs the session with no native tool, and the parent falls back as the procedure directs.

## Gaps

### Loop-start refusal of an ineligible pair
- **Status:** open-by-decision
- **Discharge condition:** the loop resolves each phase's runtime before its first drive, so the preflight can halt the loop at its start.
An ineligible pair is refused when the loop's first refine or continue drive starts, as a failed attempt, not when the loop itself starts.
