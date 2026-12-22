---
aof-generated: true
description: Print the `/goal` line that completes one work item with `aof:start`, ready to copy and paste. Prints text only; it starts nothing.
argument-hint: "<item ref> [--solo]"
aof-invocation: /aof:generate-goal
aof-runtime: claude
---

<!-- variant:generate-goal-procedure -->
<objective>
Give the operator one line to paste that sets a session goal and starts the work, so they never have to
remember it. Print it and stop: set no goal, start no work, write no file.
</objective>

<process>
For: "$ARGUMENTS"

1. `aof work find <ref> --json`, once. If it finds no item, more than one, or an item already `done`, say
   that in one line and stop. A range is refused too: `aof work start <range>` runs those.
2. Print this in a code block, on one line, with `<ref>` replaced by the ref the operator gave. Add `--solo`
   after the ref in the first sentence if they passed it. Change nothing else.

   ```
   /goal Use /aof:start <ref> to complete work item <ref>. Done when the latest `aof work find <ref> --json` output shown here has status done, or when everything else is finished and the last message starts "Waiting on you:" with the exact command or answer needed.
   ```

   In Codex the command is spelled `$aof-start`. Where the runtime has no `/goal`, print `/aof:start <ref>`
   on its own instead.
</process>

<output>
The code block, then this one line and nothing more: "Paste that to begin. If it stops to wait on you, reply,
then paste it again."
</output>
