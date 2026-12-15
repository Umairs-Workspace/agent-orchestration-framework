# The Workflow

> **The question this document answers:** *What is the sequence from idea to accepted delivery?*

The milestone's `SPEC.md` records which workflow the [agents](agents.md) follow and which
[documents](documents.md) they produce. A single stream can contain both methods.

> **Where milestones come from.** This lifecycle starts at a framed milestone. For multi-milestone
> initiatives, the milestone itself is derived upstream from a PRD — see [planning.md](planning.md).

## Spec delivery

New projects use `work.delivery: "spec"`. Existing projects without a setting keep
`acceptance-criteria`. Choose either method on an individual milestone with
`--delivery spec` or `--delivery acd` at creation. Check the recorded choice with
`aof work find <ref> --json`. The choice is independent of runtime and autonomy.

1. Agree on objective, scope and observable results under `## Acceptance` in `SPEC.md`.
   Assign each result a test case, an agent observation or a human check.
2. Assess and start the milestone. Build directly against the results. Keep the next
   checkpoint and blockers in `STATE.md`, and record material decisions as they arise.
3. Verify each result on the current revision. Even an autonomous run waits for any
   human approval. Inspect `aof work status <ref> --evidence --json`, fix failures
   and repeat invalidated checks. Acceptance signs `SPEC.md` and publishes `OUTCOME.md`.
   See the [worked example](../docs/acd.md#spec-walkthrough).

Reassess material changes. Set `deliveryRequirement` in SPEC frontmatter for one
milestone or `work.deliveryRequirement` in project config for a project rule.
`scenarios`, `security-document` and `compliance-document` require acceptance criteria.
`clarification` pauses work until the requirement is resolved. A required review
can remain on a spec plan.

To escalate explicitly, run `aof work assess <ref> --delivery acd`. Refine the same
milestone using the stages below. Carry forward decisions, evidence and required
checks, and verify the new scenarios. Switching back to spec is possible only before
execution starts and where policy permits.

## Acceptance-criteria delivery

A substantial milestone runs through nine stages. Each produces or consumes a durable artifact — the
handoff is always a file ([philosophy.md → principle 6](philosophy.md)).

| # | Stage | Agent | Produces / consumes | Gate to pass |
|---|---|---|---|---|
| 1 | **Frame** | product-owner | milestone `SPEC.md` | Objective + scope bounded; dependencies named |
| 2 | **Research** | researcher | `RESEARCH.md` | Every blocking unknown has a finding + source |
| 3 | **Decide** | architect (+ designer; + security / compliance) | `ARCHITECTURE.md` (ADRs, fitness functions); `DESIGN.md`; `SECURITY.md`; `COMPLIANCE.md` | Each decision has context + alternatives + consequences; invariants have arch-tests; every threat & obligation maps to a control |
| 4 | **Break down** | product-owner + architect | one `STORY.md` per story (with `parent:`) | The milestone splits into **independent** stories; cross-story coupling is minimised |
| 5 | **Contract** | Three Amigos | each story's task `*.feature` files | Every outcome is black-box observable; cases are in Examples tables; Dev + QA signed the elaboration |
| 6 | **Build** | developer (one per story) | code + `@executable` step definitions | Every `@executable` row green; traceability lint passes |
| 7 | **Review** | architect + qa + tooling | review notes → fixes | Structural (architect) + behavioural (QA) + craft (tooling) all clear |
| 8 | **Verify** | qa | `UAT.md` sign-offs | Every `@manual` scenario has a recorded procedure + result + sign-off |
| 9 | **Accept** | product-owner | milestone acceptance; `STATE.md` compaction | All stories accepted; STATE summarised; durable conclusions graduated |

Stages **6–8 run per story, in parallel** — independent stories fan out one-per-agent (and per
worktree when they mutate files). The milestone is accepted (stage 9) once its stories are.
`STATE.md` is the product-owner's running ledger throughout, compacted at accept.

## The gates, in plain terms

A gate is "what must be true to hand off." The gates are deliberately the same facts the documents
already enforce, so passing a gate is mechanical, not a meeting:

- **Frame → Research:** the SPEC bounds the work. If scope is open, you can't research the right
  things.
- **Research → Decide:** findings exist for the blocking unknowns. The architect decides *from*
  evidence, not vibes.
- **Decide → Contract:** decisions are recorded as ADRs and invariants are arch-tested. The feature
  authors can now state outcomes without smuggling design (it has a home).
- **Contract → Build:** the litmus test passes on every line, cases are enumerated, the Three
  Amigos signed off. The developer builds against a locked, observable contract.
- **Build → Review:** the `@executable` suite is green and the **traceability lint passes** — every
  `@executable` row maps to a passing test. This is the keystone gate.
- **Review → Verify:** both independent reviews (structural, behavioural) clear, craft pass done.
- **Verify → Accept:** every `@manual` item is signed off in `UAT.md`.
- **Accept:** the PO confirms the SPEC's intent is delivered and compacts `STATE.md`.

## How item type affects the pipeline

The nine-stage pipeline is the *maximum*, for a full milestone. The **item type you create** picks
how much of it runs — depth scales with planning ([conditional activation](agents.md#conditional-activation--the-anti-ceremony-guardrail)):

| You create | Pipeline |
|---|---|
| **A `task`** (adhoc fix) | Contract (write the `.feature`) → Build → Review → Accept. No milestone, no story, no SPEC. |
| **A `story`** (group of adhoc work) | + `STORY.md` (the user story) and its tasks; Frame/Decide only if it needs them. |
| **A spec milestone** | Frame → Build → Required reviews → Verify → Accept. |
| **An acceptance-criteria milestone** | The full pipeline — Frame → … → Break down into stories → … → Accept. |

Within a milestone, the *stage* selector is still content: Research/Decide/Design run only when the
work has unknowns / decisions / UI, and the architect fans out the **security** specialist only when
there's an attack surface and the **compliance** specialist only when the work touches regulated or
personal data.

## Where verification lives across the pipeline

For acceptance-criteria delivery, three kinds of checks apply at different stages.

1. **Fitness functions** (arch-tests) — written at **Decide**, run forever in CI. Enforce
   structural invariants.
2. **`@executable` BDD suite** — written at **Build**, run forever in CI. Enforce behavioural
   outcomes. Gated by the traceability lint at Build → Review.
3. **`@manual` / UAT** — executed at **Verify** by a human. Confirms what CI can't. Migrates to
   surface 2 over time.

Green CI proves surfaces 1 and 2; `UAT.md` sign-offs prove surface 3. Together they prove the whole
contract is true — not just present.

**Security and compliance add no fourth surface.** A security invariant is a fitness function
(surface 1); a security outcome is an `@executable` scenario (surface 2); an irreducibly-manual
control — a pen-test, a DPIA sign-off — is a `@manual`/UAT item (surface 3). `SECURITY.md` and
`COMPLIANCE.md` are the *maps* from each threat or obligation to the surface that proves it, written
at Decide alongside the ADRs.

## Integration across milestones

Per-milestone work is the default. Integration coverage is carried by the **persistent automated
suite** (surfaces 1 and 2 re-run on every milestone), so cross-milestone regressions in tested paths
are caught automatically. The only gap is a *manual* integration check that spans milestones; cover
it cheaply by adding a regression line to the later milestone's `UAT.md` that `verifies →` the prior
milestone's still-relevant scenario. Stand up a dedicated release-level UAT only when that
cross-referencing repeats across several milestones — that repetition is the signal, not a
speculative default.

## Next

- The agents that run each stage → [agents.md](agents.md)
- The artifacts each stage produces → [documents.md](documents.md)
- Copy-paste skeletons to start a milestone → [templates/](templates/)
