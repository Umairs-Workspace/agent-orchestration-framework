// packages/contracts/src/agent-mode.mjs — the ONE home of the agent-mode chain and its default (155).
//
// Every session resolves which roles it plays inline and which it spawns through one chain:
//   1. `work.loop.agents.<phase>.mode` — loop-driven sessions only, as an override;
//   2. `work.agents.mode`;
//   3. `AGENT_MODE_DEFAULT`, `solo`, for every role-spawning command except verify (155 Q1).
// `loop-bounds.mjs` declares `work.loop.*` keys and nothing else (69/ADR-001; FF-6901), so the
// fallback to the workspace key lives here, beside it, and never there. The vocabulary and the
// per-phase loop resolvers are imported from the bounds home, never re-spelled. This supersedes
// 140's "the loop never inherits `work.agents.mode`" and widens 129/ADR-001 §5's fallback.

import { LOOP_AGENT_MODES, loopAgentModeFromConfig, LOOP_AGENT_MODE_RESOLVERS } from "./loop-bounds.mjs";

// ── THE PROMPT VERSION ───────────────────────────────────────────────────────
//
// A project's top-level `"version"` in `.aof/aof.config.json` selects which generation of the
// bundle's prompts it is rendered: version 1 is the set every project had before the key existed,
// and version 2 is the set whose sessions decide their own delegation (lens guides and tier
// helpers in place of role-driven prose). It lives here, beside the mode chain, because the mode's
// default is the one thing outside the bundle that the version changes — and because a second
// module for three small resolvers would be a new sibling in a layer that is at its ceiling.
//
//   - an unset key, and every value this module does not know, resolves to version 1, so a project
//     that never wrote the key is rendered byte-for-byte what it was rendered before;
//   - `2` and `"2"` resolve to version 2. Both spellings are admitted because a hand-written config
//     reaches for either; nothing else is coerced (no trim, no `"v2"`, no float).
//
// The bundle loader (`packages/core/src/work/bundle.mjs`) is the other reader.

export const PROMPT_VERSIONS = Object.freeze([1, 2]);
export const PROMPT_VERSION_DEFAULT = PROMPT_VERSIONS[0];
export const PROMPT_VERSION_PATH = "version";

// The version a raw config value names, or the default for anything else.
export function resolvePromptVersion(value) {
  if (value === 2 || value === "2") return 2;
  return PROMPT_VERSION_DEFAULT;
}

// The version a project config selects. Tolerant of a missing or non-object config.
export function promptVersionFromConfig(config) {
  if (config === null || typeof config !== "object" || Array.isArray(config)) return PROMPT_VERSION_DEFAULT;
  return resolvePromptVersion(config[PROMPT_VERSION_PATH]);
}

// True when the value is one this module resolves on purpose: absent, or a spelling of a known
// version. `aof project validate` and the doctor report anything else instead of guessing at it.
export function isKnownPromptVersion(value) {
  return value === undefined || value === 1 || value === "1" || value === 2 || value === "2";
}

// Solo: a session holds the whole contract in one context, and a cold-start agent per role
// re-reads it at a cost the operator measured. `--orchestrated` is the per-run way out.
export const AGENT_MODE_DEFAULT = "solo";

// Prompt version 2 turns the default over. Its `orchestrated` means "the
// session decides how to split the work, and may decide to do all of it inline", so it contains
// solo's answer and is the safe default there; `solo` stays the strict "start no helper" setting.
// Version 1 keeps `AGENT_MODE_DEFAULT` untouched, which is what keeps an unversioned project's
// driven sessions composing the flag they always composed.
export const AGENT_MODE_DEFAULT_V2 = "orchestrated";

export function agentModeDefault(workspace) {
  return promptVersionFromConfig(workspace?.config) === 2 ? AGENT_MODE_DEFAULT_V2 : AGENT_MODE_DEFAULT;
}

// The hand-run answer: `work.agents.mode` when it is a member of `LOOP_AGENT_MODES` — verbatim,
// no trim, no case-fold — and the default for anything else, unset included.
export function agentModeFromConfig(workspace) {
  const mode = workspace?.config?.work?.agents?.mode;
  return LOOP_AGENT_MODES.includes(mode) ? mode : agentModeDefault(workspace);
}

// The driven answer: the phase's loop key when it is set, else the hand-run answer. `null` for a
// phase that resolves no mode (`verify`), so the drive composes no flag for it.
export function sessionAgentMode(workspace, phase) {
  if (!Object.prototype.hasOwnProperty.call(LOOP_AGENT_MODE_RESOLVERS, phase)) return null;
  return loopAgentModeFromConfig(workspace, phase) ?? agentModeFromConfig(workspace);
}
