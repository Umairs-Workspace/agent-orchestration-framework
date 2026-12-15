---
name: "aof-refine"
description: "Refine a spec milestone in SPEC.md or break an acceptance-criteria milestone into stories and write task features. With --all, cover the full scope. With --autonomous, decide from evidence and ask only when blocked."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <item ref - NN or slug> [--all] [--autonomous] [--solo | --orchestrated] [--thinking <level>]

# refine

<!-- aof-prompt-version: 2 -->

For `delivery: spec` follow the direct milestone route in the procedure. Story and scenario instructions apply to `acceptance-criteria` only.

Frame the item and write its story contracts. Use the arguments supplied to `$aof-refine`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.

Without `--autonomous`, business-rule questions require actual answers. With `--autonomous`, decide from evidence and ask only for a blocker under the autonomous procedure. Elapsed time never supplies an answer. Doctor the example map before writing tasks.
