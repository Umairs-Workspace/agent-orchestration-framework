// THE STORY OWNER'S APPROVAL — the one door for an act that changes what a started build is measured against:
// `aof work rescope`, and `aof work status --base` over a pinned contract (228/ADR-001, amended 2026-12-31).
//
// The approval is the story's ref typed at a terminal. No flag stands in for it, and a session an agent or a loop
// runs is refused before the question. This stops an agent that follows its tools, not one that sets out to forge:
// that one runs as the same user, and could fake a terminal or move the git ref itself.
import { commandError } from "@aof/contracts/error";

// What an agent's shell carries and a person's does not. Exact names: an editor puts `CLAUDE_CODE_*` keys of
// its own into the terminals a person opens in it.
const AGENT_KEYS = ["CLAUDECODE", "AI_AGENT", "CODEX_THREAD_ID", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "OPENCODE"];
const LOOP_KEYS = ["AOF_RUN_ID", "AOF_LOOP_RUN_ID", "AOF_LOOP_RESULT_FILE"];
export const SESSION_KEYS = Object.freeze([...AGENT_KEYS, ...LOOP_KEYS]);

// One printable line: file names and reasons reach a terminal the owner decides from.
export const line = (value) => String(value ?? "").replace(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim();

// The terminal the owner answers at, or the refusal `code`. `act` completes "Only the story's owner can …" and
// `instead` is what an agent does next. `ctx.ownerTerminal` is the seam a test types through; the real terminal's
// module brings the board adapters with it, so it loads here and not with every command.
export async function ownerTerminal(ctx, env, { act, instead, code }) {
  if (ctx.loopDrive || SESSION_KEYS.some((key) => env[key])) {
    throw commandError(`Only the story's owner can ${act}, and this is an agent's session. ${instead}`, code, 409);
  }
  const terminal = ctx.ownerTerminal ?? (await import("./commands/board-init.mjs")).createTerminalIo();
  if (!terminal.interactive) {
    throw commandError(`Only the story's owner can ${act}, by typing its number at a terminal, and there is no terminal here.`, code, 409);
  }
  return terminal;
}

// Show the owner what they are approving, then take their answer. Anything but the ref cancels.
export async function typedApproval(terminal, ref, shown, { code, cancelled }) {
  terminal.say([...shown, ""].join("\n"));
  const typed = (await terminal.ask(`Type ${ref} to approve, or anything else to cancel`)).trim();
  if (typed !== ref) throw commandError(cancelled, code, 409);
}
