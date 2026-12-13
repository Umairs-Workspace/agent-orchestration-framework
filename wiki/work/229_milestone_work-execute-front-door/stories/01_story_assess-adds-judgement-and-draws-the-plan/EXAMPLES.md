# 229/01 · /aof:assess adds the steps that need judgement and draws the plan — example map

## R1 · The judgement half only adds steps, and every addition records its reason
- E1 · An addition of `security-review` with the reason "ADR-002 changes how the session token is signed": the plan gains it with `source: model` and that reason, and the `pending-judgement` marker is cleared [proposed]
- E2 · An addition of `benchmark` with an empty reason: refused as `plan-step-unexplained`, and the plan is unchanged [proposed]
- E3 · An addition that sets `required: false` on the signal step `code-review`: refused as `plan-weakened`, and the plan is unchanged [proposed]
- E4 · An addition of the step `deploy`: refused as `plan-step-unknown` [proposed]
- E5 · An addition that marks `build` irreversible with no `approve` before it: refused as `plan-irreversible-unapproved` [proposed]

## R2 · `/aof:assess` is installed on every runtime, and `aof:loop-diagram` is gone
- E6 · After `aof work update` in a consumer repository, `/aof:assess` exists for Claude, OpenCode and Codex [proposed]
- E7 · The same update removes the generated `loop-diagram` command from each runtime, and keeps a hand-edited copy, naming it [proposed]
- E8 · `aof diagram plan 228 loop` answers that `loop` is not a diagram subject [proposed]

## R3 · The plan is drawn beside it, for an item and for a range
- E9 · `aof diagram plan 229 plan --json` names `execution/plan.html` as the one file to draw, and `aof diagram export 229 plan` writes `execution/plan.png` [proposed]
- E10 · A range plan for 228-230 is drawn at `wiki/work/execution/228-230/plan.html` [proposed]
- E11 · An item with no plan: `aof diagram plan` refuses as `plan-not-assessed` and names `aof work assess` [proposed]

## R4 · Refine re-assesses at its close, and re-assessment never drops a step
- E12 · A story assessed at intake as `refine`, `build`, `verify`, whose refine wrote `SECURITY.md`: re-assessment adds `security-review`, records `stage: refined`, and keeps the other three [proposed]
- E13 · A `benchmark` that the model added at intake survives a re-assessment that no signal backs [proposed]
- E14 · A re-assessment that finds no new ADR and no new `SECURITY.md` answers `judgement: not-needed` [proposed]
- E15 · A milestone that gained ADR-004 since it was last assessed answers `judgement: needed` [proposed]

## Questions
- Q1 · technical · defaulted ADR-002 · What is the `--add` file's shape? A JSON object with `steps` (each `{ step, reason }` plus optional `model`, `effort`, `runtime`, `before`), and `marks` (each `{ step, irreversible: true, reason }`).
- Q2 · technical · defaulted ADR-002 · When a later signal names a step that the model already added, whose entry stays? The model's: the first source and reason are kept, and the signal is appended to the reason.
- Q3 · technical · defaulted ADR-002 · How does re-assessment know an ADR is new? `assessed` records the ADR ids and whether `SECURITY.md` existed when it ran. A new id or a new file needs judgement.
- Q4 · technical · defaulted ADR-007 · Does refine's prompt say "aof:continue" or "aof:build" for what comes next? It keeps today's word until 06 renames it.
