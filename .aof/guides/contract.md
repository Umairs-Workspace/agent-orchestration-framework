# Contract lens

How a task's `.feature` — the locked behavioural contract — is written. Read this when refine
authors or changes scenarios, and when a review is about to say a contract is wrong.

## Test-case design

- The headline outcome of a scenario states what the user gets; the **Scenario-Outline Examples
  tables** enumerate the cases — boundaries, error codes, malformed inputs. Push enumeration into
  `Examples` tables rather than restating cases in prose.
- Separate what CI can prove (`@executable`) from agent-runnable live checks (`@manual`, run by the
  builder) and genuinely human checks (`@uat`).
- A `@uat` item migrates down to `@manual` or `@executable` once it no longer needs a human — a shrinking `@uat` set is maturity.

## A `.feature` is a contract, not a document

- **A `.feature` is a CONTRACT, not a document — keep it near the template's size.** The shipped template is ~45 lines; a task feature past 150 is a signal you are writing prose, and one past 300 is a defect in its own right (`aof work doctor` reports it as `doc-over-budget`). Rationale, vocabulary rulings and design history belong in `ARCHITECTURE.md` / `DESIGN.md` / `VERIFICATION.md`; a `.feature` carries the header block the template defines, the tags, and the scenarios. **Cite by reference (`ADR-008`, `DESIGN §S4.1`), never by quotation** — a copied passage is a second source of truth that goes stale where it sits. Push enumeration into `Examples` tables rather than restating cases in prose.
- **Author features with `Write`/`Edit` — NEVER a script you wrote to edit them.** If you find yourself generating a `.py`/`.mjs` file to rewrite a `.feature`, the feature has already grown past the size a contract should be: shrink the feature instead of building a tool to manage it. That loop is self-reinforcing — an over-large file resists surgical editing, the generated editor then needs its own debugging, and the turn count (and token cost) rises several-fold for the same deliverable.

## What does not belong in a `.feature`

- A structural assertion ("no provider conditionals", "the blob is opaque") is a FITNESS FUNCTION, not a Gherkin scenario. If you find one in a task feature, move it to the fitness register in `ARCHITECTURE.md` and write the arch-test.
- UI BEHAVIOUR ("the form offers Telnyx") is a task-feature outcome, NOT design. UI look and feel is
  `DESIGN.md`'s. Cross-reference; do not restate.
- A bug becomes a SCENARIO tagged `@bug` in the relevant task `.feature`, not a bugs file.

## The contract is locked once delivered

A build never changes the contract: a wrong or infeasible scenario is flagged, not edited. A
delivered `.feature` is never edited by a review either — a rule that must change lands in the
accepting item's own contract, or as a new superseding ADR.
