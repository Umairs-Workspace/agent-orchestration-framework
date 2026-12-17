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
default.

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
Claude respects `CLAUDE_CONFIG_DIR`. A different file at either destination stops
the install. To uninstall the shortcuts, remove only the files created in this step.
