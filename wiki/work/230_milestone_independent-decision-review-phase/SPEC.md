---
type: milestone
number: 230
slug: independent-decision-review-phase
title: "The loop runs an independent decision review after refine decides, on either runtime, with its own model"
status: not-started
owner: product-owner
created: 2026-12-11
updated: 2026-12-11
schema: 1
aofVersion: 0.1.0
depends: [222, 229]
---
# 230 · The loop runs an independent decision review after refine decides, on either runtime, with its own model

## Objective

Every aof gate checks the work against what was decided:
- structural review checks the code against the ADRs;
- fitness functions check the invariants the ADRs declare;
- QA checks the scenarios;
- doctor checks the records.

Nothing checks the decisions themselves. A wrong decision is therefore built, reviewed and accepted
exactly as decided.

ai-workforce-platform shows the cost. Over its milestones 11 to 13, a platform meant for any number
of client platforms was built around one client, the company portal. The platform held the portal's
manifest, endpoints, issuer and tool response shape. Each step was an ADR or decision record, and
each was locally sensible. Every gate passed. The session that wrote the decisions was the one
answering the portal team's questions, and nobody outside that framing ever read them. That
session's own account is
`ai-workforce-platform/wiki/work/13_milestone_platform-messaging-channel/feedback/2026-12-10-company-portal-coupling.md`.
The remediation is a whole story (13/09).

When decision review is turned on, the loop starts a fresh session once refine has made an item's
decisions, before any contract is written. That session did not make the decisions, and it does not
see the conversation or the request that led to them. It judges whether each decision is right for
the system, not whether it is recorded correctly. It runs on Claude or Codex, on a model chosen for
review that can be stronger than refine's. Its findings go to the operator as questions, because
whether to keep a decision is the operator's call. Once decision review is required, the item's
build does not start until its decisions have had a clean review, or the operator has skipped it
with a recorded reason.

An operator could verify it in two ways:
- Run a loop over a milestone with decision review on, under each runtime. A separate review session
  runs after refine's decide stage, on the configured model, and before any task contract exists.
- Run the review over a copy of ai-workforce-platform's milestone 11 and 12 decisions. It raises the
  coupling of the platform to one client as a finding.

## Scope

In scope:

- **Opt-in, configured like code review.** Decision review runs only when it is turned on:
  - by a `work.agents.decisionReview` block in settings (`{}` is enough);
  - or for one loop run by `--model decision-review=<model>[:<effort>]`.

  `--thinking decision-review=<level>` sets its effort only when decision review is on, and is
  refused alone. `--no-decision-review` turns a configured decision review off for one run, and a
  resume inherits all of these. With decision review off, the loop and refine behave exactly as they
  do today.
- **A model and runtime for decision review.** `work.agents.decisionReview` takes an optional
  `model`, `runtime` and `effort`. Each part that is not set falls back to refine's. The intended use
  is a stronger model than the one that decided, for example Codex at high effort. A different vendor's
  model is the most independent reader available: it shares neither the deciding session's context
  nor its training.
- **It runs between deciding and contracts.** Refine's decide stage closes, the review runs, and only
  then does contract authoring begin. A review after the contracts would re-open contracts that
  already exist: milestone 52 measured that re-work at 38% of agent-active time. This applies to
  refine `--all` and to the loop's refine alike. When decision review is on, both pause between the
  two stages.
- **What the reviewer reads.** It reads:
  - the item's SPEC;
  - the ADRs and decision records refine just wrote;
  - the codebase;
  - the ADRs and decision records of earlier items, so drift across milestones is visible.

  It does not read the refine session's transcript, the chat, or the request that prompted the work.
  Not sharing that framing is what makes the review independent.
- **A decision-review lens: judging the decision, not checking that it conforms.** The reviewer works from a new lens written as a goal
  and its reasons, not as a checklist. Its question is whether this decision is right for the system:
  - who depends on whom, and who owns what;
  - whether the system now names, holds or serves one consumer in particular, and what a second
    consumer would do;
  - whether a special case is kept alongside the general model it should have been replaced by;
  - whether the decision was judged only against the decision before it.

  The portal case is the lens's worked example. The lens reports against `reporting-bar.md`, so it
  does not drown a sound set of decisions in findings.
- **Findings go to the operator, as questions.** The reviewer reports and never edits a decision. Each
  finding that bears on a decision becomes an open question through `aof work answer`. The operator
  either keeps the decision, with the reason recorded against it, or has refine revise it with a
  superseding ADR. Refine does not quietly revise its own decision in reply to a finding. Contract
  authoring for the item waits until every such question is answered.
- **The build requires it once it is required.** When settings carry `work.agents.decisionReview`, or
  the loop run that refined the item turned it on, the item's build refuses to start without a clean
  decision review of its current decisions (`decision-review-missing`). A decision changed after its
  review is owed a fresh one. `--skip-decision-review "<reason>"` proceeds anyway and records the
  reason. A skip with no reason is refused. Only the operator gives it: the loop never passes it.
- **Items that decided nothing owe nothing.** A chore, a spike, or an item whose refine recorded no
  ADR and no decision has no decision review.
- **Version 1 and version 2.** Both prompt versions pause refine for the review and route its
  findings. Projects still on version 1, ai-workforce-platform among them, are protected too.
- **A step in 229's plans.** `decision-review` joins the closed step vocabulary of
  `aof work start`'s plans, beside `code-review`. `/aof:assess` adds it when it is on and the item
  makes decisions, and `aof work controls check` accepts it as the verifier of refine's decisions.
- **Discoverable and delivered by `aof work update`.** The loop's start line, `--dry-run` and refine's
  close say whether decision review is on and how to turn it on. A project picks up the phase, the
  lens and the build requirement through its normal update, with no per-repo steps.

Out of scope:

- **Turning it on by default.** It starts opt-in, like code review. Whether it becomes the default is
  decided once it has run in use.
- **Reviewing task contracts or code.** Contracts are checked by refine's own gates, and code by
  code review (222).
- **Automatically revising a decision in reply to a finding.** Keeping or changing a decision is the
  operator's call.

## Stories

To be broken down.

## Dependencies

- `222_milestone_independent-code-review-phase`: the machinery this milestone mirrors and reuses:
  - a review phase with its own model and runtime (`work.agents.codeReview`);
  - the `--model`/`--thinking`/`--no-…` switches;
  - the review drive on Claude and Codex;
  - the refusal with an operator-only, reason-carrying skip.
- `221_milestone_refinement-and-continue-advisor`: the runtime and model routing, and its lesson that
  the loop, not an agent's tool call, starts the review session.
- `229_milestone_work-execute-front-door`: it renames what this milestone touches, so this milestone
  is written in its names. That covers:
  - `aof:continue` becoming `aof:build`, and the phase and config keys that name it;
  - the `aof work start`/`stop`/`resume` verbs that carry the run switches;
  - `aof work loop` running a plan's steps;
  - the `run-*` commands.

  Its plans are where `decision-review` becomes a step. 229 depends on 228, which renames the
  controls family to `aof work controls`.
