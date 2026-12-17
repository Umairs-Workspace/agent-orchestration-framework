# Start the harness in an existing project

Choose a project where you remember having to correct an assistant. Before the
trial, privately write down the mistake and one similar action that should still
be allowed. Keep both out of the fresh session you will use to check the result.

## Start at the project root

Run `aof harness init --dry-run` to preview setup. Then run the following command
to initialize the project. This leaves user-level settings and history alone.

```sh
aof harness init
```

Append `--runtime claude` or `--runtime codex` for one runtime. Both are selected by
default. To review earlier sessions, run `aof harness review` with the same runtime
selection. You can run the review independently of setup.

Setup uses the normal work bundle installer, including project-local commands,
agents, hooks, settings, the work directory's Git files and the AOF lock. Review
the resulting diff and any native hook trust prompts. AOF fills a missing memory
selection with the local backend. A rerun keeps an existing work install. If
its files are missing, review `aof work update --dry-run` before repairing it.
Use your working tree's original diff as the baseline when undoing a trial.
Keep pre-existing work intact.

## Optional shortcuts for all projects

For a guided trial, install the shortcuts once. These commands only operate on
the user files listed below. They work before a project has AOF installed.

```sh
aof harness install --dry-run
aof harness install
```

| Runtime | User file | Invoke in a new session |
| --- | --- | --- |
| Claude Code | `~/.claude/commands/init-harness.md` | `/init-harness` |
| Codex | `~/.agents/skills/init-harness/SKILL.md` | `$init-harness` |

Start a new session at the project root and invoke the shortcut. Confirm the
project and runtime selection, review the preview and choose whether to initialize.
Choose separately whether to review history. The assistant can help you compare a
candidate with current tests and decisions once you decide what evidence to share.

Claude respects `CLAUDE_CONFIG_DIR`. A different file at either destination stops
the install. To uninstall the shortcuts, remove only the files created in this step.

## Review the evidence privately

`aof harness review` reads local JSONL logs. It never initializes a project, writes a
transcript or calls a model. Claude logs come from the project directory under
`~/.claude/projects`. Codex stores projects together under `$CODEX_HOME/sessions`
(default `~/.codex/sessions`), so AOF checks session headers to find the requested
working directory. Only messages scoped to the exact project root are eligible.
Other checkouts, subdirectory sessions and remote-only conversations can be missed.

Per runtime, the sample stops at 50 matching sessions, 500 files or 64 MiB.
Discovery examines up to 2,048 directory entries. Claude sorts the first 500
log files found by modification time. A limited sample can miss recent sessions.
Skipped entries include links, other projects and files without eligible turns.
A malformed entry can also cause the session to be skipped.
AOF samples at most the first 12 MiB and 50,000 lines of each matching log.
Review the counts for missing, skipped, malformed or truncated data. Codex
sessions with a header over 128 KiB are skipped. AOF uses human events when
available, falling back to model inputs for older logs. It ignores repeat copies
with the same session ID in a runtime.

The review shows up to three groups. English correction cues are a starting
point. A repeated request in one session is still a lead. Similar topics with
different wording can appear separately. For direct requests such as “Please
use Yarn instead of npm”, AOF compares the tool with the root package.json
pin and lockfiles. Conflicting requests or uncertain project files put the
change on hold. Matching protection calls for checking CI first. Other recurring
corrections need your interpretation and a comparison with current project
instructions and tests. Counts alone cannot establish a defect.

The summary contains no message text. Inspect an ID in your own terminal with
`aof harness evidence ID`, using the same project and runtime selection.
The result includes a local source reference, a short user excerpt and, when
available, a preceding assistant excerpt. Filtering can miss sensitive content.
Review it privately and supply a sanitized description or explicitly authorize
sharing that particular excerpt. Running the excerpt command through an assistant
puts the result in that assistant's context.

## Decide what to keep

Ask for the current protection, the smallest repair, a case that should fail and a
legitimate case that should pass. Treat historical directions as evidence only.
Dismiss stale or contradictory candidates. Deferring or dismissing makes no
persistent change, so the topic may recur on a later scan.

For a selected candidate, agree on the wording and capture it as feedback against
the owning work item. Use a backlog item when there is no owner. Follow the
[lesson and approval process](guardrails.md), then [compare the result](guardrail-effectiveness.md)
in a fresh session. Record whether it avoided the original mistake and allowed
the legitimate case. Keep the verdict open if either result is unknown.
