---
doc: retrospective
promotionFrom: 1
---
# 219/05 · An operator connects a project to its board with one command — Retrospective

## R1 · A recorded workspace cannot catch a live provider's limits

**Kind:** mistake (recurring) · **Area:** process (testing) · **Stage:** build · **Owner:** developer · **Raised by:** product owner (live run) · **Promoted to:** none

- **What happened:** every recorded case passed, and the first live run failed twice. 219/01 recorded the same exposure: its GraphQL documents were tested against the recording only. Linear refused the setup read as "Query too complex" (HTTP 400), and refused the `admin` scope as `invalid_scope`. The recorded workspace has no complexity limit and grants any scope.
- **Why:** the recording encodes what RESEARCH read in Linear's schema, not what Linear enforces. Neither limit was in the schema.
- **Lesson:** a story that sends a new query or asks for a new scope against a provider owes one live call of that exact shape before it is called done. Record what was refused, and reproduce it in the fake.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/05 live run); milestone VERIFICATION "219/05 live run on VoiceVox".

## R2 · Init selected the board before setup had answered

**Kind:** mistake · **Area:** code · **Stage:** build (review) · **Owner:** developer · **Raised by:** reviewer · **Promoted to:** none

- **What happened:** a failed sign-in with no terminal left the project switched to a board it could not reach. Review caught it, and init now selects only after setup succeeds (E10 asserts the config is untouched).
- **Why:** the config write was placed beside the template copy, ahead of the step that can fail.
- **Lesson:** a command that ends by changing the project's selection writes that change last, after every step that can refuse.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/05 review close).

## R3 · An installed template never receives a fix

**Kind:** near-miss (gap) · **Area:** process (product) · **Stage:** verify · **Owner:** product owner · **Raised by:** product owner (live run) · **Promoted to:** none

- **What happened:** init keeps every file a project already has. The broken `setup.mjs` from the failed live run had to be removed from software-factory by hand, and that copy's adapter now predates 219/06, which blocks 219/07 task03 and 219/09.
- **Why:** "adopt what exists" was decided for `board.yaml`, which a team edits. It was applied to the template's code as well, which a team normally does not.
- **Lesson:** when a command copies files into a project, decide separately for configuration and for code how a later version reaches them.
- **Refs:** OUTCOME `## Gaps`, handed back as a story shape (`story (operator)`); 219 STATE (219/05 and 219/07 review close).

## R4 · Declared write set incomplete

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** the build wrote `scripts/sea-asset-manifest.mjs`, the command-core binding, `packages/work-loop/src/dispatch.mjs` and the per-template `setup.*`/`template.yaml` files outside `files:`.
- **Why:** the same miss recurs across 219/00, 219/02 and 219/04: packaging and dispatch messages reach a new verb indirectly, and the import scan does not show them.
- **Lesson:** for a new verb or shipped asset, search the packaging manifest and every message that names a renamed verb before the write set is declared.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/05 declared write set).
