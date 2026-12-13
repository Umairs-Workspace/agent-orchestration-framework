# Prompt version 2

A project's top-level `"version"` in `.aof/aof.config.json` selects which generation of the bundle's
prompts `aof work init` and `aof work update` render.

```json
{
  "name": "my-project",
  "version": "2"
}
```

| `version` | What is rendered |
| --- | --- |
| unset, `"1"`, `1` | Version 1: exactly what was rendered before the key existed. |
| `"2"`, `2` | Version 2: described below. |
| anything else | Version 1, and `aof project validate` reports `unknown-prompt-version`. |

Switching in either direction is one `aof work update`: the lock file removes generated files the
selected version no longer wants and writes the ones it adds. Version 2 changes no record format, no
CLI verb and no template, so a project can move between the versions without migrating anything.

## Why

Version 1 delegates through eight role agents (`aof-developer`, `aof-qa`, …). Their briefs hold the
working guidance — how to review, how to build, how to write a contract — and a session reads a
brief only when it is spawned as that role. A solo session, which is the version 1 default, never
reads them. Version 2 moves that guidance into files every session is told to read, and lets the
session decide how to split its own work.

## What version 2 changes

**Guides, read on demand.** Installed under `.aof/guides/`, runtime-independent:

| Guide | Read when |
| --- | --- |
| `delegation.md` | before a session starts any helper |
| `reporting-bar.md` | before any review lens |
| `build.md` | before a build |
| `structural-review.md`, `behavioural-review.md` | the two review lenses every story gets |
| `design.md`, `design-conformance.md` | items with UI |
| `contract.md`, `framing.md`, `research.md` | refine |
| `security.md`, `compliance.md` | refine's Decide step asks whether each applies, every time |
| `build-milestone.md` | `build` on a milestone or a story span |
| `finding-triage.md` | the close of a review with surviving non-Blocker findings |

**Helper tiers on Claude Code and OpenCode.** They carry a model and a tool boundary, not a role; the guidance a helper
needs is the guide it is handed.

| Helper | Default model | Tools | For |
| --- | --- | --- | --- |
| `aof-helper-light` | `haiku` | read and write | searches, mechanical edits, simple fixes |
| `aof-helper-standard` | `sonnet` | read and write | ordinary code changes |
| `aof-judge` | the session's | read-only | review lenses and design-fidelity judgements |

Pin a tier's model with the map role agents already use, keyed by the helper's name:

```json
{ "work": { "agents": { "models": { "aof-helper-light": "haiku", "aof-judge": "opus" } } } }
```

`work.agents.runtimes.<runtime>.models` takes the same keys for a per-runtime choice.

**The mode.** `work.agents.mode` keeps its two values, and `--solo` / `--orchestrated` still override
it for one run.

- `orchestrated` — the version 2 default. The session decides how to tackle the work: all of it
  inline, parts handed to helpers, or independent parts in parallel.
- `solo` — the session starts no helper.

`work.loop.agents.<phase>.mode` still overrides it for a loop-driven phase.

**One ready story.** The build owner keeps one run in the current checkout. In
orchestrated mode a helper can search for callers or write tests against a settled
interface while the owner implements it in separate files. The same choice applies to
direct builds and inside a lane assigned by the loop. The loop still schedules stories.
Keep coupled edits and small fixes inline. Every helper uses a slot under the dispatch
bound. The owner integrates the change, reruns checks and reports why work stayed inline
or which helpers ran and what they did. Only a separate review can establish independence.

**The lifecycle commands.** `build`, `refine`, `verify` and `review` are rewritten for the above.
`build` moves its milestone walk, finding triage and design-conformance procedure into guides, so
a session building one story no longer loads them.

**Practice prose.** A session at version 2 reads no role brief, so the prose a practice adds to a
brief reaches that session through a twin: a fragment with `"promptVersions": [2]` that fills a slot
of the version 2 `refine` command, at the step that acts on it. A twin carries only what the command
and its guides do not already say, and the brief keeps its own fragment, because other commands
still spawn the role agents. A twin reaches the runtimes its brief reaches, including Codex.

| Twin | Brief it carries for | Slot in the version 2 `refine` | Runtimes |
| --- | --- | --- | --- |
| `discovery-product-owner-v2` | discovery, `aof-product-owner` | `contract.discovery` | Claude Code, OpenCode, Codex |
| `discovery-architect-v2` | discovery, `aof-architect` | `contract.discovery` | Claude Code, OpenCode, Codex |
| `discovery-qa-v2` | discovery, `aof-qa` | `contract.formulation` | Claude Code, OpenCode, Codex |
| `operator-aware-product-owner-v2` | operator-aware, `aof-product-owner` (replaces discovery's) | `contract.discovery` | Claude Code, OpenCode, Codex |
| `operator-aware-architect-v2` | operator-aware, `aof-architect` (replaces discovery's) | `contract.discovery` | Claude Code, OpenCode, Codex |
| `operator-aware-researcher-v2` | operator-aware, `aof-researcher` | `contract.discovery` | Claude Code, OpenCode, Codex |
| `design-system-designer-v2` | design-system, `aof-designer` | `decide.designer` | Claude Code, Codex |

A fragment with no `promptVersions` is for every version, as before, and a version 1 render never
selects a twin. At version 2, `aof work doctor` warns `practice-brief-only` when a practice that is
on has a brief fragment for a selected runtime and no version 2 fragment for that runtime.

## Codex

The native skills are `$aof-refine`, `$aof-build`, `$aof-review` and `$aof-verify`. If the launcher exposes named profiles, select the `aof-helper-light` profile or `aof-helper-standard` for build work. If it exposes only task names, work inline. A model pin in TOML does not prove which model ran. Check the launch record for the profile and model. Pin each tier in `work.agents.runtimes.codex.models` using a native model ID. Unpinned tiers inherit the session model. Codex custom agents inherit the parent sandbox, so the judge is absent. Interactive review is labelled **inline self-review**. Independent loop review uses a fresh Codex session for the captured build.

## What version 2 does not change yet

- **The role agents are still installed.** Other commands (`assimilate-code`, `shatter`, `migrate`,
  `manual`, the `add-` and `insert-` commands) still name them. They are removed once every command
  that names one has a version 2 text.
- **Concurrency:** the three-story maximum is a command instruction for interactive milestone walks, not a new hard scheduler limit. The loop’s existing dispatch bound is unchanged.
