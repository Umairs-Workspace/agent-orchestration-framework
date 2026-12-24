// Codex coauthored outputs: compare only recorded fragments, preserve their neighbours.
// Planning is read-only. Every apply door uses the render-plan preflight before writing.
import path from "node:path";
import { lstat, readFile, realpath } from "node:fs/promises";
import { hashContent, matchesGuidanceHash, readLock, writeLock } from "./lock.mjs";
import { runtimeAssetRoot } from "./model.mjs";
import { writeText } from "@aof/foundation/fs";
import { CODEX_PROFILE } from "@aof/agent-gateway/codex-protocol-profile";

const START = "<!-- aof-managed:begin -->";
const END = "<!-- aof-managed:end -->";
const portable = value => String(value).replaceAll("\\", "/");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const protectedKey = keys => {
  const field = keys[0] === "profiles" ? keys[2] : keys[0];
  return /^(?:projects|profile|sandbox|sandbox_mode|sandbox_workspace_write|approval_policy|permissions|trust|auth|auth_file|api_key|credentials|allow_managed_hooks_only)$/u.test(field ?? "");
};

export function codexOwnershipBaseline(lock) {
  return lock ? { ...lock, files: (lock.files ?? []).filter(entry => entry.runtime === "codex") } : null;
}

// 204/ADR-002 §1: a co-authored file is decided by its path alone, whatever runtime renders it.
// The user may write each of these, so aof merges its own entries in and records what it owns.
const CO_AUTHORED_PATHS = new Set(["CLAUDE.md", ".mcp.json", ".codex/config.toml", ".codex/hooks.json"]);

export function coAuthoredOutput(output) {
  const name = portable(output.path);
  return path.posix.basename(name) === "AGENTS.md" || CO_AUTHORED_PATHS.has(name);
}

