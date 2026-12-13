---
name: "aof-verify"
description: "Verify and accept a work item — run the automated + agent-run checks, bring a human in only for genuine @uat acceptance, log/triage findings, capture process lessons in RETROSPECTIVE, sign off, mark done. A milestone is accepted once its stories are."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: <item ref> [--url <baseUrl>] [--autonomous] [--skip-code-review <reason>] [--skip-step <step> --skip-reason <why>] [--thinking <level>]

# verify

<!-- aof-prompt-version: 2 -->

Verify the evidence and record the acceptance decision. Use the arguments supplied to `$aof-verify`. Read procedure.md and .codex/aof/workflows/workflow-contract-v2.md before starting.
