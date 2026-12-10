---
name: "aof-refine"
description: "Refine a work item — break a milestone into independent stories, or author a story's task features (Three Amigos), producing ARCHITECTURE/DESIGN/RESEARCH as needed. With --all, cascade the whole item (break down + author every contract) and stop once for a single review at the end. With --autonomous, decide from evidence and ask only when blocked."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <item ref - NN or slug> [--all] [--autonomous] [--solo | --orchestrated] [--thinking <level>]

# refine

<!-- aof-prompt-version: 2 -->

Frame the item and write its story contracts. Use the arguments supplied to `$aof-refine`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.

Without `--autonomous`, business-rule questions require actual answers. With `--autonomous`, decide from evidence and ask only for a blocker under the autonomous procedure. Elapsed time never supplies an answer. Doctor the example map before writing tasks.
