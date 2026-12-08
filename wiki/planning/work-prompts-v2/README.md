# AOF audit: removing role sub-agents without losing functionality

Read-only audit of what AOF's eight role agents and the solo/orchestrated mode actually provide, what would be lost by deleting them, and where each piece should go.

## Summary

Audited `Umairs-Workspace/agent-orchestration-framework` at `main` (`1f6b88d`), read-only, on 8 December 2026. Nothing was changed and no tests were run.

**The main finding changes the framing.** The role briefs are not duplicated in the commands. They hold about 52KB of working guidance, and a solo session never reads them. Solo has been the default since story 155 and is what this repo's own config sets. So most of that guidance already does not reach your sessions today.

- Of 38 distinct rules I traced from the briefs, 20 appear in none of `refine`, `continue`, `verify` or `review`.
- Only the architect brief overlaps the commands meaningfully (about 25%, almost all with `refine`). The other seven overlap by 3% or less.
- No command spawns `aof-security` or `aof-compliance`, and no command tells anyone to author `SECURITY.md` or `COMPLIANCE.md`.

**What this means for the decision.** Deleting the briefs outright would make orchestrated runs worse and leave solo runs as they are. Moving the guidance into files that every session reads would make solo runs better than they are now. The change can be a net gain if it is done as a move, not a delete.

**Five things the role agents provide today**

| Function | Where it lives | Lost if briefs are deleted? |
|---|---|---|
| Working guidance (how to review, build, write a contract) | Brief bodies | Yes, unless moved |
| Tool boundaries (designer has no `Bash`, PO cannot run commands) | Brief `tools:` lines, declared in `frozen-set.jsonc` | Yes, needs a replacement |
| Per-role model and effort | `work.agents.models`, `work.agents.effort`, brief `model:` lines | Yes, needs a simpler replacement |
| Independent perspective (reviewer did not write the code) | A separate context | Replaced by milestone 222's review phase |
| Cost attribution by role | `aof work observe` reads the agent type | Yes, needs a new basis |

## Update: security files and the version switch

Added 8 December 2026 after Umair's reply. This section supersedes the earlier statements about security and compliance, and the earlier order of work.

### Correction: SECURITY.md is being written

The earlier wording implied the security and compliance lenses do nothing today. That was wrong for security.

- Seven archived items carry a `SECURITY.md`: 24, 27, 35, 38, 153, 154 and 158.
- The one in story 158 says it "records the inline security lens", so a solo session wrote it.
- No `COMPLIANCE.md` exists under `wiki/work` in this repo.

It remains true that no command names `aof-security` or says when to write the file. The behaviour is triggered indirectly. The likely cues, none of which I have proven to be the cause:

- `refine` tells a solo session to "play every role inline".
- The shipped templates state their owner and condition in a header comment, for example "Conditional — present only when the work touches regulated or personal data".
- `wiki/workflow.md` lists security and compliance at the Decide step.
- Claude Code shows a session the agent descriptions, which state when each is spawned.

**Consequence.** The new prompts would remove the first and last cue. The security and compliance triggers must therefore be written into `refine`'s Decide step explicitly. The verdict for both is Move, not "decide whether to drop". The same risk applies to any other behaviour that relies on "play every role", which is why the before-and-after comparison is a required safeguard.

### Version switch

A top-level `"version"` key in `.aof/aof.config.json` selects the prompt generation. Unset or `"1"` renders exactly what is rendered today. `"2"` renders the new set.

**What exists to build on**

- `bundle.json` lists every agent, command, skill and fragment as a member, with its runtimes.
- `aof work update` already deletes generated files that are no longer wanted, using the lock file, and refuses to delete one that was edited by hand.
- Practice gates cannot do this job: they only add text to slots when a boolean key is `true`, and cannot remove a member.

**Proposed mechanism**

1. Each bundle member may declare which versions it belongs to. A member with no declaration belongs to both.
2. The eight role agents and today's `refine`, `continue`, `verify` and `review` are version 1 only. The lens files and the new commands are version 2 only.
3. Version 2 sources live in their own directory, so version 1 files are not edited at all.
4. Practice fragments that target a role brief get a version 2 twin that targets a lens file or a command slot.
5. The Codex body needs a second file; `workflow.md` is one 406KB file split into named sections.

**Code that must branch on the version, not only the rendered files**

