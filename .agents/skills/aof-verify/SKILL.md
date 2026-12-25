---
name: "aof-verify"
description: "Verify and accept a work item. Run this command whenever the operator asks for an item to be verified; never do its checks by hand. For spec milestones publish evidence-based sign-off and OUTCOME. For acceptance-criteria run scenario checks, record findings, sign off and capture lessons."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <item ref> [--url <baseUrl>] [--autonomous] [--skip-code-review <reason>] [--skip-step <step> --skip-reason <why>] [--thinking <level>]

# verify

<!-- aof-prompt-version: 2 -->

For `delivery: spec` follow the direct milestone route in the procedure. Story and scenario instructions apply to `acceptance-criteria` only.

Verify the evidence and record the acceptance decision. Use the arguments supplied to `$aof-verify`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.
