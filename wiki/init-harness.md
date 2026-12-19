# Build the project harness from earlier sessions

In a Claude Code session at the project root, run **`/aof:build-harness`**.
In Codex use **`$aof-build-harness`**. The same project command works for the
first build and later improvements. Append `--runtime claude` or `--runtime codex`
to restrict which session history to consider. The default includes both.

The command ships in the AOF work bundle. If the project already has an older
bundle, preview `aof work update --dry-run` and run `aof work update`. For a new
installation use `aof work init`. Start a fresh session after installation.
No user-wide installation is required.

## What to expect

1. The assistant checks the project before scanning history. It summarizes lessons,
   declared checks, guidance, decision challenges, evaluations and replays.
   If protection already exists, it warns and waits for your choice.
   **Extend** looks for gaps. **Review** is read-only. **Cancel** stops before
   reading sessions. An incomplete inventory allows only Review or Cancel.
   Inventory also compares installed build-harness and retrospective procedures
   with the shipped versions. Review any warnings and local overrides before
   updating. In Extend, finish or set aside outstanding checks in `attention`
   before looking for new corrections. Recovery can end without opening sessions.
2. With permission it lists matching sessions by runtime, date and reference.
   Select which excerpts may enter the assistant's context. You can instead
   inspect them privately and supply a sanitized summary. Never share raw logs.
3. The assistant reads the selected exchanges in order and looks for corrections,
   repeated decisions, changes of mind and legitimate exceptions. It checks the
   current project before proposing a change. Expect evidence, a concrete failure,
   an allowed example and the risk of false alarms for each recommendation.
4. Accept for preparation, edit, defer or dismiss each recommendation. Select a
   real owning work item. If none exists, the assistant offers to create one with
   your permission. An approved summary can become feedback and a lesson through
   the existing retrospective process.
5. Review the [proposed check or guidance](guardrails.md) or
   [decision challenge](decision-challenges.md). A separate
   [independent evaluation](retrospective-evaluation.md) is optional.
   Approval, activation, tests and [replay](guardrail-effectiveness.md) have
   separate permission steps. Replay can incur provider charges.

## How tests are selected

Verifying a guardrail requests only its approved suite. A source scan may read
many files inside that suite. Application edits get their own impact assessment
with `aof test --suggest`, the project testing guide and the full change since
the starting revision. The assistant explains affected consumers and any
filename filters that can run extra suites. An unconsumed AOF history record
alone adds no application tests. Project mappings and mandatory checks still apply.

Before a broader run, including all feature tests, the assistant explains the
risk, cost and narrower alternatives and waits for explicit approval. A declined
run leaves its coverage outstanding. Required acceptance gates still apply.

For a real trial, privately note one mistake and a similar action that should
still be allowed. Keep the expected answers out of the fresh session. Compare
both decisions after the approved change and record any misses or false alarms.
On a second invocation, check that the command detects the prior intervention
and offers to review or extend it.

## What the assistant can see

`aof harness review --inventory --json` inspects the project without opening
session stores. It reports counts and up to twelve examples per category.
Counts of checks and guidance include pending and retired histories. Check
the current state and actual delivery before treating a rule as active.

For approved guidance, inventory shows Claude and Codex delivery separately.
Missing or stale rules appear in `attention`. Review `aof assets apply --dry-run`
before restoring outputs. Include approved project rules and the managed Claude
ignore file in the same commit. Confirm both runtimes on a fresh checkout.

`aof harness review --sessions --json` returns references and coverage without
message text. A session ID beginning with `s-` selects up to twelve recent
eligible user turns and their preceding assistant excerpts, up to 320 characters
each. Inspect a selected ID with `aof harness evidence <id>` in your terminal.
A changed sample invalidates the reference. Acting through the assistant shares
the returned excerpts with its provider. Sensitive text filters are imperfect.
A long conversation may need a summary of earlier events from you.

Claude logs come from the project directory under
`~/.claude/projects` or `$CLAUDE_CONFIG_DIR/projects`. Codex stores projects together under `$CODEX_HOME/sessions`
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

## Optional terminal summary

The plain `aof harness review` command offers a separate local summary based on
English correction cues. The assistant command uses the session index and
your selected excerpts directly, so its analysis can include implicit
corrections outside those patterns. The local summary, project initialization
and history inspection never activate a guardrail.
