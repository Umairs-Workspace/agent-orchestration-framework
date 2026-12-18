import { createHash } from "node:crypto";
import { lstat, open, opendir, realpath } from "node:fs/promises";
import path from "node:path";

// Topic labels are hypotheses. Neither a repeated keyword nor an assistant's
// explanation is a new lesson. Only the operator can supply that judgement.
const themes = [
  ["package-manager", /\b(yarn|npm|pnpm|bun|lockfile)\b/i,
    "Check whether the requested package manager agrees with the committed lockfile and CI.",
    "Compare an install with the pinned tool against one that would introduce a second lockfile."],
  ["test-double", /(?:\bmock\w*\b|test double).*(?:contract|api|provider|real|interface)|(?:contract|api|provider|real|interface).*(?:\bmock\w*\b|test double)/i,
    "Verify the test double against an independent example from the actual provider.",
    "Reject a method invented by the mock and accept a documented method."],
  ["verification", /\b(tests?|tested|testing|coverage|regression|assertions?)\b/i,
    "Check whether the reported regression has a test in the normal run.",
    "Replay the failure and a legitimate variation through the same test entry point."],
  ["ownership", /\b(hard.?cod\w*|shared|generic|project.specific|client.specific|boundary|belongs? in)\b/i,
    "Check whether a project-specific choice leaked into shared behaviour.",
    "Compare two consumers and preserve a valid local override."],
  ["assumption", /\b(assum\w*|contract|api|interface|mock\w*|specification|decision|adr)\b/i,
    "Recheck the disputed assumption against independent evidence before reopening the decision.",
    "Verify the actual counterpart and an unaffected caller."],
  ["scope", /\b(scope|unrelated|revert\w*|overwr\w+|permission|without asking|touch\w*)\b/i,
    "Review instructions governing what an agent can change without asking.",
    "Contrast the unwanted change with an explicitly requested edit."],
  ["workflow", /\b(workflow|procedure|process|command|build|deploy\w*|install\w*|dependenc\w*)\b/i,
    "Check the project workflow for a missing prerequisite or stale command.",
    "Compare a fresh run with an already configured project."],
  ["correction", /./, "Review the correction before deciding whether it generalizes.",
    "Ask for a counterexample and try both cases in a fresh session."],
];
const correction = /\b(you (?:missed|forgot|broke|ignored|assumed|should have|didn['’]t)|wrong|incorrect|again|regress\w*|still (?:broken|fails?|failing)|instead of|stop|never|don['’]t|do not|shouldn['’]t|mustn['’]t|not what|i (?:already |explicitly )?(?:said|asked|told)|why did you|please undo|that's not|that’s not|how many times|we agreed|you changed|please use|use .{1,32} instead|rather than)\b/i;
const sensitive = /(?:password|secret|credential|authorization|api[ _-]?key|\btoken\b|bearer\s|private key|https?:\/\/\S+@|\b(?:sk-|gh[pousr]_|xox[baprs]-)\S+|\b[\w-]{32,}\b)/i;

// Claude Code can record c:\... and name the store c--... for a C:\... target.
// Only the ASCII drive letter may differ. Lowercasing an entire path can merge
// distinct checkouts (for example, K and the Kelvin sign) in Codex's shared store.
function sameDrive(a, b) {
  return /^[A-Za-z]/.test(a) && /^[A-Za-z]/.test(b)
    && a[0].toUpperCase() === b[0].toUpperCase() && a.slice(1) === b.slice(1);
}

export function samePath(a, b, platform = process.platform) {
  return a === b || (platform === "win32" && a.startsWith(":\\", 1) && sameDrive(a, b));
}

function sameLogDirectory(actual, expected, runtime) {
  if (samePath(actual, expected)) return true;
  if (process.platform !== "win32" || runtime !== "claude") return false;
  const slug = path.basename(expected);
  return slug.startsWith("--", 1) && sameDrive(path.basename(actual), slug)
    && samePath(path.dirname(actual), path.dirname(expected));
}

function excerpt(value) {
  if (!value || value.length > 4000 || sensitive.test(value)) return undefined;
  return value.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 320);
}

function messageText(content, type) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.filter(part => part?.type === type && typeof part.text === "string").map(part => part.text).join("\n");
}

