# 229/01 · /aof:assess adds the steps that need judgement and draws the plan — Outcome

## Delivered

### The judgement half
`/aof:assess` is installed on every runtime in place of `aof:loop-diagram`: when the assessment reports judgement needed, the session reads the item's decisions and records additions through `aof work assess <ref> --add <file>`, which only adds steps or widens a held one, each with its reason, and refuses any weakening (`plan-weakened`).

### The plan diagram
`aof diagram plan <ref> plan` draws an item's plan, with a milestone's build waves inside it, or a range's plan, and exports it beside the plan; an item with no plan is refused with the remedy named.

### Re-assessment at refine's close
`/aof:refine` re-assesses an item at its close: a new `SECURITY.md` adds a security review, a step a model added survives a re-assessment no signal backs, and judgement is asked again only for a new ADR or a new `SECURITY.md`.

## Assumptions

- **A diagram generator is installed** — without `work.diagrams.generator`, the plan stays and the diagram's fix is named.
