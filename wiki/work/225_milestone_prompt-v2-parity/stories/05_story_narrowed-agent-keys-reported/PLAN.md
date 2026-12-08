# 05 · Validate says which commands a role key still reaches at version 2 — build plan

## Mechanism

The seam is `validateConfig` in `config-inspect.mjs`. It already holds the raw config and sets
`validatedVersion` before walking `work`, and `acdRoleSet()` already reads the version 2 member list.
Add one pass beside `validateAgentModelMap` / `validateAgentEffortMap`, run only when
`promptVersionFromConfig(raw) === 2`:

1. **Reach, from the render.** For each runtime in question, load the bundle with
   `loadBundle({ config })` at the project's version and at version 1 (the same config with
   `version` removed), render it with `renderBundleOutputsWithConfig(..., { runtimes: [runtime] })`,
   and keep the outputs that come from a member of kind `command` or `skill`. The rendered text then
   includes runtime variants, the files rendered with them and practice fragments, which is what the
   ADR means by "derived from the version 2 render". Map each output back to its command id (the
   resource id, not the file path: Codex renders one command as `SKILL.md` plus `procedure.md`).
   A key reaches a command when that command's text contains `work.agents.productOwner`, or the role
   agent's id.
2. **Which runtimes.** The project's effective runtimes (`raw.runtimes`, or the default the renderer
   uses when it is unset). `work.agents.models` and `work.agents.effort` count only Claude Code and
   OpenCode, because `projectBundleResources` applies them there and nowhere else.
   `work.agents.runtimes.<rt>.*` counts only `<rt>`. productOwner counts every rendered runtime.
3. **Report.** For each key: `lost` is the commands that reach it at version 1 and not at version 2,
   and `still` is the commands that reach it at version 2. Warn (`agent-key-narrowed`, at the key's
   own path) when `lost` is non-empty or `still` is empty. Skip a key that is not a role agent of the
   version 2 set (the unknown-role error already covers it), a helper or judge key (in use), and,
   under effective solo, every models or effort entry (the existing info notice covers it).
4. **Message.** Name the commands by id, sorted and joined in prose: "At prompt version 2 refine no
   longer reads work.agents.productOwner. It is still read by add-milestone, add-story,
   insert-milestone, insert-story and shatter." When `still` is empty, say it reaches no installed
   command.

Render once per (version, runtime) per validation, and only when version 2 has a key to judge: a
version 1 or key-free config must not pay for a render.

## Verification step

Task 00's `@manual`. On this MacBook, make a scratch folder with `.aof/aof.config.json` holding
`"version": "2"`, `work.agents.productOwner: "agent"` and `work.agents.models: { "aof-architect":
"opus" }`, then run `aof project validate` in it. Expect two warnings naming refine (and continue)
as no longer reached, and shatter and migrate among the commands still reached. Read them as the
operator would.

## Out of scope

- `aof work doctor`, and any change to a command's text, the overlay or `bundle.mjs`.
- Codex's lifecycle text. It is unchanged at version 2, which is why E11 reports nothing.

## Known traps

- Do not hand-list the five commands or the role lists in the code or the tests. E9 compares the
  warnings with an independent scan of the same render.
- `validatedVersion` is reset in a `finally`. Read the version from `raw`, not from that variable,
  if the pass runs outside `validateWork`.
- `aof-designer`, `aof-security` and `aof-compliance` already reach nothing at version 2 on
  Claude Code. That is the inert case, reported as such, not a bug in the derivation.
