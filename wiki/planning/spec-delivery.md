# Spec and acceptance-criteria delivery in AOF

**Proposal · 14 December 2026**

New projects start with spec delivery. A milestone can opt into acceptance-criteria
delivery without changing the rest of the project. Both methods require evidence before
completion. Both preserve the decisions made on the operator's behalf.

This is a design proposal against `738994ef`. The delivery setting, flag, spec sign-off
and automatic escalation described below are proposed additions.

## One project, two milestones

A new project's `.aof/aof.config.json` would include this default.

```json
{
  "work": {
    "delivery": "spec"
  }
}
```

Use the existing milestone command on either runtime. These are example Claude Code
invocations with the proposed override. Codex would expose the same option on
`$aof-add-milestone`.

```text
/aof:add-milestone export-loans
/aof:add-milestone access-policy --delivery acd
```

Both items have a `SPEC.md`. These are excerpts from their frontmatter.

```yaml
# 12_milestone_export-loans/SPEC.md
type: milestone
delivery: spec
status: not-started
```

```yaml
# 13_milestone_access-policy/SPEC.md
type: milestone
delivery: acceptance-criteria
status: not-started
```

| | `spec` | `acceptance-criteria` |
| --- | --- | --- |
| Contract | Objective, boundaries and observable results in SPEC | Stories and tagged task scenarios |
| Work to schedule | The milestone itself | The milestone's stories |
| Usual path | Build and verify against SPEC | Refine, build and verify against scenarios |
| Sign-off | Concise evidence summary in SPEC | Existing verification, scenario evidence and UAT records |
| Autonomous choices | Milestone DECISIONS register | Same register |
| Lessons | Optional `## Lessons` in OUTCOME | Existing RETROSPECTIVE records |

## Four documents for spec delivery

| Document | When it appears | What it answers |
| --- | --- | --- |
| `SPEC.md` | At creation, with sign-off added at acceptance | What did we agree to deliver and what evidence shows it works? |
| `STATE.md` | At creation, updated as work progresses | Where do we resume and what is blocking us? |
| `DECISIONS.md` | On the first material choice or assumption | What did the agent decide, why and on what evidence? |
| `OUTCOME.md` | At acceptance | What shipped, what gaps remain and what did we learn? |

These are the four human-facing milestone documents. AOF still retains machine-written
run records, plans and feedback. Spec delivery has no separate verification or
retrospective document. A milestone that needs additional formal records can escalate
to acceptance-criteria delivery.

Use `acd` as an input alias for `acceptance-criteria`. Write canonical values on new
records. The [schema](../../schemas/aof.schema.json) and [glossary](../glossary.md) use
*Acceptance-Criteria Development*. The [README](../../README.md) and
[public guide](../../docs/acd.md) use *Agent-Centric Delivery*. Standardise on the former
for the method. Both methods can be agent-driven.

## Which setting wins?

1. **Initialise.** Write `work.delivery: "spec"` when creating a new project config.
   Preserve existing configs, including an absent key, on update or reinitialisation.
   For an existing config without the key, the creation default remains
   `acceptance-criteria`. This follows [the existing work.intake precedent](../../packages/core/src/application/bindings/work/init.mjs).
2. **Create.** Use an explicit milestone choice before the project default. Apply any
   mandatory project requirements and write the resolved method into SPEC immediately,
   including for backlog items. Show the method and any reason for escalation.
3. **Run.** Read the recorded method on promotion, start, resume, validation and acceptance.
   A legacy milestone with no field keeps acceptance-criteria behaviour, even in a spec
   project. Reject invalid values. Never infer the method from an empty stories directory.
4. **Keep one method per milestone.** Nested stories follow their parent. Standalone
   stories retain their scenario contract. Chores, spikes, prototypes and UAT keep their
   current meanings. For an independently deliverable high-risk part, split out an
   acceptance-criteria milestone and connect it with `depends`.

Use a single resolver across CLI, board and both runtimes. A new `change` type would
duplicate the milestone's identity, decision ownership and lifecycle. The cost of
reusing milestones is that scheduling and acceptance must understand the method.
An unrefined ACD milestone and a ready spec milestone can both have zero stories.

## Evidence belongs in SPEC

Use one short **Acceptance** section written before building. Include the observable
result and how to demonstrate it. Use one check for a small change. Split checks only
when they can fail independently or need different evidence. No Gherkin or separate
verification document is required for spec delivery.

The following is an illustrative completed SPEC body. Run references are examples.

