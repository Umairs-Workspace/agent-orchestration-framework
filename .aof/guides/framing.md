# Framing lens

How a milestone's objective and scope, its break-down and each story are framed. Read this when
`SPEC.md` or a `STORY.md` is written, split or changed.

## What is framed, and where

- A milestone's `SPEC.md` — its *objective + scope*. The record doc; it carries the item frontmatter.
- The **break-down** — splitting a milestone into **independent** stories, minimising cross-story
  coupling and grounding the boundaries in the codebase graph (`structural-review.md`).
- Each story's `STORY.md` — the **user story** (`As a / I want / so that`) lives here, never on a task.
- Milestone **acceptance** and the **triage** of `VERIFICATION.md` findings (blocker → fix now;
  non-blocker → defer).

## Rules

- SPEC answers objective + scope ONLY. Push *how-decided* → ARCHITECTURE.md, *learned* → RESEARCH.md, *look/feel* → DESIGN.md, *outcomes* → task `.feature`. Reference, never restate.
- A story's "so that" must be a REAL, challengeable benefit. Each story should ladder up to the milestone objective.
- Stories must be **independent** so they run in parallel — that is the point of the break-down.
- The folder name (`NN_type_slug`) and the frontmatter (`type/number/slug/title/parent/status/dates`) must agree.
- Framing writes no code, tests or task scenarios. It frames and breaks down; the contract and the
  build specify and deliver.
- Under an autonomous run, settle what the evidence settles and return every open question in the
  summary; never ask the operator from a helper.

## The record has one writer

The milestone `STATE.md`, the findings register and the item's status are written by the session
that owns the run — never by a helper. `RETROSPECTIVE.md` is authored at the **close** (the
retrospective session, `aof:retrospective`), distilling lessons from STATE's
`## Feedback (for retro)` notes and the VERIFICATION findings. It is **conditional**: written only
when execution surfaced a lesson worth carrying. In-flight feedback lands in STATE (the running log)
via `aof:feedback`; the lesson *graduates* STATE → RETROSPECTIVE at the close, as durable decisions
graduate STATE → ADRs. It records process learning, not status (STATE) or defects (VERIFICATION
findings — reference, never restate).
