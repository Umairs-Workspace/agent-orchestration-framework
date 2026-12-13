# 230/01 · Codex launches with the helper settings and assets it validated — example map

## R1 · Codex v2 falls back only for a helper pinned to a Claude model
- E1 · Light selects haiku and standard selects the advertised gpt-6.1-sol. Inspection warns on light, light inherits and standard keeps its pin through launch [proposed]
- E2 · In solo mode standard selects sonnet. All four phases pass the same model checks without starting a helper [proposed]
- E3 · The catalogue lacks gpt-unknown. Selecting it for light still fails with unsupported-model [proposed]

## R2 · Each selected phase must have a compatible installation in its own checkout
- E4 · Removing workflow-contract-v2.md blocks refine, build, review and verify before any new run or session and points to aof work update [proposed]
- E5 · The main checkout is intact but a resumed lane has a v1 build procedure. Preflight identifies that lane's incompatible file [proposed]
- E6 · A v1-only installation still starts review with its QA profile and no v2 contract [proposed]

## R3 · Guidance distinguishes a configured pin from an observed helper launch
- E7 · A launcher exposes only task names. Both guides direct the operator to work inline and make no claim that gpt-6.1-sol ran [proposed]
- E8 · A launcher exposes named profiles. Both guides describe selecting aof-helper-light while retaining the interactive inline self-review label [proposed]

## Questions
