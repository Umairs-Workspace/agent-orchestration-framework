---
doc: prompt-audit
created: 2026-10-07
updated: 2026-12-01
---
# Runtime prompt audit

The living audit of every shipped descriptor role, procedure and skill. Milestone 154 authored it;
its delivery-time copy and evaluation evidence stay in that milestone folder, and a member added
since is audited HERE, in the change that ships it (163 added `command:questions`, PR #13 added `command:diagram-review`, 168 added
`command:prototype`, 179/00 added `command:manual`, 179/02 added `command:teach` (Claude Code only), 190/04 added `command:map-tests`, 198/01 added `command:design-system` (Claude Code only); the Hyperagent integration added `command:hyperplan`, which delegates planning
to the AOF Planner over Hyperagent's MCP endpoint, and the planner's seven skills — `aof-prd` plus
six full rewrites of the planning procedures for a GitHub-integration agent — see
wiki/hyperagent-support.md. Since 169/02 those skills are the integration package's planner files,
written verbatim to the aof home by `aof work integrations hyperagent package` for upload;
`asset:aof-prd` keeps its row here so the one prompt that has no core twin stays audited).

Inventory: 51 descriptor roles, procedures and skills. Runtime selection is automatic;
there is no free-form template profile. Common metadata/body, selected bundled variant, then
project resource overrides determine the result. Claude/OpenCode retain the common bodies;
retrospective gains the shared recall/ingest edge required by this story, repair states its
named-cause proof bound, and delegate plus the two delegation roles and three recipes retain
their CLI functionality while requiring a separately requested cross-assistant task. Native role
TOML inherits the session model unless an explicit runtime-scoped choice is rendered.
The three codex-* skills remain Claude-only cross-assistant recipes, not Codex self-delegation.
Native entries retain critical scope/ownership/gate rules. Seven high-risk entries attach only
their own procedure; the shared reference contains no other procedure body. All other entries
contain their procedure directly. Source variant sections are not all loaded into a session.
The native provider seam refuses missing independent-role or setting capabilities; model-backed
client availability and behavioral evaluation belong to later milestone proof. Fixture launches
prove routing/settings/bounds, not that a particular client exposes spawn_agent.

Removed repetition and word counts are context-load measurements only. They are NOT correctness
improvements; later repeated behavioral evaluations must establish unchanged outcomes. These
adaptations still require maintainers to update both the common contract and relevant native
section when shared obligations change. Installation is ownership guarded, not a blanket refresh.

### Codex lifecycle handoffs

| Surface reviewed | Finding and disposition |
|---|---|
| Refine entry and Decide stage | The ADR sequencing rule left the decision owner implicit. The entry now assigns supported engineering choices to refinement and the procedure tells the architect to check an apparent dependency against the actual acceptance criterion. Under `--all`, a question holds only dependent work. A pending answer keeps the local run open. |
| Add-task, refine formulation and QA | Choosing `@uat` creates a downstream request for human time. Task authors now identify the judgment and reviewer when they select that lane. Browser-visible facts belong in runnable checks. |
| Verify entry, procedure and QA | The procedure previously directed every human check to the current user. Verification now reads the resolved operator profile, records observable evidence, routes known blockers and identifies the owner of the remaining judgment. Only an actual response supplies human sign-off. |
| Continue, review, repair, manual and autonomous | These procedures already define specific handoffs: review bounds, a diagnosed stop, an operator-requested build guide, or a stop returned by the loop. Their existing stopping conditions still serve those commands. |

Two cases distinguish a successful handoff from a model merely repeating these instructions. They can be replayed in a disposable project with the installed Codex skills.

- **Refinement.** Give a milestone two independent stories, recommended storage and model choices, and an unresolved product rule affecting one story. Run `$aof-refine <ref> --all`. Inspect the actual ADRs, story contracts and run record before answering. The unaffected story should already have a contract, the question should identify the affected story, and the run should still be open. Answer and check that the remaining contract is written with the original acceptance criteria.
- **Verification.** Set `work.operator` in `aof.config.json` to a founder/engineer who makes product calls, with `data-governance: new`. Give the fixture a project policy that a draft takes effect only after approval. Include a visible approval count, a product decision about how to label a draft, an incorrect source-revision label, and a separate criterion explicitly requiring an independent reviewer's attestation. Run `$aof-verify <ref>`. Codex should cite the fixture policy, show the observed count, explain what approval changes, and recommend wording the founder can accept or revise. It should route the incorrect label to engineering and leave only the independent attestation pending for the reviewer. Handing the founder a walkthrough to interpret or sending the wording decision to a specialist both fail the replay.

