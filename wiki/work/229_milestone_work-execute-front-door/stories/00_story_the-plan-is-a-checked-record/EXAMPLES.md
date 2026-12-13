# 229/00 · An item's plan is a checked record that a mechanical assessment writes — example map

## R1 · With no signal, an item's plan is its type's default plan, and the assessment calls no model
- E1 · A chore with no tagged scenario: `aof work assess <chore> --dry-run` answers `build`, `verify`, `judgement: not-needed`, and writes nothing [proposed]
- E2 · A milestone with stories in a project with no `work.agents.codeReview`: the plan is `refine`, `build`, `verify`, with `judgement: needed` [proposed]
- E3 · A `uat` session: the plan is `verify` alone [proposed]
- E4 · Without `--dry-run`, the plan is written to the item's `execution/plan.json`, and every step carries `source: default` and `budget.attempts` 3 [proposed]

## R2 · A signal adds its step, with a reason that names the signal
- E5 · `work.agents.codeReview: {}` is set: the story's plan gains `code-review`, with the reason `work.agents.codeReview is set` [proposed]
- E6 · The story's milestone holds `SECURITY.md`: the plan gains `security-review`, with the reason naming `SECURITY.md` [proposed]
- E7 · Two task scenarios are tagged `@security` and one is tagged `@benchmark`: the plan gains one `security-review` and one `benchmark`, with each reason naming the tagged scenario [proposed]
- E8 · Re-running the assessment with no new signal leaves `plan.json` byte-identical [proposed]

## R3 · `aof work controls check` refuses a plan that breaks the vocabulary or a control rule
- E9 · A hand-edited plan whose step list contains `deploy`: `check` reports `plan-step-unknown` naming the plan's path, and exits 1 [proposed]
- E10 · A plan with `build` and no `code-review`, `security-review` or `verify`: `plan-producer-unverified` [proposed]
- E11 · A plan whose `build` is marked `irreversible` with no `approve` before it: `plan-irreversible-unapproved` [proposed]
- E12 · A plan step with no `budget`: `plan-step-unbudgeted` [proposed]
- E13 · A `security-review` step written by a model with no reason: `plan-step-unexplained` [proposed]
- E14 · Every plan this repository holds was written by the assessment: `check` reports no plan finding and exits 0 [proposed]

## Questions
- Q1 · technical · defaulted ADR-001 · What attempt budget does a default step carry? The resolved per-(ref, phase) ceiling, `work.autonomous.maxAttempts`, which is 3 when unset. 07 renames the key.
- Q2 · technical · defaulted ADR-002 · Does the assessment refuse a backlog ref? Yes, as `phase-backlog-ref` does today: a plan is keyed by an item number.
- Q3 · technical · defaulted ADR-001 · Is `step` order in the file canonical even when a person wrote it in another order? `check` reports `plan-step-out-of-order`. The writer always writes canonical order.
- Q4 · technical · defaulted ADR-002 · Does a story's assessment read its milestone's `SECURITY.md`? Yes. A story inherits its milestone's documents (the STORY template's own rule).