function humanText(text) {
  if (typeof text !== "string") return "";
  const trimmed = text.trim();
  // Runtime envelopes and slash-command expansions can contain many imperative
  // statements unrelated to what the operator typed.
  return /^(?:<|# AGENTS\.md instructions|\/aof:build-harness|\$aof-build-harness|\/init-harness|\$init-harness)/i.test(trimmed) ? "" : trimmed;
}

function turnsOf(lines, runtime, matches, stats) {
  let scoped = false, assistant, hasEvents = false;
  const events = [], turns = [];
  let sessionId;
  for (const [index, line] of lines.entries()) {
    if (!line) continue;
    let row;
    try { row = JSON.parse(line); } catch {
      stats.malformed++;
      if (runtime === "codex") scoped = false;
      assistant = undefined;
      continue;
    }
    if (row?.cwd != null && !matches(row.cwd)) {
      assistant = undefined;
      if (runtime === "codex") scoped = false;
      continue;
    }
    let role, text;
    if (runtime === "codex") {
      const data = row?.payload;
      if (row?.type === "session_meta") {
        if (index !== 0 || !matches(data?.cwd) || data.source?.subagent) return { turns: [] };
        scoped = true;
        sessionId = data.id;
        continue;
      }
      if (row?.type === "turn_context") {
        if (typeof data?.cwd !== "string" || !path.isAbsolute(data.cwd)) stats.malformed++;
        scoped = matches(data?.cwd);
        if (!scoped) assistant = undefined;
      }
      if (data?.cwd != null && !matches(data.cwd)) {
        scoped = false;
        assistant = undefined;
      }
      if (!scoped) continue;
      if (row?.type === "event_msg" && data?.type === "user_message") {
        hasEvents = true;
        const message = humanText(data.message);
        if (message) events.push({ line: index + 1, text: message, assistant });
        assistant = undefined;
        continue;
      }
      if (row?.type !== "response_item" || data?.type !== "message") continue;
      role = data.role;
      if (role !== "user" && role !== "assistant") continue;
      text = messageText(data.content, role === "user" ? "input_text" : "output_text");
    } else {
      if (!["user", "assistant"].includes(row?.type)) continue;
      if (!matches(row.cwd) || row.isMeta || row.isSidechain || row.isCompactSummary) {
        assistant = undefined;
        continue;
      }
      if (row.sessionId && sessionId && sessionId !== row.sessionId) return { turns: [] };
      sessionId ??= row.sessionId;
      role = row.type;
      if (row.message?.role !== role || row.toolUseResult != null) continue;
      text = messageText(row.message.content, "text");
    }
    if (role === "user") text = humanText(text);
    if (!text) {
      assistant = undefined;
      continue;
    }
    if (role === "assistant") assistant = excerpt(text);
    if (role === "user") {
      turns.push({ line: index + 1, text, assistant });
      assistant = undefined;
    }
  }
  // Codex records the same human turn both as an event and as model input.
  return { sessionId, turns: hasEvents ? events : turns };
}

// Only descend through the native date layout. Never follow a directory link.
async function* logs(dir, depth, stats) {
  const entries = [];
  try {
    if (!(await lstat(dir)).isDirectory()) { stats.skipped++; return; }
    const resolved = await realpath(dir);
    if (!sameLogDirectory(resolved, dir, stats.runtime)) { stats.skipped++; return; }
    // Build file paths from the verified on-disk spelling so the slug exception
    // is confined to the store directory and never applies to file names.
    dir = resolved;
    // Bound discovery across the entire date tree, including directories
    // containing only irrelevant entries. Breaking closes the directory.
    for await (const entry of await opendir(dir)) {
      if (stats.discovered >= 2048) { stats.limited = true; break; }
      stats.discovered++;
      if (entry.isSymbolicLink()) { stats.skipped++; continue; }
      if (depth ? !entry.isDirectory() || !/^\d{2,4}$/.test(entry.name)
                : !entry.isFile() || !entry.name.endsWith(".jsonl")) continue;
      if (stats.runtime === "claude" && entries.length === 500) { stats.limited = true; break; }
      entries.push(entry);
    }
  } catch (error) {
    if (error.code === "ENOENT") stats.missing = true;
    else stats.skipped++;
    return;
  }
  // Claude filenames are UUIDs. Prefer recently modified conversations there.
  if (stats.runtime === "claude") {
    const modified = new Map();
    for (const entry of entries) {
      try { modified.set(entry, (await lstat(path.join(dir, entry.name))).mtimeMs); }
      catch { /* The file check below reports unreadable entries. */ }
    }
    entries.sort((a, b) => (modified.get(b) ?? 0) - (modified.get(a) ?? 0));
  } else entries.sort((a, b) => b.name.localeCompare(a.name));
  for (const entry of entries) {
    const file = path.join(dir, entry.name);
    if (!depth) yield file;
    else if (stats.discovered < 2048) yield* logs(file, depth - 1, stats);
    else { stats.limited = true; break; }
  }
}

// Only infer a tool preference from a complete, unconditional request.
// Other corrections must match in substance before counting as a repeat.
function requestOf(text) {
  return /^(?:please\s+)?use\s+(yarn|npm|pnpm|bun)(?:\s+(?:instead of|rather than|not)\s+(?:yarn|npm|pnpm|bun))?[.!]?$/i.exec(text)?.[1].toLowerCase();
}

function record(groups, seen, turn, reference) {
  const [topic, , suggestion, test] = themes.find(([, pattern]) => pattern.test(turn));
  const manager = requestOf(turn);
  const normalized = turn.toLowerCase().replace(/\s+/g, " ").replace(/[.!]$/, "").replace(/\bregression tests?\b/g, "test");
  const key = manager ? "manager" : createHash("sha256").update(normalized).digest("hex");
  const group = groups.get(key) ?? { topic, suggestion, test, sessions: 0, occurrences: 0, evidence: [], requested: [] };
  groups.set(key, group);
  group.occurrences++;
  const first = !seen.has(key);
  if (first) group.sessions++;
  seen.add(key);
  // Keep evidence for every side of a conflict, even within one session.
  if (manager && !group.requested.includes(manager)) {
    group.evidence.splice(group.requested.length, 0, reference);
    group.requested.push(manager);
    group.evidence.length = Math.min(group.evidence.length, Math.max(3, group.requested.length));
  } else if (first && group.evidence.length < 3) group.evidence.push(reference);
  return topic;
}

const lockfiles = {
  "yarn.lock": "yarn", "pnpm-lock.yaml": "pnpm", "package-lock.json": "npm",
  "npm-shrinkwrap.json": "npm", "bun.lock": "bun", "bun.lockb": "bun",
};

async function projectManagers(targetDir) {
  const signals = [];
  for (const name of ["package.json", ...Object.keys(lockfiles)]) {
    const file = path.join(targetDir, name);
    let handle;
    try {
      const stat = await lstat(file);
      if (!stat.isFile() || stat.nlink !== 1) throw new Error("Unsafe project signal");
      if (name !== "package.json") {
        signals.push({ name, manager: lockfiles[name] });
        continue;
      }
      if (stat.size > 256 * 1024) throw new Error("Large manifest");
      handle = await open(file, "r");
      const bytes = Buffer.alloc(stat.size);
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      const pin = JSON.parse(bytes.toString("utf8", 0, bytesRead)).packageManager;
      if (pin == null) continue;
      const manager = typeof pin === "string" && /^(yarn|pnpm|npm|bun)@\d/.exec(pin)?.[1];
      if (!manager) throw new Error("Unknown manager");
      signals.push({ name, manager });
    } catch (error) {
      if (error.code !== "ENOENT") signals.push({ name, manager: "unknown" });
    } finally { await handle?.close(); }
  }
  return signals;
}

async function assess(group, targetDir) {
  group.status = group.sessions > 1 ? "recurring" : "lead";
  group.protection = "Check current tests, project instructions and decisions with the operator.";
  const [manager] = group.requested;
  if (!manager) return;
  const signals = await projectManagers(targetDir);
  group.protection = signals.length
    ? signals.map(signal => signal.name + " (" + signal.manager + ")").join(", ")
    : "No package manager pin or lockfile found at the project root.";
  if (group.requested.length > 1 || signals.some(signal => signal.manager !== manager)) {
    group.status = "conflict";
    group.suggestion = "Hold this change. Resolve the conflicting or uncertain package manager evidence with the operator.";
  } else if (signals.length) {
    group.status = "existing";
    group.suggestion = "Check whether CI already enforces " + manager + " before adding another rule.";
  } else if (group.sessions > 1) {
    group.status = "proposal";
    group.suggestion = "Confirm " + manager + " with the maintainer, then document it for root installs and check for a competing lockfile in CI.";
    group.test = "Reject an unexpected second root lockfile. Allow a " + manager + " install and a separately managed example project.";
  }
}

// The agent reviews chronological excerpts, including turns without correction
// keywords. The index reveals counts and content-bound references only.
function sessionWindow(turns, targetDir, runtime, file) {
  const sample = [];
  for (let i = turns.length - 1; i >= 0 && sample.length < 12; i--) {
    const { line, text, assistant } = turns[i];
    const user = excerpt(text);
    if (user) sample.push({ line, user, precedingAssistant: assistant });
  }
  if (!sample.length) return null;
  sample.reverse();
  const digest = createHash("sha256").update(JSON.stringify([targetDir, runtime, file, sample])).digest("hex");
  return { id: "s-" + digest.slice(0, 16), runtime, turns: sample };
}

const MiB = 1024 * 1024;
async function scan(runtime, dir, targetDir, requested, groups, windows, active) {
  const stats = { runtime, discovered: 0, inspected: 0, sessions: 0, turns: 0, skipped: 0, malformed: 0, truncated: 0, limited: false };
  const matches = cwd => typeof cwd === "string" && path.isAbsolute(cwd) && samePath(path.resolve(cwd), targetDir);
  const sessionIds = new Set();
  let remaining = 64 * MiB;
  for await (const file of logs(dir, runtime === "codex" ? 3 : 0, stats)) {
    if (remaining <= 0 || stats.inspected >= 500 || stats.sessions >= 50) { stats.limited = true; break; }
    stats.inspected++;
    let handle;
    try {
      const stat = await lstat(file);
      if (!stat.isFile() || stat.nlink !== 1 || await realpath(file) !== file) { stats.skipped++; continue; }
      handle = await open(file, "r");
      const opened = await handle.stat();
      if (opened.ino !== stat.ino || opened.dev !== stat.dev || opened.nlink !== 1) { stats.skipped++; continue; }
      // Codex has one machine-wide store. Check only its header before reading turns.
      if (runtime === "codex") {
        const header = Buffer.alloc(Math.min(stat.size, 128 * 1024, remaining));
        const { bytesRead } = await handle.read(header, 0, header.length, 0);
        remaining -= bytesRead;
        const end = header.indexOf(10);
        if (end < 0 && stat.size > bytesRead) { stats.skipped++; continue; }
        const meta = JSON.parse(header.toString("utf8", 0, end < 0 ? bytesRead : end));
        if (meta?.type !== "session_meta" || !matches(meta.payload?.cwd) || meta.payload.source?.subagent) {
          stats.skipped++;
          continue;
        }
      }
      const bytes = Buffer.alloc(Math.min(stat.size, 12 * MiB, remaining));
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      remaining -= bytesRead;
      const lines = bytes.toString("utf8", 0, bytesRead).split("\n", 50001);
      if (lines.length > 50000 || bytesRead < stat.size) { stats.truncated++; lines.pop(); }
      const { sessionId, turns } = turnsOf(lines, runtime, matches, stats);
      if (!turns.length) { stats.skipped++; continue; }
      if (typeof sessionId === "string" && sessionId) {
        if (sessionIds.has(sessionId)) { stats.skipped++; continue; }
        sessionIds.add(sessionId);
      }
      if (sessionId && sessionId === active) { stats.skipped++; continue; }
      stats.sessions++;
      stats.turns += turns.length;
      if (windows || requested?.startsWith("s-")) {
        const window = sessionWindow(turns, targetDir, runtime, file);
        if (!window) { stats.skipped++; continue; }
        if (window.id === requested) return window;
        windows?.push({ id: window.id, runtime, available: window.turns.length,
          omitted: turns.length - window.turns.length, modified: new Date(stat.mtimeMs).toISOString() });
        continue;
      }
      const seen = new Set();
      for (const { line, text, assistant } of turns.reverse()) {
        if (text.length > 4000 || (!correction.test(text) && !requestOf(text)) || !excerpt(text)) continue;
        const id = createHash("sha256").update(JSON.stringify([targetDir, runtime, file, line, text, assistant])).digest("hex").slice(0, 16);
        const topic = record(groups, seen, text, { id, runtime, line });
        if (id === requested) return { id, runtime, line, file, topic, user: excerpt(text), precedingAssistant: assistant };
      }
    } catch (error) {
      if (error instanceof SyntaxError) stats.malformed++;
      else if (error.code) stats.skipped++;
      else throw error;
    } finally { await handle?.close(); }
  }
  return stats;
}

export async function reviewHistory({ targetDir, runtimes, evidence, sessions, active }, directories) {
  const coverage = [], groups = new Map();
  const windows = sessions ? [] : null;
  for (const runtime of new Set(runtimes)) {
    const result = await scan(runtime, directories[runtime], targetDir, evidence, groups, windows, active?.[runtime]);
    if (result.id) return { mode: "evidence", targetDir, excerpt: result };
    coverage.push(result);
  }
  if (evidence) throw new Error("Evidence unavailable. Rerun aof harness review with the original project and runtime selection.");
  if (windows) return { mode: "sessions", targetDir, coverage, sessions: windows };
  const candidates = [...groups.values()].sort((a, b) => b.sessions - a.sessions || b.occurrences - a.occurrences);
  for (const group of candidates) await assess(group, targetDir);
  candidates.sort((a, b) => Number(b.status === "conflict") - Number(a.status === "conflict"));
  return { mode: "history", targetDir, coverage, candidates: candidates.slice(0, 3), omitted: Math.max(0, candidates.length - 3) };
}
