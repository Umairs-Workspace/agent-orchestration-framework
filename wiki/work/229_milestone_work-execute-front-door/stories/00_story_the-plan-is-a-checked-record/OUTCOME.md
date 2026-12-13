# 229/00 · An item's plan is a checked record that a mechanical assessment writes — Outcome

## Delivered

### The plan record
An item's plan is `execution/plan.json` in its own folder, holding its steps in the canonical order with each step's source, reason, `required` flag and budget, and its vocabulary, order, scopes, default plans and `validatePlan` live only in `@aof/contracts/work-plan` (FF-22901).

### The mechanical assessment
`aof work assess <ref>` writes an item's plan from its type and its signals without calling a model: `SECURITY.md` or an `@security` scenario adds `security-review`, an `@benchmark` scenario adds `benchmark`, and `work.agents.codeReview` adds `code-review` to stories, each with a reason naming its signal; `--dry-run` writes nothing, and only the plan store writes a plan, after validating it (FF-22902).

### Plans checked by controls check
`aof work controls check` reads every item and range plan under `work.dir` and reports each vocabulary or control-rule breach (an unverified producer, an irreversible step with no approval before it) under its own `plans` key, beside the registry checks.

## Assumptions

- **A plan is read from disk at each use** — nothing caches it, so an edit to `plan.json` takes effect at the next read.