| Code | Version 1 | Version 2 |
|---|---|---|
| Default mode (`agent-mode.mjs`) | `solo` | `orchestrated`, if you confirm the flip |
| Codex review drive (`runtime-assets.mjs`) | requires `.codex/agents/aof-qa.toml` | requires the review lens |
| `aof work observe` build/governance split | by role name | a new basis, or reported as not available |
| `work.agents.models`, `work.agents.effort`, `work.agents.productOwner` | honoured | ignored, with a doctor warning |
| Frozen-set tool scopes | per agent | replaced by the helper invariants |
| Prompt audit's role-tool rule | runs | skipped |

**Rules that keep it compatible**

- Version 2 must not change the record format, the CLI or the templates. A project can then switch in either direction with `aof work update` and no migration.
- The existing golden baselines stay untouched and must stay green. They are the proof that version 1 output did not change. Version 2 gets its own baselines.
- `aof init` keeps writing no version until version 2 has been compared against version 1 on real items.

**Cost**

Two prompt sets must be maintained while both exist. I recommend freezing version 1 to fixes only, and stating in advance what evidence retires it.

### Revised order of work

1. Add the version key, the member filter and the version 2 directory, with version 2 initially rendering the same as version 1.
2. Write the lens files and the new `refine`, `continue`, `verify` and `review` in version 2, including the explicit security and compliance triggers.
3. Add the version branches in code listed above.
4. Add version 2 baselines and a test per moved rule.
5. Run the same items through both versions and compare findings, rework rounds and cost.
6. Make version 2 the default for new projects. Retire version 1 later, on evidence.

Nothing in version 1 is deleted at any step.

## Update: the loop, parallelism and helper models

Added 8 December 2026. Based on reading the loop modules' design comments and key functions (`wave.mjs`, `cycle.mjs`, `child-drive.mjs`, `dispatch.mjs`, `engine.mjs`, `loop-bounds.mjs`, `session-model.mjs`) and the runtime vendors' documentation. The loop files were not read line by line and nothing was run.

### How parallelism works today

There are two drivers on one shared base.

| | Loop (`aof work loop`) | Session (`aof:continue <milestone>`, orchestrated) |
|---|---|---|
| Who runs the lanes | A Node process | The model, in one conversation |
| Unit of work | One story per lane, each a fresh session in its own child process | One `aof-developer` helper per story |
| When it fans out | Only with `work.loop.concurrency: "refine_first"`; the default is `sequential` | When the wave has more than one member |
| What is ready | `aof work next`: the wave, minus stories held back because their declared files overlap | Same |
| How many at once | `aof work dispatch` admits under a lock; `work.dispatch.concurrency`, default 3; `work.loop.dispatch.concurrency` can only narrow it | Same bound, read with `aof work dispatch --list` |
| Isolation | A worktree per lane, merged home through one merge verb | Same |
| Failure handling | A halt in one lane drains the others; `--resume` reconciles every lane | Whatever the session remembers |

The harness does not choose what runs in parallel. `decideWave` takes the wave from `aof work next` and subtracts what is already running. The wave follows from the `files:` each story declares, and `refine` writes those. So the split is already decided by an agent, at refine time; the harness enforces it.

### Recommendation: two levels

1. **Across stories: the harness.** It holds no context, so ten stories cost it the same as two. Each story gets a fresh session with a full context window. A lane's crash is one lane's failure. The record of why this matters is in `child-drive.mjs`: three loop deaths on 12 September 2026 led to each lane becoming its own process.
2. **Inside a story: the session.** In orchestrated mode the `continue` session decides whether to split the build, run a parallel search, or hand a review to a helper. The existing rule stays: when `AOF_RUN_ID` is set, the session does not fan out across stories.

For a typed `aof:continue <milestone>` with no loop, version 2 should keep the session-driven walk for small milestones and say plainly that a milestone with more than one wave, or more than a handful of stories, is the loop's job. An orchestrating session that must walk a large milestone should work as the harness does: ask `aof work next` each round, keep its state in the record, and take back only a short result per story.

**If more agent control over the split is wanted**, give it to `refine`, which already has the context: let it record an explicit ordering or "run alone" hint that `aof work next` honours. That keeps the decision with an agent and the execution with the harness. I have not checked what ordering hints `aof work next` already reads.

### One shared limit

Lanes times helpers per lane is the real load. Three lanes whose sessions each start three helpers is nine agents on one toolchain, and the dispatch comments cite agents spending 33–44% of their time waiting on it.