```markdown
## Objective

Export the current page of the filtered loans table as CSV. Leave printing unchanged.

## Acceptance

- Export only the visible loans in display order. Compare a filtered, descending
  table with its downloaded CSV.
- When no loans match, download the column headings. Cover this in the export suite.

## Sign-off

| Check | Observed result | Evidence |
| --- | --- | --- |
| Filter and order | PASS · CSV rows 19, 7 matched the visible rows | Agent observation · verify run 48, check 1 |
| Empty selection | PASS · one header row and zero data rows | Automated · test run 47, export/empty |

Accepted by AOF on 14 December 2026 · verify run 48 · revision 8ab31ef.
```

**AOF writes Sign-off from evidence at acceptance.** The operator writes no table by
hand. Show pending and failed checks on the live status view with details in STATE or
the run record. Keep the final summary readable in Git, with durable links to the
evidence, the verifier, the time and the revision checked. A human approval, when
required, has its own named entry and source. An agent observation can never satisfy it.

- Automated evidence identifies the actual test and recorded result. A green unrelated
  suite cannot establish an untested behaviour.
- Manual evidence records the procedure, observation and actor. A claim of “looks good”
  is insufficient. Require a real operator response for a human-only check. Leave the
  item in review while it is outstanding, including in autonomous mode.
- Check coverage against the agreed acceptance text. Bind evidence to the relevant
  code, contract and material decision revision. Changing a requirement or the code
  invalidates affected evidence. A later failure supersedes an earlier pass. If the
  affected scope is unclear, rerun the checks.
- The [status command](../../packages/work/src/commands/item-status.mjs) enforces this
  even for a direct move to `done`. It must resolve the supporting records and enforce
  applicable reviews and approvals. A handwritten PASS or checked box has no authority.
- Check the evidence against the pre-acceptance revision, then write the summary and
  status together. Preserve that revision in the acceptance record. [Test record keys](../../packages/work/src/testing/record.mjs)
  include tracked documents, so the final bookkeeping write must not force another
  test run. A failed or retried close must not publish a false outcome or duplicate sign-off.

This is evidence per observable result. If the item needs formal traceability for a
matrix of cases, that is a reason to use acceptance-criteria delivery.

## Keep autonomous decisions visible

The ordinary folder starts with SPEC and STATE. Add OUTCOME at acceptance. Create
`DECISIONS.md` on the first material decision or assumption. In autonomous mode
recording those choices is mandatory. No empty register is needed on a routine run.

Use the existing [decision format](../../packages/acd/assets/templates/milestone/DECISIONS.md)
and stable D numbers. Record choices that affect observable behaviour, scope, data,
compatibility, risk or verification. Omit routine implementation details. Example with
an illustrative run ID and a proposed optional assumption field follows.

```markdown
## D1 · Which export order should the manual check use?

- **Stage:** verify
- **Settles:** 12 · How to detect an export that ignores the displayed sort
- **Decision:** Compare a descending table against a CSV using two loans entered in ascending order.
- **Evidence:** SPEC.md#acceptance
- **Why:** A default sort could hide a missing sort in the exporter.
- **Assumption:** The two orders differ. Confirm this on screen before comparing the CSV.
- **Taken:** run 20261214T100000000Z-0001
```

Distinguish an inference from a confirmed fact. D1 makes a reversible assumption the
agent can test. By contrast, if SPEC only said “visible loans”, a two-page test could
prove which rows were exported but could never settle whether the operator wanted one
page or every matching loan. If the evidence cannot settle that material question,
show it in STATE, seek clarification and hold the affected work. Record the answer when
supported. Record later corrections as superseding decisions.

Add assumption support to the [register reader](../../packages/contracts/src/decision-record.mjs)
and [decision revision](../../packages/work/src/decision-review.mjs) so the text is visible
and changes invalidate relevant reviews. Preserve existing entries and hashes when
the field is absent. Keep the stage of a design decision even when it is made during
a build. Include a brief summary in status and at close, for example *“3 decisions,
1 assumption still in force · D1”*, linked to the register. Never infer approval from
the absence of an objection.

## When the work turns out to be high-risk

Treat the recorded method as the starting point. A project can require
acceptance-criteria delivery for a declared security-critical or regulated scope.
Keep any required specialist review, approval and test obligations separately visible.
Selecting Gherkin cannot by itself satisfy an obligation.

| Situation | Proposed behaviour |
| --- | --- |
| Known at creation | Select `--delivery acd` explicitly, or enforce a declared project requirement. Show the reason before work starts. |
| Possible risk detected during assessment | Explain the evidence and recommend escalation. A keyword alone cannot establish the classification. Clarify material uncertainty before proceeding. |
| Confirmed during build | Pause affected work, checkpoint STATE and record the reason in DECISIONS. Change the same milestone to `acceptance-criteria`, reassess and refine the affected scope into stories. Preserve the ref, history, existing edits and dependencies. |
| Required review without a need for scenarios | Keep `spec` if policy allows it. Add and enforce the required review or approval. |
| Request to reduce scrutiny | Allow deliberate reselection before work starts if policy permits. After execution begins, refuse a silent downgrade or an edit that removes an owed check. Accepted work stays immutable. |

