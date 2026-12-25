---
aof-generated: true
description: Read the questions the loop is waiting on — each open ask in full, with the exact `aof work answer` line that replies to it.
argument-hint: "[--all] [--json]"
aof-invocation: /aof:questions
aof-runtime: claude
---

<objective>
Show the operator every question a loop has stopped a lane to ask, so they can read and answer it
from this session. Read-only: this command prints the questions and answers none of them.
</objective>

<process>
1. Run `aof work questions` from the repository root — add `--all` when the operator asks for every
   workspace on this node, and `--json` when they want the rows as data. The verb reads the ask files,
   the local mesh store and the item run records directly, so it answers when the portal is stale or down.
2. Print what it printed, unchanged: each question in full, its choices, whether it is parked, stale
   or on another node, and its `aof work answer <ref> "…"` line. A stale row's loop
   stopped: it has no answer line and `aof work resume <ref>` clears it, unless it is an approval, which
   `aof work approve <ref>` settles with no loop. A row from another workspace names the
   checkout to answer from.
3. `No open questions.` is a complete answer: say so and stop.
</process>

<output>
The verb's rows, as printed. Write no file, and never run `aof work answer` or `aof work approve` yourself — answering is
the operator's call; hand them the line.
</output>
