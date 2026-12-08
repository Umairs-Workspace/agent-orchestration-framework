---
doc: architecture
---
# 225 · A version 2 project loses nothing a version 1 project has — Architecture Decisions

The rule over all five decisions: **version 1 output does not change.** The golden baselines
(`test/golden/work-init.test.mjs`) stay byte-identical, the shipped `frozen-set.jsonc` is not edited,
and every version branch below is taken only when `promptVersionFromConfig(config) === 2`
(`packages/contracts/src/agent-mode.mjs`), the one reader PR #31 added.

## ADR-001: Practice prose reaches a version 2 session through version-scoped fragments in command slots

**Status:** Accepted
**Date:** 2026-12-08

**Context.** Seven fragments put practice prose into a role brief: specification-by-example's five
`ownership.examples` fragments (product owner, architect and QA, under `discovery` and
`operator-aware`), its `ownership.research` fragment, and design-system's `ownership.design-system`
fragment for the designer. A version 2 session reads no brief, so with the practice on, that prose
reaches nobody. The role agents are still installed at version 2, because commands with no version 2
text still name them, so the brief fragments must keep landing there as well.

The version 2 guides cannot take a fragment. A guide is an `asset` member, installed verbatim at its
target (`packages/core/src/work/bundle.mjs`, the `asset` branch, m43 ADR-002: a whole-file render
because aof owns the file outright). The version 2 commands already carry the version 1 slots
(`contract.discovery`, `contract.formulation`, `decide.designer`, …), at the step where the prose is
acted on.