- Helpers that write code in parallel take a worktree from `aof work dispatch`, so they count against the same machine-wide bound automatically.
- Read-only helpers need a simple per-session cap, which the loop can lower for sessions it drives.

### Helper models: what each runtime allows

| Runtime | Per-helper model at spawn time | Other controls |
|---|---|---|
| Claude Code | Yes. The Agent tool takes `model` (`sonnet`, `opus`, `haiku`, `fable`) and `effort` | `CLAUDE_CODE_SUBAGENT_MODEL` sets the default for helpers given no model; `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` forces it; `availableModels` restricts choices |
| Codex | Partly. `spawn_agent` takes `model` and `reasoning_effort`, but some surfaces hide them, and Codex's own tool text tells the model not to set a model, or spawn at all, unless instructions explicitly ask | A named agent in `.codex/agents/*.toml` carries its own model |
| OpenCode | No. A helper uses its definition's model or inherits the session's | The built-in `general` helper cannot start further helpers |

Sources: Claude Code model configuration and Agent SDK reference; `openai/codex` `multi_agents_spec.rs` and issue 14039; OpenCode agents documentation.

### Recommendation: three generic helper definitions

Version 2 renders a small fixed set of helper definitions per runtime, named by tier, not by role:

| Helper | Model (from config) | Tools | For |
|---|---|---|---|
| light | e.g. haiku | read and write | Searches, mechanical edits, simple fixes |
| standard | e.g. sonnet | read and write | Ordinary code changes |
| judge | the session's model | read-only | Reviews and design judgement |

- The session still decides how many helpers to start, what each does, and which lens file to hand it.
- The definition carries only the model, the tool limits and the helper invariants. It holds no working guidance.
- It is the only mechanism that works on all three runtimes.
- The read-only judge restores the hard tool boundary that the designer and reviewer briefs enforce today, which closes the frozen-set gap.
- On Claude Code the session may still name a model per call when a task needs something else.

### Who sets which model

| Level | Set by | Where |
|---|---|---|
| Session model per phase | You | `work.agents.session.models.<phase>`, the loop's `--model`, `work.agents.codeReview` |
| Session effort per phase | You | `work.agents.session.effort.<phase>` |
| Tier to model map | You | A new block, for example `work.agents.helpers.models`, with per-runtime overrides |
| Which tier a piece of work gets | The session | A short rule in the commands |

This applies the same way in a typed session and a loop-driven one, because the helper definitions are rendered files that every session sees. `session-model.mjs` already keeps the session model and the in-session model on separate config paths, so the new block replaces `work.agents.models` without touching the session side.

### Not checked

- Whether the Codex surface AOF drives (the app server) exposes `model` on `spawn_agent`.
- Whether the loop sets `CLAUDE_CODE_SUBAGENT_MODEL` today. It does not appear among the variables `session-driver.mjs` names.
- `loop.mjs` (2,369 lines) and `wave.mjs` beyond their headers and the wave decision.

## Per-brief inventory

"Reaches solo" means the rule appears in `refine`, `continue`, `verify`, `review` or a practice fragment for those commands. Verdicts: **Move** (real guidance, not in the commands), **Covered** (already in the commands, safe to drop), **Drop** (only meaningful for a spawned role).

### aof-developer (7.3KB, 2.5% already in commands)

| Content | Reaches solo | Verdict |
|---|---|---|
| Start from the task features and `reads:` at declared depth | Yes, `continue` `<read_depth>` | Covered |
| `PLAN.md` is advisory; the `.feature` is the contract; report a wrong plan and carry on | No. `continue` never mentions `PLAN.md` | Move |
| Use `aof graph impact` and `aof graph query` before grep; treat `present: false` as unknown | No. `continue` has no graph step | Move |
| Prefer the Grep tool over shelling out | No | Move |
| Reuse prior work from `wiki/work/` before re-deriving | No | Move |
| Do not change the contract; flag a wrong scenario | Yes | Covered |
| Every row of an `@executable` outline green, fitness functions green | Yes, `<build_terminator>` | Covered |
| Stay inside your story; commit atomically | No | Move, as a helper invariant |
| Codex delegation rules (`work.agents.delegation`) | No. Only here and in the researcher brief | Move |
| Runs `@manual` checks and records evidence | Yes, `verify` step 1 | Covered |

### aof-architect (15.5KB, 24.8% already in commands)

