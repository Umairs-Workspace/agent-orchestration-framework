---
doc: research
---
# 214 · Claude Design transport probe

Tested from local Codex on 2026-11-30 with Claude Code 2.1.332. Each invocation started in an empty temporary directory outside the repository. The only prompt sent to print mode was a synthetic capability question.

| Observation | Evidence | Consequence |
| --- | --- | --- |
| Authentication differs across the sandbox boundary | `claude auth status --json` reported signed out in the sandbox. The same command with host approval reported a signed-in claude.ai account on the first-party provider. | Distinguish a sandboxed sign-in failure from a signed-out host. |
| Print mode completed a model turn without an Artifact tool | Ran the command below. The CLI's initialization event omitted `Artifact` from its tool list, the result subtype was `success`, and the model answered “No.” | Selecting the tool on this invocation did not make it available. Exit status alone cannot establish Design support. |
| Interactive launch reached a real Claude Code terminal | Codex launched the CLI in a pseudo-terminal. In the fresh scratch directory, Claude presented its workspace trust screen before handling the initial prompt. | Account sign-in and permission to use a directory are distinct prerequisites. |

```sh
claude -p --tools Artifact --strict-mcp-config --permission-mode dontAsk \
  --no-session-persistence --verbose --output-format stream-json \
  'For a capability check, do you have the built-in Artifact tool? Answer yes or no. Do not call any tool or publish anything.'
```

Automatic approval review declined the proposed test that would copy the project's existing private design system into a new hosted canvas. The command did not execute. A synthetic design system in a private test canvas can exercise the same transport without copying project data. The remaining proof requires the same board to survive publication, revision and read-back with two distinct versions. Capture the board, runtime and installed token files from the reviewed version.
