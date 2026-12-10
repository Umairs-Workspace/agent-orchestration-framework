// 228/ADR-002 §1 — THE ONE HOME OF THE `@uat` SIGN-OFF GRAMMAR (FF-22802).
//
// A human signs a story's `@uat` task in the `## User sign-off` block of a VERIFICATION.md: the milestone's for
// a story under a milestone, the story's own for a standalone one. One bullet per task, in the form the
// VERIFICATION template pins and the form already in use (228 RESEARCH R5):
//
//   - **<story ref> task <NN> — <title>: PASS** (<who>, <date>)
//
// The bold head is the whole claim. It starts with the story ref and a two-digit task number, and its verdict is
// the word after the head's last `: `, inside the bold. Only `PASS` signs. Any other verdict (`FAIL`, or older
// wordings such as `APPROVED`) is an entry that does not sign, and because the latest entry in document order wins
// (228/01 Q2), a later non-PASS entry withdraws an earlier PASS.
//
// Pure: the reader takes text and answers. The status verb finds the file and the `@uat` tasks.

export const SIGN_OFF_HEADING_TEXT = "## User sign-off";
const SIGN_OFF_HEADING = /^##\s+User sign-off\s*$/u;
const NEXT_SECTION = /^##\s/u;
const BULLET_HEAD = /^\s*[-*]\s+\*\*(.+?)\*\*/u;
const HEAD = /^(\S+)\s+task\s+(\d{2})\b.*:\s*([A-Za-z-]+)$/u;

export const SIGN_OFF_VERDICT = "PASS";

// The bullet a human writes to sign one task, as a refusal and the VERIFICATION template spell it.
export const SIGN_OFF_FORM = "- **<story ref> task <NN> — <title>: PASS** (<who>, <date>)";

// The lines of every `## User sign-off` block of a VERIFICATION.md, in document order. A document may hold more
// than one (a verify session per story adds its own), and all of them are read. Empty when it has none.
export function signOffBlock(text) {
  const block = [];
  let inside = false;
  for (const line of String(text ?? "").split(/\r?\n/u)) {
    if (SIGN_OFF_HEADING.test(line)) inside = true;
    else if (NEXT_SECTION.test(line)) inside = false;
    else if (inside) block.push(line);
  }
  return block;
}

// Every entry the block holds, in document order: `{ ref, task, verdict }`. A line that is not a bullet with a bold
// head in the pinned form is not an entry.
export function signOffEntries(text) {
  const entries = [];
  for (const line of signOffBlock(text)) {
    const bullet = BULLET_HEAD.exec(line);
    if (!bullet) continue;
    const head = HEAD.exec(bullet[1].trim());
    if (!head) continue;
    entries.push({ ref: head[1], task: head[2], verdict: head[3] });
  }
  return entries;
}

// The tasks of `storyRef` that are NOT signed, of the `tasks` asked about (two-digit task numbers). A task is
// signed when the LAST entry naming it reads PASS.
export function unsignedTasks(text, storyRef, tasks) {
  const latest = new Map();
  for (const entry of signOffEntries(text)) {
    if (entry.ref === storyRef) latest.set(entry.task, entry.verdict);
  }
  return tasks.filter((task) => latest.get(task) !== SIGN_OFF_VERDICT);
}

// How a task is named in a refusal: `<story ref> task <NN>`, the head the sign-off bullet starts with.
export const taskLabel = (storyRef, task) => `${storyRef} task ${task}`;
