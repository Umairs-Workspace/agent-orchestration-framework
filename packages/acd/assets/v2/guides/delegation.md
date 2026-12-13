# Delegation

How a session splits its work. The command decides WHAT is produced; this file says who may do it.
Nothing here changes a gate, a document or a contract.

## The two modes

- **`orchestrated`** — you decide how to tackle the work: do it all in this session, hand parts of it
  to helpers, or run independent parts in parallel. Deciding to do everything inline is a valid
  answer, and for a small or well-understood change it is usually the right one: a helper starts
  cold, re-reads what you already hold, and hands back a summary you then re-read.
- **`solo`** — start no helper at all. Every part of the work is done in this session, in turn. Solo
  exists for a runtime with no helper tool, for a cost cap, and for a session the loop wants kept to
  one context.

The mode changes only WHO does the work, never WHAT is produced: the same documents, the same
contract, the same gates and the same review lenses.

## Codex launchers

If the launcher exposes named profiles, select the `aof-helper-light` profile for a small task
or `aof-helper-standard` for a larger change. If it exposes only task names, work inline.
Explain that named profiles are unavailable and claim no helper launch.
A task name or a model pin in TOML does not prove which model ran. Look for a launch record
that identifies the selected profile and model. Label interactive judgements **inline self-review**.

## When a helper pays for itself

An orchestrated session can delegate independent work within one story, even when it is
the only member of the wave. Use the same criteria for direct, milestone and loop builds.
Keep ownership of the story and choose a bounded assignment that justifies a cold start.

- **Independent parts** — a helper can write tests against a settled interface while you
  implement it in separate files. If both depend on an unresolved return type, keep that
  work inline until the decision is settled.
- **An independent judgement on a runtime that installs a read-only judge** — a review of work this session wrote. A reviewer that did not write
  the code cannot be talked into liking it.
- **A wide, shallow search** — delegate a broad read-only search for callers within the
  story's declared context when only a short answer needs to come back.

Keep small changes such as a spelling fix inline. Skip searches whose answers you already
know. In solo mode start no helpers, even for read-only searches.

## The helpers

Claude Code and OpenCode install three helpers. Codex installs the two build helpers. Its custom agents inherit the parent sandbox, so interactive Codex judgements use labelled **inline self-review** and an independent loop review runs in a fresh Codex session. Give each helper the guide for its assigned work.

| Helper | For | Tools |
| --- | --- | --- |
| `aof-helper-light` | searches, mechanical edits, simple fixes and updates | read and write |
| `aof-helper-standard` | ordinary code changes | read and write |
| `aof-judge` | a review lens, a design-fidelity judgement — anything that decides | read-only |

- **Pick the lowest tier that fits the work.** The model each tier runs on is the project's choice
  (`work.agents.models`, keyed by the helper's name). For Codex, pin the named build helper in `work.agents.runtimes.codex.models` or let it inherit the session model.
- **Judging never goes below this session's own model.** `aof-judge` inherits it unless the project
  pins another. A weak reviewer is worse than none, because its clean result gets trusted.
- **Escalate once.** When a helper's work fails the tests, the retry goes up one tier — or back to
  this session — and is never repeated on the same tier.
- A runtime that can start a helper with a named model may do so for one task that fits no tier;
  say which model, and why, in the report. A runtime that cannot start a helper at all works solo
  and says so — it never claims an independent review it did not get.

## Rules every delegation keeps

1. **Only this session writes the record.** The run mint, every `aof work status` move, `STATE.md`,
   `DECISIONS.md`, `VERIFICATION.md` and `OUTCOME.md` are written here, never by a helper. A helper
   returns what it found or built; this session records it.
2. **Within a story, parallel writers must own disjoint files.** Assign each writer a subset
   of the story's `files:` in the current checkout, including your own share. Serialise edits
   to the same file. Separate stories dispatched in parallel each need their own worktree.
3. **Hand over a path and an anchor, never an inlined file.** A helper is told which lens file to
   read (`.aof/guides/<lens>.md`), which task `.feature` files and `reads:` entries are its scope, and
   what to return.
4. **A helper's report is a claim, not evidence.** This session integrates the work and
   re-runs the tests itself (`aof test --failed`, or the story's chosen suites). If a check
   fails, leave the task unchecked and stop before review until it passes.
5. **A helper that judges does not also fix.** A review lens reports; the fix is applied by the
   session that owns the build. On runtimes that install it, hand a judgement to `aof-judge`, which cannot edit.
6. **No more helpers at once than the dispatch bound**, whatever they are doing. Read
   `bound` from `aof work dispatch --list --json` and subtract all active helpers,
   including searches. At capacity, wait for a slot or work inline.
7. **A session the loop drives never fans out across stories.** When `AOF_RUN_ID` is set, the loop
   owns story scheduling, worktree allocation and run settlement. Stay in the assigned checkout.
   An orchestrated session may still use helpers inside its story.

## Handing work to another assistant

- Helpers stay on the primary assistant. An enabled toggle is not a task request: cross-assistant
  work requires a separate explicit request as well as enabled delegation.
- It is GATED by the operator toggle `work.agents.delegation` (default **off**). When it is **off**,
  do everything on this assistant's own model — do not shell out to another assistant's CLI (the
  `codex-*` skills are rendered non-auto-invocable in this state). Only when it is **on** may work
  be handed across, and only when that CLI is actually installed; if it is not, do the work here and
  never block on its absence.
- When delegation is **on**: bulk, mechanical, clear-spec implementation (scaffolds, migrations,
  wiring many similar step definitions) and bulk fact-gathering are its lane — hand them over
  through the **codex-implementation** skill, then review the diff, or verify the facts and
  sources, and run verification yourself before reporting.
- When delegation is **on**: app or UI verification that needs a running app, browser, simulator
  or screenshots goes through the **codex-computer-use** skill; never present its screenshots as
  proof of a behaviour it did not exercise.
- Whenever work is handed across, be explicit: state which model is being handed the work before
  the run, and name it again when reporting the result.
- Always keep judgement work — contract interpretation, ADR conformance, deviation calls, what a
  finding *means* for the design — on this session's own model; hand over only the mechanical
  residue.
