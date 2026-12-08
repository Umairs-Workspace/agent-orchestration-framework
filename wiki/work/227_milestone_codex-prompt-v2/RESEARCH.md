---
doc: research
---
# 227 · Codex capabilities used by version 2

Gathered 2026-12-08 against this checkout and the installed `codex-cli 0.174.0-alpha.17`.

## Can a project give a judge a read-only sandbox?

A custom agent inherits its parent’s filesystem permissions. The official schema documents which features an agent can disable. The matching release’s `apply_role_to_config_inner` copies a limited set of fields from the parsed agent file. It copies the model and selected feature settings. Its override type has no sandbox field. Disabling shell alone also falls short of a filesystem grant. This rules out promising a read-only judge inside a writable build on the measured release. The evidence is documentation and matching implementation source. No judge was spawned. [Custom agent schema](https://developers.openai.com/codex/subagents#custom-agent-file-schema) · [Codex role loader at the installed tag](https://github.com/openai/codex/blob/rust-v0.174.0-alpha.17/codex-rs/core/src/agent/role.rs#L29-L99)

AOF protects project settings in `packages/core/src/codex-settings.mjs:16`. The separate agent TOML emitter in `packages/core/src/adapters.mjs:478` emits instructions, identity and optional model/effort. Changing the settings protection would neither alter the native role loader nor establish a grant.

## Does App Server expose a model override on spawn?

There are two interfaces. The installed binary’s `codex app-server generate-json-schema --experimental` lists `thread/start` and `turn/start` in `ClientRequest.json`. It has no client request for spawning a model-side helper. AOF uses these thread and turn methods in `packages/execution/src/codex-app-server.mjs:275`. The model inside a thread can have a native spawn tool. In the matching Codex source the tool schema can expose or remove the model field according to its multi-agent mode and options. The tool in this interactive session advertises `model`. A model catalogue or that interactive observation cannot establish what a particular loop-driven turn was offered. [App Server protocol](https://developers.openai.com/codex/app-server) · [Versioned spawn tool constructors](https://github.com/openai/codex/blob/rust-v0.174.0-alpha.17/codex-rs/core/src/tools/handlers/multi_agents_spec.rs#L64-L151)

For a named agent, the model in its TOML applies when the role is loaded. That path works across tool schemas that can select a named agent but differ on the per-call model field. A deployment-specific capability claim still needs the actual model-visible schema in a driven turn. No such turn ran during refinement. [Custom agent model resolution](https://developers.openai.com/codex/subagents#custom-agents)

## What already renders?

Ran `loadBundle({config})` and `renderBundleOutputsWithConfig` for Codex at both versions. Version 2 installed 14 guides and both build helper TOMLs. Setting the light tier in the Codex map to `gpt-6.2-sol` emitted that literal model. Setting the standard tier to `haiku` omitted its model line. Neither version installed a judge. The four procedure lengths matched across versions and none contained a guide path. The v2 overlay still names the v1 Codex sections for both the entry and attachment. A missing model line proves omission only. Operator-visible diagnostics need a separate check through project validation.

## What already reviews independently?

The review drive starts a fresh Codex thread for a new review pass, supplies the captured change and settles the report against the worktree comparison. It currently reads the entire QA TOML and appends it to the review launch. The post-review comparison detects edits outside the allowed work records. It does not restrict the review thread’s filesystem permissions. See `packages/work-loop/src/commands/runtime-assets.mjs:16` and `packages/work-loop/src/commands/drive.mjs:180`.
