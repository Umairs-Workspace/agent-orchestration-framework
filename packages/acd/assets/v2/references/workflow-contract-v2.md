# Shared workflow contract

Resolve the exact requested ref through `aof work find`; never widen a story span to its parent.
CLI envelopes own identity, dependencies, wave membership, dispatch bounds and status. Refusals,
non-zero work exits and propagation warnings remain visible stops. Use `aof work status` as the
single status writer. A driving shell owns its attributed run; never settle that run by hand.
Mint locally owned runs before implementation and complete them at the phase's actual close.

Read declared files in full, anchored documents only at their named sections and siblings only
at frontmatter depth. Repair a genuinely required missing declaration before editing its owner.
`.aof` is authored state; rendered assistant folders are generated. Preserve operator files,
existing changes and recorded ownership. Never force-adopt a collision, reset/stash another
actor's changes, write credentials or grant trust as part of workflow installation.

For `delivery: spec`, SPEC.md holds the contract and CLI sign-off. Build and verify the
milestone directly. STATE.md holds the checkpoint. Create DECISIONS.md only for material
choices or assumptions. Draft OUTCOME.md before proof and keep lessons there when needed.
Preserve execution records, feedback and mandatory checks across changes of delivery.

For `acceptance-criteria`, tasks and ADRs are the locked contract. Delivered features are immutable; an amendment lands
in the accepting item's own contract or a superseding ADR. The main governing session owns
record prose, acceptance, outcomes and finding ids. Developers/reviewers return evidence and
unnumbered findings. No build/review close creates a work item or accepts a milestone.

**Every role** can challenge an ADR without a guardrail. Read-only roles pass evidence to
the owning session. Use `aof work drive decision-review <owner> --challenge <file.json>`.
The owner is the consuming milestone or standalone story. In project-relative JSON supply
`decision` (e.g. `06/ADR-001`), exact `clause`, `affected` refs, `phase`, `role` and `kind`.

- For consequential choices, including inherited ones at first use, record `reliance` with
  `assumption`, `evidence` and the observation that would `overturn` it.
- To ask for support, use `request` with a `question` instead. Work can continue.
- For a `contradiction`, add `basis` (objective, principle or behaviour), `counterexample`
  and `consequence` to reliance. Report before proposing a peer change. Pause affected work
  and acceptance. Run the same command without flags for independent review. Only the
  operator can keep with reason and evidence or return for a successor. Resume with a fresh
  brief after the operator uses `--reconcile` for every affected contract and check.

Read the file named in `work.test.instructions` before running anything. Choose the suites
from those instructions and the changed files, then run `aof test <suite>… --reason "<why these suites>"`.
Use `aof test --suggest` to check importers and path mentions; it cannot see paths built from fragments
or source-to-source reach through the application assembly. State any deliberate exclusions by
suite name in the recorded reason. After a fix, check what the fix changed with `aof test --failed`.
Never run `aof test --all` in story work: the whole tree is the regression gate's.

Syntax/lint and declared fitness controls must
also pass. Walk `aof work validate <ref>` then `aof work doctor <ref>` before review, and again
after confirmed fixes. Stop on a red rung before paying for reviewers. A story green is not a
milestone regression gate. Acceptance distinguishes executable evidence, agent-run manual
checks and genuine human UAT; absent evidence stays absent.

Use the tools exposed in the current Codex session. With an unset mode, version 2 defaults to
orchestrated. Work inline or select a named build helper from `.aof/guides/delegation.md`.
`--solo` starts zero helpers. A named tier uses its Codex model pin under
`work.agents.runtimes.codex.models` or inherits the session model. Only use a per-call model
override if the actual launcher exposes it. The dispatch bound applies to every helper.

Perform interactive judgements, including design conformance, in this session and label them
**inline self-review**. Codex custom agents inherit the parent sandbox. The loop obtains an
independent review by opening a fresh Codex session for its captured change. Keep judgements in
the reviewing session in either mode. Only an explicit request plus enabled cross-assistant
delegation permits handing mechanical work to another assistant.

Use the available native question tool or ask in the conversation. In a driven interactive
cascade send one business question per ask with the story ref and its question token. Hold the
story until its recorded answer and a clean doctor check permit formulation. Continue independent
stories. Use the host approval flow for permissions and preserve the shell's run ownership.

Concurrency comes from `aof work dispatch --list --json` and the exact write-disjoint `wave`.
One member keeps one build owner in the assigned checkout. In orchestrated mode that owner
may delegate independent parts under `.aof/guides/delegation.md` without dispatching the story.
Solo starts no helpers.

Review defaults to one round, with at most three: only reproduced,
deduplicated Blockers earn a delta rereview. Re-review only the owning lens's fix and cited clauses;
unchanged Blocker counts stop. Build stops after two consecutive no-progress rounds unless the
existing configured resolver selects another bounded value. Resolve these policies from
`packages/contracts/src/loop-bounds.mjs`, never invent another setting. Route surviving Important
findings once at close: contract amendment, cheap confirmed fix, or `story (operator)` shape;
record Nits. No new item or finding id is allocated by build/review.

Recall uses `aof memory recall "<domain / keywords>" --kind near-miss --block` before build,
and unfiltered domain recall before framing. An empty block is harmless, including memory off.
After authoring lessons, `aof memory ingest` indexes the existing records without inventing
another vocabulary. Lessons use Kind mistake / blocker / near-miss / misunderstanding,
Area code / architecture / contract / security / process, Stage refine / build / verify, and Owner.
Keep stable lesson ids; never renumber old entries.
