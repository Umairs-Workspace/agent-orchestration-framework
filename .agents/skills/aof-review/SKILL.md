---
name: "aof-review"
description: "Review the operator's own build of a story — run its tests, walk continue's gate ladder and review lanes over the change, and hand every finding back. Builds nothing and fixes nothing; a clean review moves the story to in-review for aof:verify."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <story or task ref> [--solo | --orchestrated]

# review

<!-- aof-prompt-version: 2 -->

Review the supplied change and report findings. Use the arguments supplied to `$aof-review`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.
