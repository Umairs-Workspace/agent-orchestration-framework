# 04 · The prompt audit catches a helper told to run what it cannot — build plan

## Mechanism

Three small changes, all inside rule one of the prompt layer and the face's routing resolver.

1. **The map.** Add three rows to `ROLE_WORDS` in `prompt-layer.mjs`: `aof-judge` with "judge",
   `aof-helper-light` with "light helper", `aof-helper-standard` with "standard helper". Nothing else
   in `capabilityFindings` changes: attribution, the "no installed document, no finding" rule and
   the self-attribution of an agent's own document already work for any key in the map.
2. **The OpenCode grant.** `readInstalledPromptLayer` sets `tools` from the `tools:` key. For an
   OpenCode document with no `tools:` key, read the indented `permission:` block instead and turn
   it into the same tool list the rest of the rule compares against. Bash is the only capability
   the program map has, so the one mapping that matters is `bash` to `Bash`: its own entry decides,
   else `"*"`, else not granted. The reverse of `OPENCODE_TOOL_PERMISSION` in `adapters.mjs` is the
   reference for the other names, but keep the reader in this module. `@aof/work` does not import
   core. The current `frontmatter()` skips indented lines, so the block needs its own small reader.
   Keep it a line reader, not a YAML parser, as the module's comment asks.
3. **The routing.** `resolveRoleRouting` in `commands/audit.mjs` keeps its body for the roles. Then,
   when `promptVersionFromConfig(config) === 2` and `agentModeFromConfig({ config })` is
   `"orchestrated"`, it adds the three helpers as `"agent"`. Note the order: today the function
   returns early on `mode === "solo"`, and an unset mode at version 2 must still route the helpers.

**Where the helper ids come from in step 3.** The routing has to tell a helper from a role.
`acd-capability-gap-cites-a-code-span` asserts that every `ROLE_WORDS` token is spelled nowhere
else in `prompt-layer.mjs`. So a second literal list of the three ids in that module fails the
control. Either export a frozen helper list derived from `ROLE_WORDS` inside its own declaration,
or amend the control to admit exactly one declared helper list, saying why in its header. That
control is in `files:` for this reason.

## Verification step

The probe that found task 01 lives at
`/private/tmp/claude-501/-Users-umairbutt-Source-umair-agent-orchestration-framework/5ff03d1e-da82-4ee0-9ae8-d04b110b5e2a/scratchpad/audit-probe/probe.mjs`
(scratch, may be gone). Its shape: render the bundle at `{}` and at `{ version: "2" }` for all
three runtimes into temporary directories, then call `runPromptLayer`. Before the build, the
version 1 render gives 8 capability findings (6 OpenCode architect, 2 product owner) and version 2
gives 9 (6 architect, 3 helper). After the build, expect 2 and 0. Record both counts in
`VERIFICATION.md`.

## Out of scope

- Negated clauses ("never run …"). Recorded in Notes as a blind spot, not changed.
- A document with no declared grant. 77 pinned "grants nothing", and it stays.
- Codex agent documents. They are `.toml`, which the corpus does not read.
- Any edit to version 2 text. The probe found no live instance.

## Known traps

- The prompt-layer gate suite (in `files:`) asserts the map holds eight rows, in its
  attribution case. Update that assertion to eleven. Do not delete it.
- The audit command suite (in `files:`) reads this repository's own config and expects empty routing.
  This repository is version 1, so that stays true. Do not set `version` in its config.
- The case named "the grant is the agent document's own tools: frontmatter and nothing else" stays
  true for Claude Code documents. Add the OpenCode rows beside it rather than renaming it to
  something weaker.