// A lane inherits only recorded AOF fragments, never the operator's neighbours.
// Read every source and preflight every destination before the first write.
export async function prepareCodexWorktree(projectRoot, worktree) {
  if (path.resolve(projectRoot) === path.resolve(worktree)) return;
  const sourceLock = await readLock(path.join(projectRoot, ".aof/aof.lock.json"));
  const entries = [...(sourceLock?.files ?? []), ...(sourceLock?.work?.files ?? [])].filter(entry => entry.runtime === "codex");
  if (entries.length === 0) throw Object.assign(new Error("No lock-owned Codex assets are available for the worktree"), { code: "runtime-assets-unavailable" });
  const destinationLock = await readLock(path.join(worktree, ".aof/aof.lock.json"));
  const prior = new Map([...(destinationLock?.files ?? []), ...(destinationLock?.work?.files ?? [])].map(entry => [portable(entry.path), entry]));
  const outputs = [];
  await checkCodexTarget({ path: ".aof/aof.lock.json", absolutePath: path.join(worktree, ".aof/aof.lock.json") }, { targetDir: worktree });
  for (const entry of entries) {
    const source = { ...entry, absolutePath: path.resolve(projectRoot, entry.path) };
    await checkCodexTarget(source, { targetDir: projectRoot });
    let current;
    try { current = await readFile(source.absolutePath, "utf8"); }
    catch (error) { if (error.code !== "ENOENT") throw error; throw refusal(source, "recorded source asset is missing", "runtime-asset-missing"); }
    let content = current;
    if (entry.ownership?.kind === "guidance") {
      const start = current.indexOf(START), end = current.indexOf(END);
      const finish = end + END.length + (current[end + END.length] === "\r" ? 2 : current[end + END.length] === "\n" ? 1 : 0);
      if (start < 0 || end < start || current.indexOf(START, start + START.length) >= 0 || current.indexOf(END, end + END.length) >= 0 || !matchesGuidanceHash(current.slice(start, finish), entry.ownership.hash)) throw refusal(source, "source guidance drifted");
      content = current.slice(start + START.length, end).replace(/^\r?\n/u, "");
    } else if (entry.ownership?.kind === "toml") {
      const found = tomlIndex(source, current);
      const sections = new Map();
      for (const [key, hash] of Object.entries(entry.ownership.entries ?? {})) {
        const owned = found.entries.get(key);
        if (!owned || hashContent(owned.raw) !== hash || protectedKey(owned.keys)) throw refusal(source, "source settings drifted or contain protected keys");
        const table = JSON.stringify(owned.keys.slice(0, -1));
        const lines = sections.get(table) ?? [];
        lines.push(owned.raw.trimEnd()); sections.set(table, lines);
      }
      content = [...sections].sort(([a], [b]) => JSON.parse(a).length - JSON.parse(b).length).map(([table, lines]) => {
        const keys = JSON.parse(table);
        return (keys.length ? `[${keys.map(key => JSON.stringify(key)).join(".")}]\n` : "") + lines.join("\n") + "\n";
      }).join("\n");
    } else if (entry.ownership?.kind === "hooks") {
      const found = parseHooks(source, current), hooks = {};
      for (const [event, hashes] of Object.entries(entry.ownership.groups ?? {})) {
        const selected = (found.hooks?.[event] ?? []).filter(group => hashes.includes(hashContent(JSON.stringify(group))));
        if (selected.length !== hashes.length) throw refusal(source, "source hooks drifted");
        hooks[event] = selected;
      }
      content = `${JSON.stringify({ hooks }, null, 2)}\n`;
    } else if (hashContent(current) !== entry.hash) throw refusal(source, "source exclusive output drifted");
    let output = { ...entry, content, absolutePath: path.resolve(worktree, entry.path) };
    await checkCodexTarget(output, { targetDir: worktree });
    let existing;
    try { existing = await readFile(output.absolutePath, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
    const recorded = existing === undefined ? null : prior.get(portable(entry.path));
    if (coAuthoredOutput(output)) output = await mergeCoAuthoredOutput(output, recorded);
    // A clean destination can be an older installed version (for example a lane
    // cut from HEAD after work update in the primary). Its own lock establishes
    // ownership; equality with the newer source is not an ownership condition.
    else if (existing !== undefined && (recorded?.runtime !== "codex" || hashContent(existing) !== recorded.hash)) throw refusal(output, "worktree output is edited or unowned");
    outputs.push({ ...output, hash: hashContent(output.content) });
  }
  for (const output of outputs) await writeText(output.absolutePath, output.content);
  // Persist ownership, not transient render diagnostics (hook activation/profile
  // fields). A checkout whose assets are already current must stay clean.
  const copied = new Map(outputs.map(output => {
    const source = entries.find(entry => portable(entry.path) === portable(output.path));
    return [portable(output.path), { ...source, hash: output.hash, ...(output.ownership === undefined ? {} : { ownership: output.ownership }) }];
  }));
  const inWork = new Set([...(sourceLock.work?.files ?? []), ...(destinationLock?.work?.files ?? [])].map(entry => portable(entry.path)));
  const accounted = new Set();
  const merge = (existing, work) => {
    const entries = existing.map(entry => { const key = portable(entry.path); accounted.add(key); return copied.get(key) ?? entry; });
    for (const [key, entry] of copied) if (!accounted.has(key) && inWork.has(key) === work) { entries.push(entry); accounted.add(key); }
    return entries;
  };
  const files = merge(destinationLock?.files ?? [], false);
  const work = destinationLock?.work == null && !outputs.some(entry => inWork.has(portable(entry.path))) ? undefined : { ...(destinationLock?.work ?? {}), files: merge(destinationLock?.work?.files ?? [], true) };
  await writeLock(path.join(worktree, ".aof/aof.lock.json"), { ...(destinationLock ?? {}), version: sourceLock.version, ...(destinationLock?.files != null || files.length > 0 ? { files } : {}), ...(work === undefined ? {} : { work }) });
}

// 204/ADR-002 §4: Codex's refusals keep their code; every other co-authored file's is its own.
function refusal(output, message, code = output.runtime === undefined || output.runtime === "codex" ? "codex-output-conflict" : "co-authored-output-conflict") {
  const error = new Error(`${code}: ${output.path}: ${message}`);
  error.code = code;
  error.path = output.path;
  error.reason = message; // the bare reason: a conflict action is printed as `code: path: reason`
  return error;
}

// Check both lexical containment and every existing filesystem component. A junction or
// symlink cannot turn a safe-looking relative output into a write outside the chosen root.
export async function checkCodexTarget(output, { targetDir = process.cwd(), global = false } = {}) {
  const root = global ? runtimeAssetRoot("codex", output.resource?.kind, { global }) : path.resolve(targetDir);
  const absolute = path.resolve(output.absolutePath);
  const relative = path.relative(root, absolute);
  if (relative === "" || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw refusal(output, "target escapes the configured root", "codex-target-outside-root");
  }
  if (!global && path.resolve(root, output.path) !== absolute) throw refusal(output, "logical and physical targets disagree", "codex-target-outside-root");
  const reserved = /^(?:auth(?:\.[^/]*)?|credentials(?:\.[^/]*)?|trusted[^/]*|hook[-_]trust[^/]*)$/iu;
  if (portable(relative).split("/").some(component => reserved.test(component))) throw refusal(output, "authentication and trust files are operator-owned");
  let component = root;
  for (const segment of relative.split(path.sep)) {
    component = path.join(component, segment);
    try {
      const stat = await lstat(component);
      if (stat.isSymbolicLink()) throw refusal(output, "target traverses a symlink or junction", "codex-target-outside-root");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  // Resolve the root itself, without inspecting any credential store.
  try { await realpath(root); } catch (error) { if (error.code !== "ENOENT") throw error; }
}

// 204/ADR-002 §2: each co-authored path merges by its kind.
export async function mergeCoAuthoredOutput(output, prior) {
  let current;
  let missing = false;
  try { current = await readFile(output.absolutePath, "utf8"); }
  catch (error) { if (error.code !== "ENOENT") throw error; current = ""; missing = true; }
  let merged;
  const name = portable(output.path);
  if (name.endsWith("/config.toml")) merged = mergeToml(output, current, prior);
  else if (name.endsWith("/hooks.json")) merged = mergeHooks(output, current, prior, { missing });
  else if (name === ".mcp.json") merged = mergeMcpServers(output, current, prior);
  else merged = mergeGuidance(output, current, prior);
  return { ...output, ...merged, hash: hashContent(merged.content) };
}

// Compare just the managed fragment with a fresh render. Reuse the merge's
// marker and ownership checks without relying on a previously recorded hash.
export function guidanceBlockState(output, current) {
  if (!current.includes(START) && !current.includes(END)) return "absent";
  const expected = mergeGuidance(output, "");
  try {
    mergeGuidance(output, current, expected);
    return "current";
  } catch {
    return "stale";
  }
}

function mergeGuidance(output, current, prior) {
  const block = output.content ? `${START}\n${output.content.trimEnd()}\n${END}\n` : "";
  const start = current.indexOf(START);
  const end = current.indexOf(END);
  let prefix = current;
  let suffix = "";
  if (start >= 0 || end >= 0) {
    if (start < 0 || end < start || current.indexOf(START, start + START.length) >= 0 || current.indexOf(END, end + END.length) >= 0) throw refusal(output, "invalid or repeated AOF guidance block");
    const finish = end + END.length + (current[end + END.length] === "\r" ? 2 : current[end + END.length] === "\n" ? 1 : 0);
    const found = current.slice(start, finish);
    if (prior?.ownership?.kind !== "guidance" || !matchesGuidanceHash(found, prior.ownership.hash)) throw refusal(output, "edited or unowned AOF guidance block");
    prefix = current.slice(0, start);
    suffix = current.slice(finish);
  } else if (prior?.ownership?.kind === "guidance") {
    throw refusal(output, "the recorded AOF guidance block was removed");
  } else if (prior) {
    if (!matchesGuidanceHash(current, prior.hash)) throw refusal(output, "legacy AOF guidance was modified");
    prefix = "";
  }
  if (prefix && !prefix.endsWith("\n")) prefix += "\n";
  return { content: prefix + block + suffix, ownership: block ? { kind: "guidance", hash: hashContent(block) } : null };
}

// The empty render of a co-authored path: what retracting every owned entry merges in.
function emptyCoAuthoredContent(filePath) {
  const name = portable(filePath);
  return name.endsWith("/hooks.json") ? '{"hooks":{}}' : name === ".mcp.json" ? '{"mcpServers":{}}' : "";
}

// 204/ADR-004 §1: the one retraction — aof's recorded fragment merged out of a co-authored file,
// the rest kept. Apply calls it when an output leaves the plan; clean calls it for every lock entry
// that carries ownership. An edited fragment refuses, as any merge over it does.
export async function retractCoAuthoredOutput(prior, absolutePath) {
  const empty = { path: prior.path, absolutePath, runtime: prior.runtime, resource: prior.resource ?? null, content: emptyCoAuthoredContent(prior.path) };
  return mergeCoAuthoredOutput(empty, prior);
}

// 204/ADR-004 §2: nothing of the user's is left when, with empty containers dropped, a retracted
// file holds no text (guidance, TOML) or no value (hooks, `.mcp.json`).
export function nothingLeft(filePath, content) {
  const name = portable(filePath);
  if (!name.endsWith("/hooks.json") && name !== ".mcp.json") return content.trim() === "";
  const empty = value => value === null || (typeof value === "object" && Object.values(value).every(empty));
  return empty(JSON.parse(content || "{}"));
}

function parseMcp(output, text) {
  let value;
  try { value = text ? JSON.parse(text) : {}; }
  catch { throw refusal(output, "invalid existing MCP JSON"); }
  const plain = item => Boolean(item) && typeof item === "object" && !Array.isArray(item);
  if (!plain(value) || (value.mcpServers !== undefined && !plain(value.mcpServers))) throw refusal(output, "mcpServers must be a JSON object");
  return value;
}

// 204/ADR-002 §2: aof's servers are entries under `mcpServers`, recorded by id with the hash of
// each entry's JSON. The user's servers and every other key stay where they are, aof's follow
// them, and the file is reserialised only when its value changed. A legacy whole-file entry with
// no ownership is adopted as aof's when the file still matches its hash (§5).
function mergeMcpServers(output, current, prior) {
  const found = parseMcp(output, current);
  const wanted = parseMcp(output, output.content).mcpServers ?? {};
  const entryHash = server => hashContent(JSON.stringify(server));
  let recorded = prior?.ownership?.servers ?? {};
  if (prior && !prior.ownership) {
    if (hashContent(current) !== prior.hash) throw refusal(output, "legacy AOF MCP configuration was modified");
    recorded = Object.fromEntries(Object.entries(found.mcpServers ?? {}).map(([id, server]) => [id, entryHash(server)]));
  }
  const servers = {};
  for (const [id, server] of Object.entries(found.mcpServers ?? {})) {
    if (!Object.hasOwn(recorded, id)) {
      if (Object.hasOwn(wanted, id)) throw refusal(output, `unowned MCP server ${id} collides with the requested target`);
      servers[id] = server;
    } else if (entryHash(server) !== recorded[id]) throw refusal(output, `AOF MCP server ${id} was edited`);
    else if (Object.hasOwn(wanted, id)) servers[id] = wanted[id];
  }
  for (const id of Object.keys(recorded)) if (!Object.hasOwn(found.mcpServers ?? {}, id)) throw refusal(output, `AOF MCP server ${id} was removed`);
  for (const [id, server] of Object.entries(wanted)) servers[id] ??= server;
  const next = found.mcpServers === undefined && Object.keys(servers).length === 0 ? found : { ...found, mcpServers: servers };
  return {
    content: same(found, next) ? current : `${JSON.stringify(next, null, 2)}\n`,
    ownership: { kind: "mcp-servers", servers: Object.fromEntries(Object.entries(wanted).map(([id, server]) => [id, entryHash(server)])) },
  };
}

function parseHooks(output, text) {
  let value;
  try { value = text ? JSON.parse(text) : {}; }
  catch { throw refusal(output, "invalid existing hooks JSON", "codex-hooks-unparseable"); }
  if (!value || typeof value !== "object" || Array.isArray(value) || (value.hooks !== undefined && (!value.hooks || typeof value.hooks !== "object" || Array.isArray(value.hooks)))) throw refusal(output, "hooks must be a JSON object", "codex-hooks-unparseable");
  for (const groups of Object.values(value.hooks ?? {})) if (!Array.isArray(groups) || groups.some(group => !group || !Array.isArray(group.hooks))) throw refusal(output, "invalid hook matcher group", "codex-hooks-unparseable");
  return value;
}

function mergeHooks(output, current, prior, { missing = false } = {}) {
  const found = parseHooks(output, current);
  const wanted = parseHooks(output, output.content);
  const unsupportedEvents = Object.keys(wanted.hooks ?? {}).filter(event => !CODEX_PROFILE.hookEvents.includes(event));
  for (const event of unsupportedEvents) delete wanted.hooks[event];
  const recorded = prior?.ownership?.groups ?? {};
  // A legacy hook file that is gone holds no edit to keep: it is written afresh (198 verify, voice-vox-web).
  if (prior && !prior.ownership && !missing && hashContent(current) !== prior.hash) throw refusal(output, "legacy hook file was modified");
  const next = structuredClone(found);
  next.hooks ??= {};
  const groups = {};
  for (const event of new Set([...Object.keys(recorded), ...Object.keys(wanted.hooks ?? {})])) {
    const existing = [...(next.hooks[event] ?? [])];
    if (prior && !prior.ownership) existing.length = 0;
    for (const hash of recorded[event] ?? []) {
      const index = existing.findIndex(group => hashContent(JSON.stringify(group)) === hash);
      if (index < 0) throw refusal(output, `AOF ${event} hook was edited or removed`);
      existing.splice(index, 1);
    }
    const desired = wanted.hooks?.[event] ?? [];
    if (desired.some(group => existing.some(other => same(group, other)))) throw refusal(output, `unowned ${event} hook collides with a requested hook`);
    next.hooks[event] = [...existing, ...desired];
    if (!next.hooks[event].length) delete next.hooks[event]; // a retraction leaves no empty event behind
    if (desired.length) groups[event] = desired.map(group => hashContent(JSON.stringify(group)));
  }
  return { content: same(found, next) ? current : `${JSON.stringify(next, null, 2)}\n`, ownership: { kind: "hooks", groups },
    // Installation never grants project/hook trust. Supported event names come
    // from the pinned native profile; execution still requires native review.
    activation: Object.keys(groups).length ? "requires-native-hook-review" : "inactive-unsupported-profile",
    profile: CODEX_PROFILE.name, active: false, unsupportedEvents };
}

// A conservative, lossless TOML index. Only the text of owned statements is edited;
// unfamiliar syntax refuses rather than reserializing or guessing at user values.
function tomlIndex(output, text) {
  const statements = [];
  let begin = 0, quote = "", triple = false, escaped = false, comment = false;
  const brackets = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (comment) { if (char !== "\n") continue; comment = false; }
    else if (quote) {
      if (escaped) { escaped = false; continue; }
      if (quote === '"' && char === "\\") { escaped = true; continue; }
      if (!triple && char === "\n") throw refusal(output, "unterminated TOML string", "codex-toml-unparseable");
      if (char === quote && (!triple || text.slice(i, i + 3) === quote.repeat(3))) { if (triple) i += 2; quote = ""; triple = false; }
      continue;
    } else {
      if (char === "#") { comment = true; continue; }
      if (char === '"' || char === "'") { quote = char; triple = text.slice(i, i + 3) === char.repeat(3); if (triple) i += 2; continue; }
      if (char === "[" || char === "{") brackets.push(char);
      if (char === "]" || char === "}") { if (brackets.pop() !== (char === "]" ? "[" : "{")) throw refusal(output, "unbalanced TOML delimiters", "codex-toml-unparseable"); }
    }
    if (char === "\n" && brackets.length === 0) { statements.push({ start: begin, end: i + 1, raw: text.slice(begin, i + 1) }); begin = i + 1; }
  }
  if (quote || brackets.length) throw refusal(output, "unterminated TOML value", "codex-toml-unparseable");
  if (begin < text.length) statements.push({ start: begin, end: text.length, raw: text.slice(begin) });
  const entries = new Map(), tables = new Map();
  let table = [];
  for (const statement of statements) {
    const meaningful = stripTomlComments(statement.raw).trim();
    if (!meaningful) continue;
    if (meaningful.startsWith("[")) {
      const array = meaningful.startsWith("[[");
      if (array) throw refusal(output, "array tables require an explicit native configuration merge", "codex-toml-unparseable");
      const ending = array ? "]]" : "]";
      if (!meaningful.endsWith(ending)) throw refusal(output, "invalid TOML table", "codex-toml-unparseable");
      table = tomlKey(output, meaningful.slice(array ? 2 : 1, -ending.length));
      const key = JSON.stringify(table);
      if ([...entries.values()].some(entry => entry.keys.length <= table.length && entry.keys.every((part, index) => table[index] === part))) throw refusal(output, "TOML table conflicts with a value", "codex-toml-unparseable");
      if (!array && tables.has(key)) throw refusal(output, "duplicate TOML table", "codex-toml-unparseable");
      tables.set(key, statement);
      statement.table = table;
      continue;
    }
    const match = /^((?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+)(?:\s*\.\s*(?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+))*)\s*=\s*([\s\S]+)$/u.exec(meaningful);
    if (!match || !validTomlValue(match[2].trim())) throw refusal(output, "invalid or unsupported TOML statement", "codex-toml-unparseable");
    const keys = [...table, ...tomlKey(output, match[1])];
    const key = JSON.stringify(keys);
    if ([...entries.values()].some(entry => entry.keys.slice(0, Math.min(entry.keys.length, keys.length)).every((part, index) => keys[index] === part))
      || [...tables.keys()].some(other => { const pieces = JSON.parse(other); return keys.length <= pieces.length && keys.every((part, index) => pieces[index] === part); })) throw refusal(output, "duplicate or conflicting TOML key", "codex-toml-unparseable");
    entries.set(key, { ...statement, keys, value: match[2].trim() });
  }
  return { entries, tables, statements };
}

function stripTomlComments(text) {
  let result = "", quote = "", triple = false, escaped = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (!quote && char === "#") { while (i < text.length && text[i] !== "\n") i++; result += "\n"; continue; }
    result += char;
    if (escaped) { escaped = false; continue; }
    if (quote === '"' && char === "\\") { escaped = true; continue; }
    if (quote) { if (char === quote && (!triple || text.slice(i, i + 3) === quote.repeat(3))) { if (triple) { result += char.repeat(2); i += 2; } quote = ""; triple = false; } }
    else if (char === '"' || char === "'") { quote = char; triple = text.slice(i, i + 3) === char.repeat(3); if (triple) { result += char.repeat(2); i += 2; } }
  }
  return result;
}

function tomlKey(output, text) {
  const parts = [], token = /\s*("(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+)\s*/y;
  let offset = 0;
  while (offset < text.length) {
    token.lastIndex = offset;
    const match = token.exec(text);
    if (!match || (/^["']/u.test(match[1]) && !validTomlString(match[1]))) throw refusal(output, "invalid or unsupported TOML key", "codex-toml-unparseable");
    const value = match[1];
    parts.push(value.startsWith('"') ? decodeTomlString(value.slice(1, -1)) : value.startsWith("'") ? value.slice(1, -1) : value);
    offset = token.lastIndex;
    if (offset === text.length) break;
    if (text[offset++] !== "." || offset === text.length) throw refusal(output, "invalid TOML key", "codex-toml-unparseable");
  }
  if (!parts.length) throw refusal(output, "empty TOML key", "codex-toml-unparseable");
  return parts;
}

function decodeTomlString(text) {
  return text.replace(/\\(?:u([0-9A-Fa-f]{4})|U([0-9A-Fa-f]{8})|([btnfr"\\]))/gu, (_, small, large, escape) =>
    small || large ? String.fromCodePoint(parseInt(small ?? large, 16)) : ({ b: "\b", t: "\t", n: "\n", f: "\f", r: "\r", '"': '"', "\\": "\\" })[escape]);
}

function validTomlString(value) {
  const literal = value.startsWith("'");
  const multiline = value.startsWith(literal ? "'''" : '"""');
  const delimiter = (literal ? "'" : '"').repeat(multiline ? 3 : 1);
  if (value.length < delimiter.length * 2 || !value.endsWith(delimiter)) return false;
  const body = value.slice(delimiter.length, -delimiter.length);
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body) || (!multiline && /[\r\n]/u.test(body))) return false;
  if (literal) return !body.includes(delimiter);
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '"') {
      if (!multiline || body.slice(i, i + 3) === '"""') return false;
    }
    if (body[i] !== "\\") continue;
    const match = /^\\(?:[btnfr"\\]|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/u.exec(body.slice(i));
    if (match) {
      if (/^\\[uU]/u.test(match[0])) {
        const code = parseInt(match[0].slice(2), 16);
        if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return false;
      }
      i += match[0].length - 1;
    } else {
      const continuation = multiline && /^\\[ \t]*\r?\n[ \t\r\n]*/u.exec(body.slice(i));
      if (!continuation) return false;
      i += continuation[0].length - 1;
    }
  }
  return true;
}

function validTomlValue(value) {
  if (/^(?:true|false|[+-]?(?:inf|nan)|[+-]?(?:0|[1-9](?:_?\d)*)(?:\.(?:\d(?:_?\d)*))?(?:[eE][+-]?\d(?:_?\d)*)?|0x[0-9A-Fa-f](?:_?[0-9A-Fa-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*)$/u.test(value)) return true;
  // Dates are not emitted by AOF's native config renderer. Refuse unfamiliar
  // temporal syntax rather than accepting a malformed operator value.
  if (value.startsWith('"') || value.startsWith("'")) return validTomlString(value);
  if ((value.startsWith("[") && value.endsWith("]")) || (value.startsWith("{") && value.endsWith("}"))) {
    const items = splitTomlItems(value.slice(1, -1));
    if (value.startsWith("[")) {
      if (items.at(-1) === "") items.pop();
      return items.every(item => item && validTomlValue(item));
    }
    if (items.length === 1 && !items[0]) return true;
    const keys = new Set();
    return items.every(item => {
      const match = /^((?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+)(?:\s*\.\s*(?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+))*)\s*=\s*([\s\S]+)$/u.exec(item);
      if (!match || !validTomlValue(match[2].trim())) return false;
      let parts;
      try { parts = tomlKey({ path: "inline table" }, match[1]); } catch { return false; }
      if ([...keys].some(key => { const prior = JSON.parse(key); return prior.slice(0, Math.min(prior.length, parts.length)).every((part, index) => parts[index] === part); })) return false;
      keys.add(JSON.stringify(parts)); return true;
    });
  }
  return false;
}

function splitTomlItems(value) {
  const items = [];
  let start = 0, depth = 0, quote = "", triple = false, escaped = false;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (escaped) { escaped = false; continue; }
    if (quote === '"' && char === "\\") { escaped = true; continue; }
    if (quote) { if (char === quote && (!triple || value.slice(i, i + 3) === quote.repeat(3))) { if (triple) i += 2; quote = ""; triple = false; } continue; }
    if (char === '"' || char === "'") { quote = char; triple = value.slice(i, i + 3) === char.repeat(3); if (triple) i += 2; continue; }
    if (char === "[" || char === "{") depth++;
    if (char === "]" || char === "}") depth--;
    if (char === "," && depth === 0) { items.push(value.slice(start, i).trim()); start = i + 1; }
  }
  items.push(value.slice(start).trim());
  return items;
}

function mergeToml(output, current, prior) {
  const found = tomlIndex(output, current);
  const wanted = tomlIndex(output, output.content);
  const recorded = { ...(prior?.ownership?.entries ?? {}) };
  const recordedTables = { ...(prior?.ownership?.tables ?? {}) };
  if (prior && !prior.ownership) {
    if (hashContent(current) !== prior.hash) throw refusal(output, "legacy AOF configuration was modified");
    for (const [key, entry] of found.entries) recorded[key] = hashContent(entry.raw);
    for (const [key, header] of found.tables) if (!protectedKey(JSON.parse(key))) recordedTables[key] = hashContent(header.raw);
  }
  const edits = [], owned = {}, additions = new Map();
  const ownedTables = {};
  for (const [key, hash] of Object.entries(recordedTables)) {
    const header = found.tables.get(key);
    if (!header || hashContent(header.raw) !== hash) throw refusal(output, "an AOF-owned TOML table was edited or removed");
    const parts = JSON.parse(key);
    const beneath = entry => parts.every((part, index) => entry.keys[index] === part);
    const stillDesired = [...wanted.entries.values()].some(beneath);
    const operatorValues = [...found.entries].some(([entryKey, entry]) => beneath(entry)
      && (!Object.hasOwn(recorded, entryKey) || protectedKey(entry.keys)));
    if (!stillDesired && !operatorValues) edits.push({ start: header.start, end: header.end, text: "" });
    else if (stillDesired) ownedTables[key] = hash;
  }
  for (const [key, hash] of Object.entries(recorded)) {
    const entry = found.entries.get(key);
    if (!entry || hashContent(entry.raw) !== hash) throw refusal(output, "an AOF-owned TOML setting was edited or removed");
    if (protectedKey(entry.keys)) continue;
    if (!wanted.entries.has(key)) edits.push({ start: entry.start, end: entry.end, text: "" });
  }
  for (const [key, desired] of wanted.entries) {
    if (protectedKey(desired.keys)) throw refusal(output, "authentication, trust and execution access settings cannot be managed");
    if (desired.keys[0] === "mcp_servers") {
      const server = desired.keys.slice(0, 2);
      const belongs = entry => server.every((part, index) => entry.keys[index] === part);
      const userServer = [...found.entries.values()].some(belongs) || found.tables.has(JSON.stringify(server));
      const ownedServer = Object.keys(recorded).some(record => server.every((part, index) => JSON.parse(record)[index] === part));
      if (userServer && !ownedServer) throw refusal(output, `unowned MCP entry ${server.join(".")} collides with the requested target`);
    }
    const existing = found.entries.get(key);
    if (existing && !Object.hasOwn(recorded, key)) throw refusal(output, `unowned TOML entry ${desired.keys.join(".")} collides with the requested target`);
    if (existing) {
      const replacement = same(existing.value, desired.value) ? existing.raw : desired.raw;
      edits.push({ start: existing.start, end: existing.end, text: replacement });
      owned[key] = hashContent(replacement);
    } else {
      const table = desired.keys.slice(0, -1);
      if (table.some(part => part.startsWith("@"))) throw refusal(output, "new array-table settings require an explicit native configuration merge");
      const tableKey = JSON.stringify(table);
      const list = additions.get(tableKey) ?? [];
      list.push(desired.raw.endsWith("\n") ? desired.raw : desired.raw + "\n");
      additions.set(tableKey, list);
      owned[key] = hashContent(list.at(-1));
    }
  }
  for (const [tableKey, lines] of additions) {
    const table = JSON.parse(tableKey);
    const header = found.tables.get(tableKey);
    if (table.length === 0 || header) {
      // 204/ADR-003 §1: a top-level addition goes before the first table header, or at the start
      // of a file that has none, so it can never land inside a table appended at the end.
      const after = header ? header.end : 0;
      const nextTable = found.statements.find(statement => statement.table && statement.start >= after);
      const position = nextTable?.start ?? (header ? current.length : 0);
      edits.push({ start: position, end: position, text: (position > 0 && current[position - 1] !== "\n" ? "\n" : "") + lines.join("") });
    } else {
      edits.push({ start: current.length, end: current.length, text: `${current && !current.endsWith("\n") ? "\n" : ""}\n[${table.map(part => /^[A-Za-z0-9_-]+$/u.test(part) ? part : JSON.stringify(part)).join(".")}]\n${lines.join("")}` });
      ownedTables[tableKey] = null;
    }
  }
  // 204/ADR-003 §2: edits are applied last-offset first; at one offset the later edit is applied
  // first, so the earlier one lands before it and the result keeps the render's order.
  const ordered = edits.map((edit, index) => ({ ...edit, index }));
  let content = current;
  for (const edit of ordered.sort((a, b) => b.start - a.start || b.end - a.end || b.index - a.index)) content = content.slice(0, edit.start) + edit.text + content.slice(edit.end);
  const merged = indexMergedToml(output, content, owned); // refuse a conflicting parent table or a misplaced entry before mutation
  for (const key of Object.keys(ownedTables)) ownedTables[key] = hashContent(merged.tables.get(key).raw);
  return { content, ownership: { kind: "toml", entries: owned, tables: ownedTables } };
}

// 204/ADR-003 §3: the merged text, re-indexed, must hold every owned entry under the table its key
// names, exactly as recorded. An entry that parses under another table is read by Codex as that
// table's field, and the next apply would see aof's own entry as removed. Refuses before any write.
export function indexMergedToml(output, content, owned) {
  const merged = tomlIndex(output, content);
  for (const [key, hash] of Object.entries(owned)) {
    const entry = merged.entries.get(key);
    if (!entry || hashContent(entry.raw) !== hash) throw refusal(output, `the merge would not place ${JSON.parse(key).join(".")} under the table its key names`);
  }
  return merged;
}

export function codexJournalPath(targetDir) {
  return path.join(path.resolve(targetDir), ".aof", "aof.apply-journal.json");
}

export async function readCodexJournal(targetDir) {
  return await readLock(codexJournalPath(targetDir));
}

export async function recordCodexApply(actions) {
  const journals = new Map();
  for (const action of actions) {
    if (!action.journalPath || !["create", "update", "skip"].includes(action.action)) continue;
    const entries = journals.get(action.journalPath) ?? [];
    entries.push({ path: action.path, runtime: action.runtime, resource: action.resource, hash: action.hash, ...(action.ownership ? { ownership: action.ownership } : {}) });
    journals.set(action.journalPath, entries);
  }
  // Intent is durable BEFORE any target write. Recovery only recognizes matching
  // journal hashes; this never turns a coincidental matching unowned file into ours.
  for (const [journalPath, files] of journals) {
    const intent = { version: 1, files };
    if (!same(await readLock(journalPath), intent)) await writeLock(journalPath, intent);
  }
}
