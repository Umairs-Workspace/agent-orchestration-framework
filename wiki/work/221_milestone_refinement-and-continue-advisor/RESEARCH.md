# Advisor availability and response format

Measured on 2026-12-06 with Claude Code 2.1.336. These probes used a synthetic question. No project material was submitted.

| Question | Evidence | Consequence |
| --- | --- | --- |
| Can a Codex parent reach a Claude one-shot? | The restricted sandbox returned a JSON sign-in error and exit 1. With host access the same synthetic request exited 0 in about 2.1 seconds. The response contained both a string in `result` and a typed object in `structured_output` with kind `check` and nonempty advice. The first failure does not distinguish network from credential-store access. | Parse the structured object for advisor requests. Treat lack of access as an unavailable advisor and continue. The parent need not request a permission change to finish the decision. |
| Does disabling ordinary tools also disable the advisor? | The CLI lists `--tools`, `--effort` and `--json-schema`. The vendor specifically documents `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` for native consultation. The successful one-shot used both the empty tool list and that override. | Set the override on the child explicitly. The probe did not establish that the empty tool list alone suppresses the native tool. |
| Can AOF predict native availability and observe consultations? | Claude Code documents provider and model eligibility, its ability to omit an ineligible advisor, and session-level status. The documented interface gives no stable persisted event schema for counting consultations. | Preflight known incompatible pairs. At decision time use the actual session tool. Verify live behavior from a witnessed consultation and the parent's decision record. Defer transcript-based observation. |

The launch probe used print mode, JSON output, the three-kind answer schema, an empty tool list, strict MCP config, disabled slash commands, no permission prompts or session persistence, model `sonnet` and low effort. This proves the one-shot transport on this host. Live end-to-end phase tests belong to Story 02.

Claude Code documents native availability on eligible providers, a minimum version of 2.1.260 for print/SDK use and 2.1.300 on supported Anthropic-managed AWS/Google offerings. Its eligibility table compares specific model versions. An operator can attach an advisor with `/advisor` independently of AOF. [Claude Code advisor reference](https://code.claude.com/docs/en/advisor)