| Content | Reaches solo | Verdict |
|---|---|---|
| Fitness register form, `pending` token, cross-item citation, red probe | Yes, `refine` and `verify` carry it word for word | Covered. This is the duplicated 25% |
| Diagram an ADR only when it has moving parts | Yes, `refine` | Covered |
| Graph grounding for story boundaries | Yes, `refine` | Covered |
| Graph grounding for structural review | Partly. `review` has it, `continue` does not | Move |
| ADRs are immutable; supersede, never edit | Yes, `refine` | Covered |
| A structural assertion is a fitness function, never a scenario | Partly, one line in `refine` | Move |
| Codebase health: judge the tree, not only the diff | No | Move |
| `aof work debt` before judging; route on cost; fix in the item by default | No. Only `pay-debt` mentions the ledger | Move |
| `TECH_DEBT.md` entry shape (four things, 12 lines, a status line) | No | Move |
| Recurring shapes become a ratchet | No | Move |
| Reporting bar (see below) | No | Move |

### aof-qa (9.3KB, 1.3% already in commands)

| Content | Reaches solo | Verdict |
|---|---|---|
| Examples tables: boundaries, error codes, malformed inputs | Partly, `refine` names the step only | Move |
| Stay black-box; white-box checks are `@manual` | No | Move |
| A `.feature` is a contract: near template size, over 150 lines is a signal, over 300 is a defect | No | Move |
| Never write a script to edit a `.feature` | No | Move |
| Cite by reference, never by quotation | No | Move |
| a11y lane: on only when `work.tags.domains` has `a11y`; level from `work.ui.a11y` | Only as "spawn QA for a11y" | Move |
| `toHaveScreenshot` regression locks the approved baseline | Named in `continue` and `verify` | Covered |
| A bug becomes a `@bug` scenario, not a bugs file | Yes | Covered |
| A `@uat` item migrates down once no human is needed | No | Move |
| Report findings unnumbered; the single writer allocates ids | Yes, `verify` | Covered |
| Spawned only for `@uat` or a warranted behavioural review | n/a | Drop |
| Reporting bar | No | Move |

### aof-designer (7.1KB, 2.5% already in commands)

| Content | Reaches solo | Verdict |
|---|---|---|
| Three verdicts only: CONFORMS, GAPS, INCONCLUSIVE | Yes | Covered |
| INCONCLUSIVE when there is no baseline or no render; never guess from code | Yes | Covered |
| Judge region by region | Named only | Move |
| Each gap cites region, expected versus observed, and a concrete fix | No | Move |
| Capture intent and rationale, not pixel specs; enumerate the binding checklist | Partly, `refine` | Move |
| UI behaviour is a scenario, not design | No | Move |
| A design gap resolves as a `DESIGN.md` rule plus usually a `@uat` scenario | Partly | Move |
| Read-only, no `Bash`, does not run the browser | Enforced by `tools:` | See "Tool boundaries" |
| Reporting bar | No | Move |

### aof-product-owner (2.7KB, 2.8% already in commands)

| Content | Reaches solo | Verdict |
|---|---|---|
| SPEC answers objective and scope only; push the rest to the other documents | No (only `shatter`) | Move |
| A story's "so that" must be a real, challengeable benefit | Partly | Move |
| Stories must be independent | Yes, `refine` | Covered |
| Folder name and frontmatter must agree | Enforced by `aof work validate` | Covered |
| Single writer of `STATE.md` and the findings register | Yes | Covered |
| RETROSPECTIVE authored at the close, only when a lesson surfaced | Yes, `verify` and `retrospective` | Covered |
| Under `--autonomous`, never call `AskUserQuestion` | Yes | Covered |

### aof-researcher (2.5KB, 0% already in commands)

| Content | Reaches solo | Verdict |
|---|---|---|
| Report facts with sources; state the constraint each imposes | No | Move |
| Installed dependency types are ground truth over published docs | No | Move |
| Separate `@executable` assumptions from `@manual` and `@uat` checks | No | Move |
| Report, do not decide | n/a | Drop |
| Codex delegation rules | No | Move, with the developer's |
| Runs on `sonnet` (the only brief that does) | n/a | See "Per-role model" |

### aof-security (4.0KB) and aof-compliance (3.5KB)

No command names either agent, and no command says when to author `SECURITY.md` or `COMPLIANCE.md`, although both templates ship. They can only run if a Claude Code session picks them up from their descriptions in orchestrated mode.