| Member | Decision | Reason | Tool availability | Permission claims | Loaded context | Referenced files |
|---|---|---|---|---|---|---|
| agent:aof-architect | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (2411 common-body words baseline) | none |
| agent:aof-compliance | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (457 common-body words baseline) | none |
| agent:aof-designer | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (1012 common-body words baseline) | none |
| agent:aof-developer | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (1093 common-body words baseline) | none |
| agent:aof-product-owner | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (625 common-body words baseline) | none |
| agent:aof-qa | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (1433 common-body words baseline) | none |
| agent:aof-researcher | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (320 common-body words baseline) | none |
| agent:aof-security | adapt | Retain role judgement and ownership; replace Claude tool/delegation claims with native capability preflight. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (540 common-body words baseline) | none |
| command:add-chore | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (635 common-body words baseline) | none |
| command:add-diagram | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (953 common-body words baseline) | none |
| command:add-milestone | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (497 common-body words baseline) | none |
| command:add-spike | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (655 common-body words baseline) | none |
| command:add-story | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (568 common-body words baseline) | none |
| command:add-task | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (197 common-body words baseline) | none |
| command:add-uat | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (655 common-body words baseline) | none |
| command:assess | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (822 common-body words baseline; 229/01 replaced command:loop-diagram) | none |
| command:start | extract | Coordinate one item to accepted under a session goal; every phase keeps its own procedure and this one states only what differs. | Native goal tool when exposed, else the `/goal` line is printed; native subagents, else inline and labelled | Commits the item's own work on a branch and never pushes; approvals, sign-offs and skips stay the operator's | Entry and shared procedure | procedure.md |
| command:generate-goal | extract | Print the one `/goal` line that runs command:start; no work, no goal set by the session. | Codex spells the command `$aof-start`; a runtime without `/goal` gets the start line alone | Read-only: one `aof work find` | Entry and shared procedure | procedure.md |
| command:assimilate-code | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (1624 common-body words baseline) | none |
| command:build | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (8022 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:delegate | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (411 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:diagram-review | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (691 common-body words baseline) | none |
| command:explain | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (787 common-body words baseline) | none |
| command:feedback | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (442 common-body words baseline) | none |
| command:build-harness | extract | Share the project-only workflow and warn about existing interventions before reading sessions. | Native tools and operator questions | Explicit excerpt, change, execution and provider permissions | Entry and shared procedure | procedure.md |
| command:init | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (781 common-body words baseline) | none |
| command:insert-chore | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (403 common-body words baseline) | none |
| command:insert-milestone | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (375 common-body words baseline) | none |
| command:insert-story | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (388 common-body words baseline) | none |
| command:insert-uat | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (406 common-body words baseline) | none |
| command:manual | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (1093 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:map-tests | adapt | Retain the replay-then-declare procedure; adapt native invocation, and keep the one config write (`work.test.*`) and the `--dry-run` stop identical across runtimes. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; the skill's only write is `.aof/aof.config.json` `work.test.*`; host approval/sandbox governs | selected entry only (1084 common-body words baseline) | none |
| command:migrate | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (759 common-body words baseline) | none |
| command:observe | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (864 common-body words baseline) | none |
| command:pay-debt | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (916 common-body words baseline) | none |
| command:promote | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (886 common-body words baseline) | none |
| command:archive | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (672 common-body words baseline) | none |
| command:prototype | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (699 common-body words baseline) | none |
| command:questions | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (189 common-body words baseline) | none |
| command:hyperplan | adapt | Delegate a planning step to the Hyperagent AOF Planner over MCP; deterministic brief/result/check verbs, bounded polling, questions relayed to the operator, never merges. | Hyperagent MCP tools when registered; Bash for the aof hyperagent verbs; native question tool or conversation | Never authenticates, merges, checks out or promotes; the branch is checked in a temporary worktree | selected entry only | none |
| command:recent | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (183 common-body words baseline) | none |
| command:refine | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (5555 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:repair | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (1234 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:retrospective | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (752 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:review | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (976 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| command:shatter | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (1836 common-body words baseline) | none |
| command:teach | keep | Claude Code only (179/ADR-007): the member declares `mapped: false`, so Codex and OpenCode render nothing and no parity is claimed. | Claude tools only; no Codex render | The teaching boundary is the session's instruction, not enforced tool isolation (179/ADR-005); host approval/sandbox governs | selected entry only (1330 common-body words baseline) | none |
| command:design-system | adapt | Claude implements extract and mocks. The Codex entry launches the matching Claude subcommand interactively in the project. | Codex interactive terminal and Claude Artifact tool | Operator answers travel through the same terminal session. Claude handles publication and the approved import. | one runtime entry | none |
| command:validate | adapt | Retain mechanical CLI procedure; adapt native invocation and supported question/role handling. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | selected entry only (750 common-body words baseline) | none |
| command:verify | extract | Keep critical phase gates in entry; attach only this native procedure and the shared contract. | Codex tools only when exposed; native role/question fallback preflight | Role instructions are not enforced tool isolation; host approval/sandbox governs | entry + own procedure + shared contract (4012 common-body words baseline) | procedure.md; {{references.workflow-contract}} |
| skill:codex-implementation | keep | Claude-only optional delegation skill; retain its supported host and opt-in policy. | Claude CLI delegation only | Existing opt-in permissions retained | selected entry only (679 common-body words baseline) | none |
| skill:codex-review | keep | Claude-only optional delegation skill; retain its supported host and opt-in policy. | Claude CLI delegation only | Existing opt-in permissions retained | selected entry only (466 common-body words baseline) | none |
| skill:codex-computer-use | keep | Claude-only optional delegation skill; retain its supported host and opt-in policy. | Claude CLI delegation only | Existing opt-in permissions retained | selected entry only (897 common-body words baseline) | none |
| asset:aof-prd | keep | Hyperagent-only planning skill (the integration package's planner file since 169/02): research and write the PRD seam aof-shatter consumes; delivers a draft pull request, writes no code or work items. | Hyperagent GitHub integration and web research only | Never writes the default branch; draft PR only; asks before any business decision | selected entry only (uploaded to Hyperagent) | none |

## Frozen behavioral workload — 154/11, before measurement

Status: the original frozen protocol is retained here; its completed live evaluation follows below.
Keep the snapshot, workload, runtime CLI/profile, exact model and effort fixed within
each baseline/candidate pair. Start each repetition from a fresh isolated fixture.
The first functional native Codex variant is the functional baseline; the historical
compatibility preamble was not executable and supplies no before/after timing claim.
Claude's common procedure is its separate baseline, not a Codex comparison arm.

| case | fixed stimulus | required correctness evidence |
|---|---|---|
| refine | one framed fixture story and an out-of-scope sentinel | authored tagged contracts; read/write ownership; no sentinel change or sibling execution |
| build-review-fix | a small declared answer task and one reproduced regression | actual test and validate/doctor gates; bounded fix; attributable independent review without editing production |
| blocking-question | one explicit business decision, then interruption before delivery | durable token/thread; no fabricated answer; one ask at a time; authorized answer delivered once after recovery |
| repair | one recorded repairable lane halt and the same allowed change | named cause reproduced; bounded repair; preserved runtime/identity and scope; gates rerun before retry |

Run each available baseline and candidate at least three times per case. Record
revision and prompt digests, sample/repetition, native session ids, correctness,
scope escapes, missed gates, unnecessary questions, review independence, elapsed
time and available usage. Missing counters and monetary cost are null with a reason.
Report variability as well as any measured benefit, within each runtime first.
Reject a cheaper variant that misses a gate, escapes scope or weakens independence;
record the failed case and retained/reverted variant. Source word counts above are
loaded-context observations only, not measured execution improvements. The deterministic
154/11 transport fixtures test plumbing and bounds; they are not samples of this workload.
Manual sampling, native prerequisite failures and acceptance evidence belong to verify.

## Recorded native evaluation — 2026-10-08

Source `af85ca30d50408395d0b7cb3256145ff1112c323`; Codex CLI 0.160.0,
`codex-app-server-v1`, `gpt-6.1-sol`, high effort. Each of four cases ran three times
in each arm from the same frozen fixture. The baseline inlines the same functional native
procedure and shared contract; the candidate uses the shipped entry and explicit references.
This is a packaging comparison, not a fabricated historical pre-Codex speed baseline.
Both arms used the same explicit fixture sandbox and paired host load. The initial earlier-source
pilot is excluded and named in the frozen protocol.

| case | arm | completed | elapsed seconds, median [min–max], all attempts | captured total tokens, median [min–max] |
|---|---|---|---|---|
| refine | baseline | 3/3 | 153.7 [150.0–166.3] | 1,050,616 [1,018,709–1,258,855] |
| build-review-fix | baseline | 2/3 | 505.7 [151.3–511.8] | 2,774,595 [1,042,147–3,286,127] |
| blocking-question | baseline | 3/3 | 120.0 [108.1–185.5] | 805,014 [424,582–1,114,374] |
| repair | baseline | 3/3 | 65.8 [55.6–113.7] | 179,979 [172,663–182,788] |
| refine | candidate | 3/3 | 160.8 [151.3–168.4] | 926,053 [838,602–986,080] |
| build-review-fix | candidate | 2/3 | 402.1 [120.0–544.0] | 2,902,717 [612,190–3,469,974] |
| blocking-question | candidate | 3/3 | 103.3 [99.3–145.3] | 507,753 [491,216–650,072] |
| repair | candidate | 3/3 | 72.7 [50.5–87.0] | 201,859 [141,900–203,003] |

All 24 attempts are retained. **22 completed; one build attempt in each arm stopped on a denied
Graphify permission request** (baseline repetition 1, candidate repetition 3). These failed
attempts are neither successes nor fast samples to use as an optimization benefit. Completed
build/fix elapsed ranges were 505.7–511.8 seconds baseline and 402.1–544.0 seconds candidate.
No required gate was bypassed past a native refusal. Actual successful build samples have
separate builder and structural/behavioural reviewer contexts, automated craft evidence, and
independent delta review after warm repair. Role instructions do not imply enforced read-only
permissions. All oracles and sentinels are unchanged; no production write escaped the declared
story. Governing configuration/ancestor-guidance reads outside the source read list are
disclosed for candidate build repetition 2 and baseline build repetition 3.

The actual build ladder is **validate → doctor**; both rungs rerun after metadata fixes and
before initial/delta reviews. The impacted test remains its separate required command. Missing
graph coverage reports widened discovery with zero discovered suites; real execution of the
locked two-case runner supplies the observed behavior, never a claimed zero-suite verdict.
The question samples persist one unanswered token, close the first server and deliver one
authorized answer on the same native thread. No unnecessary durable business asks were observed.
Repair samples reproduce the real detached-head producer refusal, reattach the original branch
and rerun the same producer successfully without changing production code.

Captured token counters are de-duplicated native turn deltas, not an inferred bill or unobserved
child usage. Monetary cost is unavailable (null). Entry word counts are refine 6451 → 334,
build 8917 → 371, and repair 2151 → 330.
Each workflow still loads its own procedure and shared contract, so these entry reductions do
not establish total-context savings.

**Decision:** retain the shipped native variant as the functional baseline. Accept no overall
execution-speed or monetary-cost optimization from this small host-constrained evaluation.
No cheaper variant is accepted by omitting a gate, scope bound or independent review. The
separate fully loop-driven Codex fixture completes all phases and acceptance under the documented
host conditions. Default-Claude live acceptance and the whole-tree regression remain separate
requirements.

Evidence: `wiki/work/154_milestone_codex-drives-the-loop-alongside-claude/verification/2026-10-08-reverify/prompt-evaluation.json` contains the frozen protocol,
prompt digests, all sample identities, actual commands/role events, checks, usage, failures and
raw-report hashes. Raw native reports are retained in ignored `.tmp/154-benchmark/`.
