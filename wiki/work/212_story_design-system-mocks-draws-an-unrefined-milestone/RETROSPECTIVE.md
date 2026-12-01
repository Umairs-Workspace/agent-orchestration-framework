---
doc: retrospective
promotionFrom: 1
---
# 212 · `/aof:design-system mocks <milestone>` draws an unrefined milestone's mocks — Retrospective

## R1 · Test fakes carried fields the real rows lack

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** the first build of `mocks target` read `row.status`, and the package suite passed. On the live CLI it answered milestone 198 as `"undefined"`. The same masking had hidden a 198 defect, where `canvas pages` named a page from the slug.
- **Why:** `listItems` rows carry neither status nor title, but the suites' fake rows had both, so the fakes described a service that does not exist.
- **Lesson:** build a fake of an injected service from a real call's output, not from what the consumer wants to read, and run a new verb once against the live tree before review.
- **Refs:** FEEDBACK `feedback:4bd65135…` and `feedback:b68b87ed…`.

## R2 · The story assumed mocks come before refine, but the first real use came during refine

**Kind:** misunderstanding · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** verifier · **Promoted to:** none

- **What happened:** the first real run (project-sijil 22) asked for mocks while refine was already running in Codex, which cannot draw. `mocks target` refused correctly, and the operator had to override it (F-01).
- **Why:** the decision "only a milestone that has not been refined" was framed around Claude's own sequence. Nobody asked how a Claude-only capability is reached when another runtime is driving the item.
- **Lesson:** when a capability exists in one runtime only, settle at refine how the other runtimes reach it while they hold the item, and record that answer or the refusal as a decision.
- **Refs:** VERIFICATION F-01.