| Content | Reaches solo | Verdict |
|---|---|---|
| Conditional trigger: a real attack surface, or regulated and personal data | No | Move into `refine`'s Decide step, or decide to drop the lens |
| `SECURITY.md` is a threat model that points at controls | No | Move |
| `COMPLIANCE.md` maps each obligation to the control that evidences it | No | Move |
| Security fitness functions under `test/arch` | No | Move |
| Never edit implementation | Enforced by `tools:` (compliance only) | See "Tool boundaries" |

### The reporting bar (shared by five briefs)

The architect, QA, designer, security and compliance briefs each carry a near-identical block, about 1.5KB each:

- Report a finding only above 80% confidence; a clean review is valid.
- Four conditions before reporting: an exact `file:line`, a concrete input → state → outcome failure, surrounding context read, a defensible severity.
- Severity definitions for Blocker, Important and Nit; at most five Nits.
- A deviation from the build plan is not a finding.
- A list of things not to flag.

`continue` uses the severity words to drive its review rounds but defines only Blocker. The 80% bar, the four conditions and the do-not-flag list appear in no command. A solo review therefore runs without the rules that were written to stop inflated findings.

## Other things that depend on role agents

### Tool boundaries

`packages/acd/assets/frozen-set.jsonc` declares three protections whose enforcement point is "agent tool scope", listing the tool grant of all eight agents: `locked-contract`, `litmus` and `tag-vocabulary`. Deleting the agents removes those enforcement points. I did not read how the frozen set is compiled, so I cannot say what each grant actually blocks.

The one boundary that is clearly structural is the designer: it has no `Bash`, so it can only judge a screenshot it is handed. An ad-hoc helper has no such limit. `verify` also records why it matters for record writes: subagents with `Write` "have been observed to clobber records and fabricate decisions".

### Per-role model and effort

`work.agents.models`, `work.agents.effort` and `work.agents.runtimes.<runtime>.models.<role>` pin a model and effort per role (`runtime-selection.mjs`, `bundle.mjs`). These keys have no effect once there are no roles. If you want helpers on a cheaper model, that needs one new setting or an explicit instruction that the session chooses.

### Cost attribution

`aof work observe` splits output tokens into build and governance by agent type, with `BUILD_ROLES = {"aof-developer"}` (`packages/work/src/observe.mjs`). Ad-hoc helpers will not carry role names, so the split stops meaning anything. It is already uninformative for solo runs.

### The Codex review drive needs a QA brief

`packages/work-loop/src/commands/runtime-assets.mjs` refuses to start a review phase unless `.codex/agents/aof-qa.toml` exists. Milestone 222 extends that drive. So at least one reviewer brief must survive, or that code must change first.

### Codex delegation toggle

`packages/core/src/work/delegation.mjs` renders the delegation model into the developer and researcher briefs and the `codex-*` skills. The rules for when to delegate live only in those two briefs.

### Prompt audit

`packages/work/src/audit/prompt-layer.mjs` checks whether a role is ordered to run a program its `tools:` never granted. It has one live finding: `refine` tells the product owner to run a memory recall, and that brief grants no `Bash`. The rule becomes moot without roles. Its second rule, which ranks duplicated sentences across prompt files, is exactly the tool for the slimming work.

### Mode in code

- `packages/contracts/src/agent-mode.mjs` holds the chain and the `solo` default.
- `packages/work-loop/src/commands/drive.mjs` composes `--solo` or `--orchestrated` onto every driven `refine` and `continue`.
- `packages/work-loop/src/engine.mjs` has `decideExecutionMode`, which turns configured mode, `--solo` and wave size into inline or orchestrated. Its own comment says nothing reads it yet.
- `packages/work/src/commands/audit.mjs` treats `mode: "solo"` as "no role is an agent".

### Other commands that name role agents

Beyond `refine`, `continue` and `verify`: `review`, `manual`, `assimilate-code`, `shatter`, `migrate`, `add-milestone`, `add-story`, `insert-milestone` and `insert-story`. The last four, plus `shatter`, spawn the PO only when `work.agents.productOwner` is `"agent"`. Your config sets it to `"inline"`.

### Practice fragments that target briefs

Seven fragments add prose to the PO, architect, QA, researcher and designer briefs. Between 7% and 44% of each already appears in the commands; the rest reaches only a spawned role. The largest is the operator-aware PO fragment (3.2KB), which holds the question-labelling and recommendation rules.

### Tests and docs

About 45 test files name `aof-developer`, with similar counts for the other roles. They include bundle membership, the compiled frozen set, per-role model overrides, and the design role-split architecture tests. `README.md`, `docs/acd.md` and the `speed-thoroughness-autonomy` loop document also name the roles.

