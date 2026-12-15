---
name: "aof-add-milestone"
description: "Capture a new milestone — scaffold its self-contained folder (SPEC + STATE, spine only) on the project's intake. Un-numbered in the backlog, or appended to the stream through `aof work promote`."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <short milestone description> [in <group/path>] [--in-stream] [--delivery spec|acceptance-criteria|acd]

Use the native skill $aof-add-milestone; $ARGUMENTS is the operator text after its name.

## Codex execution contract
Use only tools actually exposed by this session. File reading/editing, shell execution, search,
browser/image tools and native role tools are capability-dependent; Claude tool aliases are not
permissions. Instruction-level read-only boundaries do not claim enforced sandbox isolation.
In solo mode perform required roles inline and spawn nothing. Orchestrated independent work
requires a native launcher such as spawn_agent when exposed, independent context and support
for each selected model/effort; otherwise report native-role-capability-unavailable or
native-role-setting-unsupported before claiming independence. Stay within the resolved dispatch
bound and review/no-progress bounds. Read role settings from work.agents.runtimes.codex.
Never infer the primary assistant from the delegation toggle.
For questions, use an available native question tool, or ask explicitly in the conversation when
that tool is unavailable. Required answers remain pending until received. A driven business question
retains its map token and one-question-per-ask form. Permission approval uses the host approval flow,
not a question tool or elapsed time. AOF_NEEDS_INPUT is for an actually unanswered blocked turn,
never a fabricated native capability.

<objective>
Frame a new milestone with SPEC + STATE. Its delivery method is fixed at creation.
The item is BORN UN-NUMBERED on the project's intake — a number is minted by one verb,
`aof work promote`, and by nothing else (ADR-003 §1, ADR-005 §3).
</objective>

<config>
Read `.aof/aof.config.json` → `work.dir`, `work.agents`, `work.intake`. An ABSENT `work.intake` reads
as `"stream"`, so an existing project is unchanged without a migration; only the exact string
`"backlog"` selects the backlog. Resolve refs with `aof work find` — never hand-glob `**/*.md`.
</config>

<process>
For: "$ARGUMENTS"
1. **The folder — the backlog, under either setting.** `--in-stream` may appear anywhere in the
   arguments and is removed from them before the slug and title are derived; it decides only step 3.
   Remove the optional `--delivery <value>` pair before deriving the slug or title too.
   Accept one of `spec`, `acceptance-criteria` or the alias `acd`. Stop for a repeated or missing value.
   Slug = kebab. An optional group comes from the arguments (`in <group/path>`) and is a PATH and
   nothing more. The folder is
   `<work.dir>/backlog/[<group>/]milestone_<slug>/`: that is where a new milestone is written
   whichever way `work.intake` is set. Do NOT work out a stream number — there is none yet, and
   deciding one is `aof work promote`'s job (41/ADR-002).
2. **Resolve delivery before writing anything.** Run
   `aof work insert-milestone <slug> --resolve-delivery [--delivery <value>] --json`.
   Pass the operator's choice if supplied. Otherwise omit the flag so the CLI applies
   `work.delivery`, including the legacy fallback. Stop on refusal without creating a folder.
   Scaffold from `.aof/templates/work/milestone/` using the returned `delivery` unchanged.
   - `SPEC.md` — frontmatter with `type: milestone`, a bare `number:` with no value,
     `slug`, `title`, `delivery: spec` or `delivery: acceptance-criteria`, `status: not-started`,
     `owner: product-owner`, and today's dates. Write `# <Title>` without a number prefix,
     `## Objective`, `## Scope`, the section for that method only, and `## Dependencies`.
     For spec use `## Acceptance` with observable results and how to check each one.
     Write each spec promise on one line with a stable unique ID. Pick the required
     verifier and name the exact test case when automated. Replace examples with actual results.
     `- [order] agent | CSV rows follow the visible sort order.`
     `- [headers] test export/empty | Empty tables yield only the headers.`
     `- [display] human | The operator confirms the preview is readable.`
     Leave Sign-off to the CLI.
     For acceptance-criteria keep an empty `## Stories` for refinement.
   - `STATE.md` — frontmatter `doc: state`; `## Progress`; `## Notes & decisions`; `## Verification`.
     For spec keep the checkpoint, open questions and a link to SPEC.md evidence.
3. **Then the intake decides whether it stays there — unless `--in-stream` was given.** With
   `--in-stream`, run `aof work promote <slug> --json` straight after the scaffold, whatever
   `work.intake` says, and report the minted ref. That promote names no position, so the item lands
   at the tail. Without the switch, under `work.intake: "backlog"` it STAYS: the item is captured,
   and `$aof-promote <slug>` is what later schedules it (and the only way to name a position). Under
   `"stream"` (or an absent key) run `aof work promote <slug> --json` immediately and report the
   minted ref — the item lands appended at the tail, which is where `add-milestone` has always put
   it. A promote refusal after `--in-stream` is reported as a stop, and the item stays where it was
   scaffolded, in the backlog: never reach around the refusal by editing the tree.
4. Ask only the framing questions you can't infer (the objective, the scope boundary).
5. If `work.agents.productOwner == "agent"`, spawn `aof-product-owner` to author SPEC; else inline.
6. Frame ONLY — no stories, no conditional docs, no code (absence is information).
</process>

<progress_tracking>
The milestone starts at `status: not-started`. Keep the recorded method through promotion.
</progress_tracking>

<output>
Report the path, objective and recorded delivery. Under `"backlog"` without the switch,
schedule it with `$aof-promote <slug>` first. With `--in-stream`, or under `"stream"`, report
the minted ref. Once scheduled, use `$aof-build <NN>` for an agreed spec or
`$aof-refine <NN>` for acceptance-criteria.
</output>
