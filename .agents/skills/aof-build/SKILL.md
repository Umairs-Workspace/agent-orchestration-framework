---
name: "aof-build"
description: "Build and review a spec milestone directly, or build the requested stories and scenarios to green. Refinement stays with `aof:refine` and acceptance with `aof:verify`."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <item ref, or a NN/MM-PP story span> [--solo | --orchestrated] [--autonomous] [--thinking <level>]

# build

<!-- aof-prompt-version: 2 -->

For `delivery: spec` follow the direct milestone route in the procedure. Story and scenario instructions apply to `acceptance-criteria` only.

Build the requested scope and review each story. Use the arguments supplied to `$aof-build`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.