In autonomous mode, a confirmed mandatory rule can trigger escalation automatically.
A discretionary choice that needs the operator remains pending. Store the assessed
method with the execution plan. On resume or acceptance, detect a changed method,
scope or decision revision, rebuild the plan and retain outstanding obligations.
Prior work can inform the new checks. Old green results cannot automatically sign off
new scenarios. Show the transition and its reason in dry runs and status.

The [current assessment](../../packages/work/src/commands/assess.mjs) already recognises
`SECURITY.md`. A missing document does not establish low risk. Check the declared scope
at intake and reassess on material changes. If the required controls call for dedicated
security or compliance documents, escalate and retain those records with their owners.

## What the learning harness receives

At acceptance, compare SPEC with the observed result and review the decisions, operator
feedback and checks that ran. Write the delivered behaviour in OUTCOME. Include
assumptions and gaps only when relevant. Link back to decisions instead of repeating
their reasoning. An unmet requirement still blocks acceptance.

When the review identifies a reusable lesson, add it under `## Lessons` at the end of
OUTCOME. Omit the section on a clean run. No separate retrospective session is required.
For example, the export milestone could close with this OUTCOME excerpt.

```markdown
## Delivered

### Loan export
The CSV contains the current page in display order, with headers even when empty.

## Lessons

### R1 · Exercise a non-default sort

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Promoted to:** none

**What happened:** The original test passed because storage and display order matched.
**Lesson:** Compare the exported rows with a table sorted in the opposite order.
**Refs:** DECISIONS.md D1, verify run 48, check 1.
```

The [planned harness](self-learning-harness.md) can use that lesson to propose a
regression check for a descending table, subject to operator approval.

The [memory index](../../packages/knowledge/src/memory/local-indexing.mjs) currently
reads lessons from RETROSPECTIVE. For spec milestones, use only the Lessons section of
OUTCOME as the lesson source. Share that choice across indexing, validation, doctor,
recurrence and promotion. Reuse the [lesson format](../../packages/work/src/memory-vocabulary.mjs)
and preserve the original line, [feedback](../../packages/work/src/commands/feedback.mjs)
and [lesson identity](../../packages/work/src/memory-accounting.mjs) such as `12/R1`.
Leave acceptance-criteria delivery and legacy records unchanged.

## Implementation and evaluation

1. **Selection and compatibility.** Implement schema, init, intake and the shared resolver.
   Cover both runtimes, aliases, missing and invalid values, reinitialisation, backlog
   promotion and mixed streams. Show the effective method in the board and CLI.
2. **Schedule the milestone itself.** Adapt [readiness](../../packages/work/src/readiness.mjs),
   [plan defaults](../../packages/contracts/src/work-plan.mjs), [loop routing](../../packages/work-loop/src/engine.mjs),
   validation and doctor. A spec milestone with no stories builds. A legacy empty milestone
   still refines. Reject conflicting child structures. Keep staffing independent.
3. **Prove acceptance.** Implement evidence capture, decision visibility and the status
   check. Test unsupported claims, stale passes, missing human approval, interrupted
   acceptance and repeated ingestion. The example must yield one capability and one
   recallable lesson, with no missing-retrospective warning. A clean outcome yields
   zero lessons. Preserve existing regression, audit and project gates. Story-only
   checks that apply to spec work need an explicit milestone path.
4. **Exercise escalation.** Start a routine export, introduce a confirmed higher-risk
   requirement, stop and resume. Verify the same ref reaches scenario refinement and all
   owed checks survive. Test a manual downgrade attempt and a neighbouring unaffected item.
5. **Measure the cost.** Compare matched tasks on both runtimes, holding model, effort,
   starting revision and seeded defects constant as in [spike 226](../work/226_spike_prompt-v2-earns-the-default/SPIKE.md).
   Measure sessions, tokens, wall time, operator interruptions, missed defects and rework.
   Report time spent in mandatory milestone gates separately.

At the baseline, completed items 200–229 included five standalone stories with 4–15
tracked Markdown and feature files each (median 12), six chores with two each, and
16 milestones with 29–106 each including stories (median 43.5). Counts exclude runs,
execution and observability directories. This measures paperwork only. The pilot should
show that spec delivery reduces operator effort while catching the seeded failures and
preserving useful evidence for the next session.
