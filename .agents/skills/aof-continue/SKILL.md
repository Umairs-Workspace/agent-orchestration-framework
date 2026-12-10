---
name: "aof-continue"
description: "Execute/resume a work item — build its tasks to green, then structural + behavioural review. For a milestone, walks every story to built-and-reviewed; refining stays with `aof:refine`, accepting with `aof:verify`."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <item ref, or a NN/MM-PP story span> [--solo | --orchestrated] [--autonomous] [--thinking <level>]

# continue

<!-- aof-prompt-version: 2 -->

Build the requested scope and review each story. Use the arguments supplied to `$aof-continue`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.
