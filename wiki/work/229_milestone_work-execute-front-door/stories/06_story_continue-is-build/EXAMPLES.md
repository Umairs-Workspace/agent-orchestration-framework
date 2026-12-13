# 229/06 · aof:continue is aof:build — example map

## R1 · The step is called `build` wherever a person types or reads it, and `continue` is refused
- E1 · After `aof work init` with runtimes Claude, OpenCode and Codex, `/aof:build` is installed for each under prompt version 1 and version 2, and no `continue` command is [proposed]
- E2 · `aof work build 229/03` opens the build door, and `aof work continue 229/03` answers `Unknown work command "continue".` [proposed]
- E3 · `aof work drive continue 229/03` is refused, naming `build` as the phase [proposed]
- E4 · A mesh worker dispatched `build` for 229/03 types `/aof:build 229/03` [proposed]
- E5 · The board's action for a refined story in progress reads "Build" and copies `/aof:build <ref>` [proposed]

## R2 · Config keys and flags name `build`, and an old key is never silently ignored
- E6 · `work.agents.session.effort.build: "xhigh"` makes build sessions think at xhigh [proposed]
- E7 · `aof work loop 229 --model build=opus` runs build on opus, and `--model continue=opus` is refused, naming `build` [proposed]
- E8 · A config that still holds `work.agents.session.effort.continue`: `aof work loop 229` refuses as `config-key-renamed`, naming the new key and `aof work update` [proposed]

## R3 · A run recorded before the rename is read as `build`
- E9 · A loop declared before the rename, with `phase: "continue"`, halted: `aof work resume` continues it at the build step [proposed]
- E10 · `aof work controls record 228` credits 228's `phase: "continue"` runs to `loop:build-to-green` [proposed]
- E11 · `aof work observe 228` reports those runs under `build` [proposed]
- E12 · The run record files themselves still say `phase: "continue"` after any of these reads [proposed]

## R4 · `aof work update` rewrites the renamed keys and the commands, keeping what a person edited
- E13 · A consumer config with `work.agents.session.effort.continue: "high"`: after `aof work update` it holds `...effort.build: "high"`, the old key is gone, and the update names the rewrite [proposed]
- E14 · A config with both `...effort.continue: "low"` and `...effort.build: "high"`: `build` keeps "high", and `continue` is removed and named [proposed]
- E15 · The same update removes the generated `continue` command files and installs `build`. A hand-edited `.claude/commands/aof/continue.md` stays and is named [proposed]
- E16 · `aof work update --dry-run` lists the key rewrite and the file changes, and writes nothing [proposed]

## Questions
- Q1 · technical · defaulted ADR-007 · Does the CLI phase door become `aof work build`? Yes. The door is the phase's own name (`work:${phase}`), so it follows the phase.
- Q2 · technical · defaulted ADR-007 · What does a command do while the config still holds a renamed key? The loop, `start` and the drive refuse as `config-key-renamed` before any session starts, naming the update. `aof work doctor` reports the same as an error. A silently ignored key would run with a default the operator did not choose (memory: opt-in config needs an adoption path).
- Q3 · technical · defaulted ADR-007 · Does the guide `continue-milestone.md` follow? Yes, as `build-milestone.md`, in both prompt versions.
- Q4 · technical · defaulted ADR-007 · Which config keys are renamed? Every key that names the phase: `work.agents.session.models.continue`, `work.agents.session.effort.continue`, `work.loop.agents.continue` and `work.loop.runtimes.continue`, plus the same keys in the local config overlay.