## Recommended design

### Replace role briefs with lens files

Turn each brief's unique guidance into a short reference file that describes a lens, not a persona. The session reads the lens when it does that work, or hands the path to a helper it creates.

| Lens file | Built from | Read when |
|---|---|---|
| Build | Developer brief: orientation, plan is advisory, stay in scope | `continue` starts a build |
| Structural review | Architect brief: codebase health, debt routing, ratchets | A review, in `continue` or `review` |
| Behavioural review and contract | QA brief: black-box rule, `.feature` size, Examples tables, a11y | `refine` contract step and reviews |
| Design | Designer brief: region-by-region judging, gap shape, intent | Items with UI |
| Framing | PO brief: SPEC scope, the "so that" test | `refine`, `shatter`, the `add-` commands |
| Research | Researcher brief | `refine` Decide, when there is a blocking unknown |
| Security and compliance | Both briefs, with their triggers | `refine` Decide, when the trigger is met |
| Reporting bar | The shared block, stated once | Every review |

This keeps the commands lean, because a lens is loaded only when it is needed. It also fixes the current gap, because solo sessions read the lenses too.

### Mode

- `orchestrated` means "you decide how to split and parallelise the work". It becomes the default, since it includes choosing to work inline.
- `solo` stays strict: spawn nothing.
- Loop-driven phases can stay solo through `work.loop.agents.<phase>.mode`.

### Invariants that replace the role boundaries

1. Only the parent session writes the record: run mint, status, `STATE.md`, `DECISIONS.md`, `VERIFICATION.md`, `OUTCOME.md`.
2. Helpers writing code in parallel need disjoint files or their own worktree, inside the dispatch bound.
3. A helper gets a path and anchor, never an inlined file.
4. A helper's report is a claim. The parent re-runs the tests before ticking anything.
5. A helper that judges does not also fix. This replaces the designer and reviewer boundaries.

### Decisions for you

- **Tool boundaries.** Accept instruction-level boundaries (invariants 1 and 5), or keep hard ones through permission denials and hooks. The frozen set already has a "permission denials" enforcement point for other members.
- **Helper model.** Let the session choose, or add one setting for helper model and effort.
- **Security and compliance.** Wire their triggers into `refine`, or accept that they are not part of the workflow and remove them.

## Order of work and safeguards

The order is chosen so that no step removes something before its replacement is in place.

1. **Add the lens files and point the commands at them.** Nothing is deleted. Solo sessions gain the guidance they lack today.
2. **Add the reporting bar once** and reference it from `continue`, `review` and `verify`.
3. **Reword the mode** in `refine`, `continue`, `review` and `verify`, add the five invariants, and flip the default.
4. **Retarget the seven practice fragments** from briefs to lens files or command slots.
5. **Replace the code dependencies**: the frozen-set tool scopes, the Codex review drive's QA brief, `observe`'s role split, and the per-role model keys.
6. **Delete the role briefs last**, across Claude, Codex and OpenCode, and deprecate `work.agents.productOwner`, `work.agents.models` and `work.agents.effort` with a doctor warning.
7. **Slim the commands**: move `continue` and `verify` gated prose to fragments, move run-time-only sections to references, and add a size budget to `aof work doctor`.

### Safeguards

- **Pin each moved rule with a test.** The repo already pins prose this way. For every "Move" row, a test asserts that the rendered command set still contains it.
- **Compare before and after on a real item.** Run one story through `refine`, `continue` and `verify` on the old and new prompts, and compare findings, rework rounds and cost with `aof work observe`.
- **Use the existing duplicate-sentence audit** to confirm the lens files did not reintroduce copies.
- **Ship steps 1 to 4 for a release before step 6**, so there is a way back.

## What was not checked

- The Codex `workflow.md` (406KB) was searched, not read. It carries its own copies of the eight role sections and repeats one execution-contract paragraph 45 times.
- The OpenCode variants were not read.
- The roughly 45 test files that name role agents were listed, not read.
- How `frozen-set.jsonc` is compiled and what each tool grant blocks in practice.
- `assimilate-code`, `shatter`, `migrate` and `manual` were searched for role references, not read in full.
- No tests were run and nothing was rendered, so the overlap figures come from text comparison of the source files (shared seven-word sequences), not from a rendered project.
- Whether Claude Code currently auto-invokes any role agent from its description in your sessions.
