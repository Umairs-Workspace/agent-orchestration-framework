// ── THE SESSION-ATTACHMENT VECTOR (63/02; hoisted at 172/00, ADR-001 §3) — its one home ──
//
// The env keys a spawned `claude` must never inherit from the process that spawns it: an IDE's
// attachment (`VSCODE_*`, `TERM_PROGRAM*`, `CLAUDE_CODE_SSE_PORT`) and a parent Claude Code session's
// identity (`CLAUDECODE`, `CLAUDE_CODE_*`, `CLAUDE_PID`), plus `CLAUDE_EFFORT`, which would override
// the resolved `--effort`. The loop's driver (`session-driver.mjs`), the board's headless
// conversation (`conversation-session.mjs`) and the one-shot ask (`model-ask.mjs`) all scrub with
// this one predicate; the measurements behind each key are recorded at the driver's scrub loop.
//
// It lived in `@aof/execution/session-model` until the agent gateway was split out. It is launch
// mechanics, not configuration, so it moved with the three modules that use it.
//
// THE SIGN-IN IS NOT AN ATTACHMENT (247). These share the `CLAUDE_CODE_` prefix and name who pays, not
// which session is the parent: the token `claude setup-token` prints for machines with no browser
// sign-in, and the switches that pick a cloud provider. Scrubbing them left such a machine signed out.
// Exact names, never a pattern: an unknown `CLAUDE_CODE_*` key is still removed.
const SIGN_IN_KEYS = new Set([
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_FOUNDRY",
]);
export const isSessionAttachmentKey = (key) => key.startsWith("VSCODE_")
  || key === "TERM_PROGRAM"
  || key === "TERM_PROGRAM_VERSION"
  || (key.startsWith("CLAUDE_CODE_") && !SIGN_IN_KEYS.has(key))   // includes CLAUDE_CODE_SSE_PORT, the original IDE vector
  || key === "CLAUDECODE"
  || key === "CLAUDE_PID"
  || key === "CLAUDE_EFFORT"
  || key === "CLAUDE_AGENT_SDK_VERSION";
