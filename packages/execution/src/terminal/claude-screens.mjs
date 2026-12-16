// src/terminal/claude-screens.mjs — THE SCREENS CLAUDE DRAWS, recorded (138/ADR-003 §1-§2). An
// ordered, frozen registry of `{ id, recognise(snapshot), action, option? }`, pure over a snapshot of
// the screen model (`screen.mjs`). The door (`session-screen.mjs`) runs it over every settled frame;
// the driver acts on what the door says and never reads a screen itself (FF-13801).
//
// `action` is one of four:
//   type     the frame is claude's input box: the directive is typed on it (ADR-002);
//   consent  a dialog whose answer the operator has already given: the door walks the menu to the
//            entry's `option` by the screen, one confirmed arrow at a time, then one Enter, and
//            only while the directive is untyped (§4, amended 2026-09-27);
//   fail     a screen no retry can get past: the session stops `failed / blocked_screen` by name (§5);
//   wait     the provider's own wait, which suspends the heartbeat deadline (§6).
// `recognise` answers a truthy value when the frame is this screen: a `wait` entry answers the text
// of the row it matched, which the driver's `provider-wait` breadcrumb carries.
//
// NO ENTRY WITHOUT A RECORDING (§2). Every entry is proved against a committed fixture,
// `test/fixtures/claude-screens/<id>.json`, recorded from a real claude (the version in the file); a
// screen nobody has observed is not guessed at. Registering a screen is a fixture plus an entry here,
// never a driver change (ADR-006). This module's one import is `loop-bounds.mjs`, where the provider
// wait's pattern keeps its home.
import { PROVIDER_WAIT_RE } from "@aof/contracts/loop-bounds";

// The glyph claude's prompt starts with, and the rule its input box sits between (RESEARCH Q2). Its
// select menus use the SAME `❯`, indented by one column, between DASHED rules on the normal buffer,
// so the glyph alone would call a dialog ready and type the directive into it.
const PROMPT = "❯";
const RULE = "─";

// ready (ADR-002 §1, amended at 138's verify) — all three hold, on EITHER buffer: the cursor's row R
// begins with `❯` at column 0; rows R−1 and R+1 are each `─` across all cols; and both are inside
// the viewport. The fullscreen renderer draws the box on the alternate buffer and the classic one
// on the normal buffer (`ready.classic.json`), so the buffer is not part of the test; a menu still
// fails it twice, by its indented `❯` and its dashed rules. Structural, never textual: the
// placeholder after the glyph changes with every release and is never read. A resumed session's
// earlier turns begin with `❯` too, but the cursor is not on them and no rules hold them, so the
// live box is the only one that passes.
function isInputBox(snapshot) {
  if (snapshot == null) return false;
  const row = snapshot.cursor?.row;
  const rows = snapshot.rows ?? [];
  if (!Number.isInteger(row) || row - 1 < 0 || row + 1 > rows.length - 1) return false;
  if (!Number.isInteger(snapshot.cols) || snapshot.cols < 1) return false;
  if (!String(rows[row]).startsWith(PROMPT)) return false;
  const rule = RULE.repeat(snapshot.cols);
  return rows[row - 1] === rule && rows[row + 1] === rule;
}

// A DIALOG (§3), recorded from claude 2.1.283 (RESEARCH Q2, Q5): drawn on the NORMAL buffer, with a
// select menu whose `❯` is indented, and one line of the dialog's own words. Each is keyed on all
// three, and none holds where the input box does, so a working session that quotes a dialog's words
// above a live box is never that dialog (01/01, ruling 4). A dialog claude words more than one way
// takes every recorded wording, and any one of them is its line.
const INDENTED_MENU_CURSOR = /^\s+❯\s/u;
function dialog(...wordings) {
  return (snapshot) => snapshot?.buffer === "normal"
    && !isInputBox(snapshot)
    && (snapshot.rows ?? []).some((row) => INDENTED_MENU_CURSOR.test(row))
    && (snapshot.rows ?? []).some((row) => wordings.some((words) => row.includes(words)));
}

// resume-picker (claude 2.1.348, 406/01 2026-12-16) — `--resume` of an old, long session asks first
// whether to resume from a summary. The fullscreen renderer draws it on the ALTERNATE buffer, so it
// is keyed like a dialog on either buffer. Unanswered it sat to the 60-second ready cap on every
// retry of the same session, which exhausted the story's attempts. aof asked to resume the session,
// so the answer is the session as it is.
const RESUME_FULL = "Resume full session as-is";
function resumePicker(snapshot) {
  const rows = snapshot?.rows ?? [];
  return !isInputBox(snapshot)
    && rows.some((row) => INDENTED_MENU_CURSOR.test(row))
    && rows.some((row) => row.includes("Resuming the full session uses"))
    && rows.some((row) => row.includes(RESUME_FULL));
}

// usage-limit (§6, 129/06 F-58) — the provider's own wait, anywhere on screen. Answers the row.
function providerWaitRow(snapshot) {
  for (const row of snapshot?.rows ?? []) {
    if (PROVIDER_WAIT_RE.test(row)) return row.trim();
  }
  return false;
}

// The v1 registry, in ADR-003's order. `trust` was the one consent until 215: the door walked its menu
// to "Yes, I trust this folder". On current claude that answer trusts the whole REPOSITORY (trust is
// keyed by the main checkout, 215), the operator's own sessions and the project's pre-approved
// permissions included, which nobody agreed to (215 Q2); and on 2026-11-10 the walk entered the
// dialog and then sat to the 60-second cap, three times per lane. So it is a `fail` like the rest
// (215 Q5): the only answer aof gives is the pre-write under `work.loop.autoApprove`, and a dialog that
// appears anyway stops the lane by name. Its newer wording, which lists the permissions the project's
// `.claude/settings.json` pre-approves, is `trust.permissions.json` (claude 2.1.332); the dialog's line
// is the same in both. The consent path in `session-screen.mjs` stays for the injected registries
// that prove it, and answers `resume-picker` (406/01), the one shipped consent. The fails are
// screens no retry can get past.
// `mcp-approval` has two wordings: one server is a three-option menu (`mcp-approval.json`); two or
// more are a checklist headed `N new MCP servers found in this project` (`mcp-approval.multi.json`,
// claude 2.1.292, 2026-10-06), which the singular words missed, so a downstream lane timed out on it
// three times instead of stopping by name.
export const CLAUDE_SCREENS = Object.freeze([
  Object.freeze({ id: "ready", action: "type", recognise: isInputBox }),
  Object.freeze({ id: "trust", action: "fail", recognise: dialog("Quick safety check") }),
  Object.freeze({ id: "mcp-approval", action: "fail", recognise: dialog("New MCP server found in this project", "new MCP servers found in this project") }),
  Object.freeze({ id: "first-run", action: "fail", recognise: dialog("Choose the text style that looks best with your terminal") }),
  Object.freeze({ id: "login", action: "fail", recognise: dialog("Select login method") }),
  Object.freeze({ id: "resume-picker", action: "consent", option: RESUME_FULL, recognise: resumePicker }),
  Object.freeze({ id: "usage-limit", action: "wait", recognise: providerWaitRow }),
]);
