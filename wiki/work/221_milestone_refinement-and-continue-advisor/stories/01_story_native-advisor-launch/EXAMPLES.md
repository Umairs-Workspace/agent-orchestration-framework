# 221/01 · Example map

## R1 · Attach an eligible native advisor to the intended loop session

- E1 · The effective Claude parent is Opus 4.8 and its advisor is Sonnet 5.5. When the loop launches autonomous refine, the Claude process receives exactly one --advisor argument naming the selected advisor. [proposed]
- E2 · Both effective selections resolve to the eligible Opus 4.8 model. When the loop launches autonomous continue, it attaches the advisor to that launch. [proposed]

## R2 · Refuse a native advisor the selected parent cannot use

- E3 · The effective parent is Sonnet 5.5 and the configured advisor is Opus 4.8. When the loop preflights the pair, it identifies both models and the eligibility problem before spawning a session. [proposed]
- E4 · A phase override selects Sonnet 5.5 over the project parent Opus 4.8 and the advisor is Opus 4.8. When continue starts, preflight refuses the pair using the override. [proposed]
- E5 · A runtime default or alias cannot be resolved to an eligible model pair. When the loop prepares a native attachment, it requests identifiable supported models before launching. [proposed]