Recall `refine-architect` (this milestone's architect recall): 198/ADR-001 is honoured. A fragment
already declares the runtimes it is for, and selection drops it for any other runtime. This decision
gives the version the same shape.

**Decision.**
1. **The field.** A `fragment` member may carry `promptVersions`, a non-empty list drawn from the
   known prompt versions (`1`, `2`). When the field is absent, the fragment is for every version,
   exactly as today. Any other value is refused at load, by name, the way 198/ADR-001 refuses an
   unknown runtime.
2. **Selection.** `selectFragments` (`packages/core/src/work/bundle-compose.mjs`) takes the prompt
   version being rendered, beside the runtime, and drops a fragment whose `promptVersions` does not
   name it. The version comes from the descriptor `applyPromptVersion` returns (`promptVersion: 2`,
   else 1).
3. **The twins.** Each of the seven brief fragments gets a version 2 twin with
   `promptVersions: [2]` and `runtimes: ["claude", "opencode"]` (Codex is `codex-prompt-v2`'s). The
   twin targets a slot in a version 2 command. *(Amended 2026-12-08, at 225/01's Contract: a twin
   names the runtimes its brief reaches, within `claude` and `opencode`. The designer's
   design-system brief is for Claude alone, so its twin is `["claude"]`. A twin never widens the
   runtimes a practice reaches.)* An existing slot is reused where the prose belongs
   there. A new slot may be added to a version 2 command source under `packages/acd/assets/v2/`,
   never to a version 1 source. The brief fragment itself is unchanged and still lands in the brief.
4. **The twin carries what the command does not already say.** A sentence the version 2 command or
   one of its guides already holds is not copied into the twin. The prompt audit's duplicate-sentence
   rule (`packages/work/src/audit/prompt-layer.mjs`, rule two) is the check.
5. **The report.** At version 2, a practice that is on and whose prose for this project's runtimes
   lands only in agent briefs is reported by `aof work doctor`'s practice lane at **warn**, under a new
   code `practice-brief-only`, which names the practice and the briefs. This is the same shape as
   `practice-no-effect` (198/ADR-001 §5). Once the twins ship, the bundled practices report nothing.
   The code exists for a practice package that adds a brief fragment without a twin.

**Alternatives considered.**
- *Make guides composable.* Rejected. It turns a verbatim asset into a composed one for seven
  fragments, and moves the prose away from the step that acts on it.
- *Let the brief fragment target the version 2 command instead.* Rejected. The brief would lose it,
  and the briefs are still spawned by version 1 commands at version 2.
- *Put the version 2 fragments in the overlay.* Rejected. The overlay (`v2/bundle.json`) belongs to
  the methodology. Practice packages declare their own fragments (192/ADR-002).

**Consequences.** A version 1 render with every practice on is byte-identical, because no version 1
selection can see a `promptVersions: [2]` fragment. A practice package that wants to reach both
versions ships two fragments.

**Invariant.** No sentence that only a `promptVersions: [2]` fragment holds appears in any version 1
render, with every practice on (FF-22501). This is the content leg that 193/04's near-miss asks for:
a byte comparison of two renders cannot see prose pasted into a shared source.

## ADR-002: The helpers' tool scopes come from a version 2 frozen-set overlay

**Status:** Accepted
**Date:** 2026-12-08

**Context.** Three frozen-set members (`locked-contract`, `litmus`, `tag-vocabulary`,
`packages/acd/assets/frozen-set.jsonc`) are enforced at "agent tool scope". Each lists role agents
and their grants, and `applyFrozenAgentScopes` (`packages/core/src/frozen-set.mjs`) sets each agent's
`tools` from them. It refuses a scope that names an agent the bundle does not install. The three
helpers (`aof-helper-light`, `aof-helper-standard`, `aof-judge`) are in none of them, so the judge's
read-only grant is held only by its frontmatter and a test.

Adding the helpers to the shipped declaration fails twice over. At version 1 the helpers are not
installed, so the compile is refused. And the shipped file is read raw by the acceptor criterion and
the worker launch (`bundledFrozenSet`, `readFrozenSet`), so editing it changes version 1 behaviour.

Recall `refine-architect`: m55 ADR-004 is honoured. The frozen set stays a declaration compiled to
the enforcement point, and a rule that does not compile is a refusal.

**Decision.**
1. A version 2 frozen-set overlay, `packages/acd/assets/v2/frozen-set.jsonc`, is named on the
   methodology's contribution (`packages/acd/src/contribution.mjs`) beside `promptOverlay`. It adds
   agent grants to existing members by id, and declares no new member:
   - `locked-contract`: `aof-helper-light` and `aof-helper-standard`, with their current grants.
   - `litmus`: `aof-judge`, with `Read, Grep, Glob`.
2. `loadBundle` compiles the base declaration merged with the overlay when the prompt version is 2,
   and the base alone otherwise. `bundledFrozenSet()` and `readFrozenSet()` are unchanged and still
   return the base declaration, so the criterion and the launch read exactly what they read today.
3. The merge refuses, by name: an overlay member id the base does not declare, an agent the base
   member already scopes, and an agent named twice.
4. The judge's grant holds no tool that writes or runs anything. Its frontmatter is then set from the
   frozen set, as every scoped agent's is.

**Alternatives considered.**
- *A fourth frozen-set member for the helpers.* Rejected. It would be a protection named for an
  implementation detail, and the helpers protect what the existing members already protect.
- *Carry the scopes in `v2/bundle.json`.* Rejected. It mixes the descriptor overlay with the frozen
  set's declaration, and the frozen set has its own compiler and refusals.

**Consequences.** At version 2, a hand edit to a helper's `tools:` line is overwritten by the
frozen set on the next render, as a role agent's is today. The Codex judge stays absent (PR #31), so
the overlay's judge grant is applied only where the judge is installed. A missing agent at a runtime
is filtered per runtime, as for the base.

**Invariant.** At each prompt version, every agent the bundle installs is scoped by exactly one
frozen-set member. The version 1 compile deep-equals the base-only compile, and the judge's grant is
a subset of `Read, Grep, Glob` (FF-22502).

## ADR-003: `aof work observe` splits output by a declared tier table, with inline work in its own bucket

**Status:** Accepted
**Date:** 2026-12-08

**Context.** `tokenSplit` (`packages/work/src/observe.mjs`) counts an agent's output as build only
when its type is in `BUILD_ROLES = {"aof-developer"}`, and as governance otherwise. A version 2
build helper's code is therefore reported as governance. Work the session did itself is not in the
split at all, so the report's "build vs governance" percentages say nothing about a solo run.
Spike 226 reads these numbers to compare the versions.

**Decision.**
1. One declared table maps an agent type to a bucket: `build` for `aof-developer`,
   `aof-helper-light` and `aof-helper-standard`, and `governance` for every other `aof-` role and
   `aof-judge`. The classification reads only this table.
2. An agent type the table does not name (Claude Code's own `Explore`, `general-purpose`, or an
   untyped helper) is reported as **unattributed**, not as governance.
3. The session's own output, the work done inline, is reported as **inline (unsplit)**. It is never
   added to build or governance.
4. The percentages are taken over build plus governance only, and the report says so. Inline and
   unattributed output is shown beside them in tokens, with its share of the total.
5. Nothing branches on the project's prompt version: agent type names are unique across versions.
6. *(Amended 2026-12-08, at 225/02's Contract.)* Each message is counted once, by its
   `message.id`, for agents and inline alike. Claude Code repeats a message's `usage` on every row of
   that message, and the miner added every row, overcounting agent output 2 to 5 times. Inline output
   is read from the sessions the item's own run records name, inside each run's start and end. Run
   records' `spend` overcounts the same way. Correcting it is 225/06's (`225/02 Q1`), not this ADR's.

**Alternatives considered.**
- *Split inline work by phase (refine counts as governance, the build step as build).* Rejected for
  this milestone. It needs turn-level phase attribution the miner does not have. Reporting it as
  unsplit is honest, and the spike can still compare like with like.

**Consequences.** A version 1 report changes in one way: types outside the table move from
governance to unattributed, and the inline bucket appears. The golden render baselines are not
affected.

## ADR-004: The prompt audit's role-tool rule reads the helpers' grants at version 2

**Status:** Accepted
**Date:** 2026-12-08

**Context.** Rule one of the prompt layer (`packages/work/src/audit/prompt-layer.mjs`) attributes a
backticked program a clause orders run to exactly one bolded role word, through the declared
`ROLE_WORDS` map, and checks it against that agent's installed grant. The map holds the eight roles
only. A version 2 command that orders **the judge** to run `aof …` is never checked, which is the
judge's read-only boundary failing silently, the very case rule one exists for.
`resolveRoleRouting` (`packages/work/src/commands/audit.mjs`) treats a role as spawned only when the
config says so.

**Decision.**
1. `ROLE_WORDS` gains the helpers, keyed by agent id: `aof-judge` with "judge", and the two build
   helpers with "light helper" and "standard helper". The map stays the one hand-maintained list
   (77/ADR-003 §4).
2. The grant is read from the installed rendering of the helper, per runtime, as for a role
   (77/ADR-003 §5). A helper that is not installed has no grant to check, and nothing is reported.
3. Routing: at prompt version 2 with a resolved mode of `orchestrated`, the helpers route as
   `"agent"`. At `solo`, nothing routes as an agent, as today. Version 1 routing is unchanged.

**Consequences.** The live version 2 texts are audited for the first time. A finding there is a real
defect in PR #31's text, fixed in the story that finds it.

## ADR-005: A role-steering key is reported by what it no longer reaches, derived from the version 2 render

**Status:** Accepted
**Date:** 2026-12-08

**Context.** The SPEC asks that, at version 2, a key that only steers a role agent is reported and
not silently ignored. Read against the code, such a key has not stopped working. The role agents are
still installed at version 2. `work.agents.productOwner` is still read by `shatter`, `add-milestone`,
`insert-milestone`, `add-story` and `insert-story`, whose text has no version 2 replacement. A
role-keyed `work.agents.models` entry still sets the model of a role those commands spawn. What has
changed is that the four version 2 lifecycle commands no longer read the key. Reporting it as inert
would be false, and an operator who removed it on that advice would change how `shatter` runs.

**Decision.**
1. `aof project validate` (`packages/core/src/application/bindings/config-inspect.mjs`) reports, at
   prompt version 2 and at **warn**, under the code `agent-key-narrowed`:
   - `work.agents.productOwner`, naming the installed commands that still read it. Today that is
     the five above.
   - each `work.agents.models`, `work.agents.effort` and `work.agents.runtimes.<runtime>.models`
     entry keyed by a role agent, naming the installed commands that still name that agent.
   When no installed command still reads the key, the message says it reaches nothing, and that is
   the inert case the SPEC names.
2. "Still reads" and "still names" are **derived from the version 2 render**, the commands' and
   skills' composed text, never a hand list. A helper-keyed entry is in use and reports nothing.
3. Version 1 reports nothing new. The config stays valid, since a warn is not an error.

**Alternatives considered.**
- *Report the keys as inert.* Rejected, for the reason above.
- *Defer to `prompt-v2-by-default`, when the briefs are removed.* Rejected. The operator who opts in
  now is the one who needs to know that the key no longer reaches `refine`.

**Consequences.** The report narrows on its own as later milestones give more commands a version 2
text, and once the briefs are removed it reads "reaches nothing". The SPEC's scope bullet is
satisfied in this corrected sense, and the correction is recorded in `STATE.md`.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
|---|---|---|---|
| FF-22501 | With every practice on, no sentence that only a `promptVersions: [2]` fragment holds appears in any version 1 render, and every such fragment targets a member the version 2 overlay installs or replaces. A leak into a version 1 render must be detected. | `test/arch/practices/acd-version-scoped-prose.test.mjs`, registered in `test/arch/practices/index.mjs` (landed by 225/01) | ADR-001 |
| FF-22502 | At each prompt version, every installed agent is scoped by exactly one frozen-set member. The version 1 compile deep-equals the base-only compile, and `aof-judge`'s grant is a subset of `Read, Grep, Glob`. An unscoped helper, or a write grant on the judge, must be detected. | `test/arch/bundle/acd-frozen-set-compiled.test.mjs`, its "arch/225 FF-22502" cases (landed by 225/03 as its own file; folded into the frozen set's control at `aof:verify 225`, since FF-12405 leg 10 holds `test/arch/bundle` at 23 controls) | ADR-002 |
