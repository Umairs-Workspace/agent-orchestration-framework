# 244 · Every plan step is a verb an operator runs, and the loop runs the same verbs — Outcome

## Delivered

### Approvals by hand
`aof work approve <ref> [--before <step>] [--reject] [--as <actor>]` records an approval the accept gate reads, or answers the approval question a waiting loop asked.

### Benchmarks by hand
`aof work benchmark <ref>` runs `work.benchmark` and records pass or fail on a benchmark run, and the loop's benchmark step runs this same verb under its own run.

### Security reviews by hand
`aof work drive review <story> --lens security [--since <commit>]` records a security review on the story's change, through the same review verb the loop uses.

### Inherited story steps
A story with no plan of its own runs, and is accepted against, the story steps its milestone's plan requires.

### Refusals name verbs
A `plan-step-missing` refusal names the verb that records each missing step, never a loop.

## Assumptions

- **Nested stories** — inheritance reads the milestone folder above a story's `stories/` folder; a standalone story inherits nothing.

## Gaps

### A spec milestone's approval through the verb
- **Status:** open
- **Discharge condition:** a test drives `aof work approve` on a spec milestone and the loop honours the approval it records.
The verb records the verify evidence's approval for a spec milestone, and no test exercises that path.

### Security review by hand on Codex
- **Status:** open
- **Discharge condition:** a test runs `--lens security --since` on the Codex review path.
The Codex review path receives the same review source, and no test exercises it with the new flags.
