---
aof-generated: true
description: Insert a milestone at a target position — scaffold NN_milestone_slug at --at P and re-index every item ≥ P up by one, keeping the stream valid. The placement twin of add-milestone.
argument-hint: "<short milestone description> at <position P> [--delivery spec|acceptance-criteria|acd]"
aof-invocation: /aof:insert-milestone
aof-runtime: claude
---

<objective>
Frame a new milestone at a **specific position** `P` in the stream — not appended at the tail. The
placement twin of `aof:add-milestone`, and since milestone 127 exactly what its name says: a scaffold
into the backlog, PROMOTED AT `P`. It writes the SAME spine-only `milestone_<slug>/` folder (SPEC +
STATE) `add-milestone` writes, then hands it to `aof work promote --at P` — the one verb that mints a
number — which slots it at `P` and re-indexes every pre-existing item that was `≥ P` up by exactly
one. Use when work discovered mid-flight belongs *beside* related items in the roadmap.
</objective>

<config>
Read `.aof/aof.config.json` → `work.dir`, `work.agents`. Resolve refs with `aof work find` /
`aof work next --json` — never hand-glob `**/*.md`.
</config>

<process>
For: "$ARGUMENTS"
1. **Resolve slug + position.** Slug = kebab from the description. Target position `P` = the `at <P>`
   the caller gave (the number the new milestone should occupy). Exclude the optional
   `--delivery <value>` pair from the description. Accept one of `spec`, `acceptance-criteria`
   or the alias `acd`. Stop for a repeated or missing value.
2. **Placement + re-index is MECHANICAL — the CLI, never hand-edited.** Run
   `aof work insert-milestone "<slug>" --at <P> [--delivery <value>] --json`.
   Pass the choice only when supplied. Otherwise the CLI applies `work.delivery`,
   including the legacy fallback. This scaffolds the folder at `P` from
   `.aof/templates/work/milestone/` (the SAME templates `add-milestone` uses) AND renumbers every item
   `≥ P` up by one, rewriting `depends`/`parent`/frontmatter so nothing dangles — leaving
   `aof work validate` green. **Never** renumber folders or rewrite references by hand (ADR-002).
3. **Count-gated confirmation (ADR-004).** If the CLI reports the shift needs confirmation (many items
   must move — a costly re-order), surface the count to the user and re-run with `--yes` once they
   confirm. Preserve the same delivery option on retry. When only a handful shift it proceeds automatically. `--yes` carries autonomous intent.
4. **Frame the prose into the scaffolded SPEC.** Keep the recorded `delivery`. Author
   `## Objective` and `## Scope` (in/out). For spec, fill `## Acceptance` with observable
   results and how to check each one. For acceptance-criteria, leave `## Stories` empty.
   Write each spec promise on one line with a stable unique ID. Pick the required
   verifier and name the exact test case when automated. Replace examples with actual results.
   `- [order] agent | CSV rows follow the visible sort order.`
   `- [headers] test export/empty | Empty tables yield only the headers.`
   `- [display] human | The operator confirms the preview is readable.`
   Leave Sign-off to the CLI.
   Ask only the framing questions you cannot infer. If `work.agents.productOwner == "agent"`,
   spawn `aof-product-owner` to author SPEC. Otherwise write it inline.
5. Frame ONLY — no stories, no conditional docs, no code (absence is information).
</process>

<progress_tracking>
The milestone lands at `status: not-started` in `SPEC.md` frontmatter, occupying position `P`.
</progress_tracking>

<output>
Report the path, position, objective and recorded delivery. Confirm `aof work validate` is
green after the re-index. Use `aof:build <P>` for an agreed spec or `aof:refine <P>` for
acceptance-criteria.
</output>
