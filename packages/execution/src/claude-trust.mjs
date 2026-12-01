import os from "node:os";
import path from "node:path";
import { access, readFile, writeFile, rename, realpath } from "node:fs/promises";
import { randomUUID } from "node:crypto";

// Composition is inert; application diagnostics remain supplied policy.
export function createClaudeTrust({ reportDegrade }) {
  if (typeof reportDegrade !== "function") throw new TypeError("createClaudeTrust: reportDegrade is required");

// src/claude-trust.mjs — the ONE writer of claude's folder-TRUST fact.
//
// Extracted from mesh-worker-execution.mjs (2026-07-26) so BOTH spawn paths can share
// it: the mesh worker's per-assignment worktree AND the board's own local terminal.
// mesh-worker-execution.mjs already imports terminal-ws.mjs (for the node-pty spawn
// factory), so terminal-ws.mjs importing it back would be a cycle — this leaf module
// is the seam neither side has to reach through the other for. mesh-worker-execution
// re-exports it, so every existing importer is unchanged.
// m42 item 3 — every former silent catch reports a coded degrade event.

// ensureWorktreeTrusted(cwd, options) — milestone 38 / story 05 fix (live two-machine
// soak 2026-07-25, VERIFICATION F24). claude shows a one-time "Do you trust the files
// in this folder?" dialog the FIRST time it runs in a directory, and that dialog fires
// BEFORE it reads the system prompt — so a fresh per-assignment worktree HANGS the
// autonomous run forever with no human at the worker to accept it (measured: the run
// sat in `running`, no session, no transcript, nothing for the story-06 terminal view
// to bind to). Pre-write the SAME fact the dialog would set —
// projects[<absolute path>].hasTrustDialogAccepted — into the user's ~/.claude.json
// BEFORE the spawn, so the dialog never appears. This is the TRUST gate only; the
// session still runs in `--permission-mode auto`, so a genuine tool pause still
// surfaces as NEEDS_INPUT for a human. Trust is a per-machine, per-ABSOLUTE-PATH LOCAL
// fact (never repo-committable — a repo cannot declare itself trusted), keyed by the
// exact cwd, so EACH distinct cwd must be trusted individually. BEST-EFFORT: a missing
// / locked / malformed ~/.claude.json is swallowed and claude falls back to its own
// (blocking) dialog exactly as before — this never throws.
//
// milestone 70 / story 06 — the key must be spelled the way CLAUDE spells it, and on
// Windows it was not. See `claudeProjectKey` below. Measured on the operator's own
// ~/.claude.json at the time of the fix: 662 backslash-spelled keys, 661 of them
// carrying exactly ONE field (`hasTrustDialogAccepted` — this writer's, never read by
// claude) against 62 forward-slash keys each carrying 10-31 fields (claude's own). The
// pair was visible in the same file: the backslash spelling of this repo's test-bed
// (1 field) beside `C:/Source/umami/aof-test-repo` (29). So the pre-write missed on
// EVERY Windows run since milestone 38, the trust dialog fired anyway, and — because a
// modal dialog consumes keystrokes and repaints nothing for the ones it does not
// handle — it ate the directive AND its Enter. That is the mechanism behind
// `42_structural-overhaul/STATE.md` OPEN FINDING ("bytes reach the pty, claude does
// not react"): they reach it, and a dialog nobody could see is what reacts. POSIX is
// unaffected — a path with no backslash normalises to itself, byte-identically.
function claudeProjectKey(cwd) {
  // The spelling claude uses for a `projects[]` key: the absolute cwd with path
  // separators normalised to "/". Measured against claude 2.1.241 (2026-08-24): a
  // session spawned with a BACKSLASH cwd wrote its own entry under the forward-slash
  // spelling. Drive-letter CASE is preserved exactly as given, never upper-cased — the
  // same config holds `c:/Source/umami/aof` and `C:/Source/umami/aof` as SEPARATE
  // entries — so this derives the key from the very string the spawn receives as its
  // cwd and re-cases nothing. Exported so a test can assert the spelling with no
  // real config.
  return String(cwd).split(String.fromCharCode(92)).join("/");
}

async function ensureWorktreeTrusted(worktreeCwd, options = {}) {
  if (typeof worktreeCwd !== "string" || worktreeCwd.length === 0) return;
  // A test process names its own claude home (160/ADR-013 §1), as the other AOF_TEST_* hooks do; production
  // never sets it. Without it, every lane a test drove wrote its temp folder into the operator's real
  // ~/.claude.json — 106,899 such entries by 2026-10-17.
  const home = options.homedir ?? process.env.AOF_TEST_CLAUDE_HOME ?? os.homedir();
  const cfgPath = path.join(home, ".claude.json");
  // The ONE key both this writer and claude's reader agree on.
  const key = claudeProjectKey(worktreeCwd);
  try {
    const cfg = JSON.parse(await readFile(cfgPath, "utf8"));
    cfg.projects = cfg.projects ?? {};
    if (cfg.projects[key]?.hasTrustDialogAccepted === true) return; // already trusted — no rewrite
    cfg.projects[key] = { ...(cfg.projects[key] ?? {}), hasTrustDialogAccepted: true };
    // temp-then-rename so a crash mid-write can never truncate the user's real config.
    const tmp = `${cfgPath}.aof-trust-${randomUUID()}`;
    await writeFile(tmp, JSON.stringify(cfg, null, 2));
    await rename(tmp, cfgPath);
  } catch (error) {
    // best-effort — leave claude's own dialog in place (the pre-fix behavior). The event names the
    // file (215 E6): a parse error alone does not say which config could not be read.
      reportDegrade("claude-trust", new Error(`${cfgPath}: ${error?.message ?? error}`)); }
}

// 215 — THE REPOSITORY'S OWN ANSWER. Claude Code 2.1.312 keys folder trust, and the decisions on the
// project's `.mcp.json` servers, by the repository's CANONICAL root: a worktree's `.git` file is followed
// through `commondir` to the main checkout (measured 2026-11-10, again on 2.1.332 on 2026-11-30). So
// the per-worktree write above no longer stops the dialog, and the fact that would has to be written
// under the main checkout — which trusts the whole repository, the operator's own sessions in it
// included. That is why it is behind `work.loop.autoApprove` (215 Q1) and the write above is not (Q4).
//
// 2.1.332 MOVES the MCP decisions it finds in `projects[<root>]` into `<root>/.claude/settings.local.json`
// on its next start, so a decision already made is read from both places, and the settings file wins
// nothing over the config: either one recording a server is a decision.

// The main checkout's root for `cwd` (215 Q7): the parent of git's common directory, read through the
// `.git` file and its `commondir` the way `workspace.mjs` finds the main checkout, so nothing is spawned.
// A plain checkout answers its own top level; a submodule (no `commondir`) answers its own. Spelled
// through the real path, which is the cwd claude reads. Null outside a repository.
async function repositoryRootOf(cwd) {
  for (let at = path.resolve(cwd); ; at = path.dirname(at)) {
    let text = null;
    try {
      text = await readFile(path.join(at, ".git"), "utf8");
    } catch (error) {
      if (error?.code === "EISDIR") return await realpath(at).catch(() => at);
      if (path.dirname(at) === at) return null;
      continue;
    }
    const gitdir = /^gitdir:\s*(.+?)\s*$/mu.exec(text)?.[1];
    if (gitdir == null) return null;
    let root = at;
    try {
      const commonDir = path.resolve(path.resolve(at, gitdir), (await readFile(path.join(path.resolve(at, gitdir), "commondir"), "utf8")).trim());
      root = path.dirname(commonDir);
    } catch (error) {
      // no commondir: a submodule's own checkout is its root. Any other failure answers the same
      // root, and says so: the trust it keys may then be written under the wrong folder.
      if (error?.code !== "ENOENT") reportDegrade("claude-trust", new Error(`${path.join(path.resolve(at, gitdir), "commondir")}: ${error?.message ?? error}`));
    }
    return await realpath(root).catch(() => root);
  }
}

const names = (value) => (Array.isArray(value) ? value.filter((name) => typeof name === "string") : []);
const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

async function readJsonObject(file) {
  try {
    const value = JSON.parse(await readFile(file, "utf8"));
    return isObject(value) ? value : {};
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") return {};
    throw new Error(`${file}: ${error.message}`);
  }
}

// The server names a project's `.mcp.json` declares, in the file's order; none when it has no file.
async function mcpServerNames(dir) {
  const servers = (await readJsonObject(path.join(dir, ".mcp.json"))).mcpServers;
  return isObject(servers) ? Object.keys(servers) : [];
}

// What claude has recorded for the repository at `root`: its trust and every MCP decision, from claude's
// config and from the project's own settings, where 2.1.332 moves them.
async function recordedDecisions(root, cfgEntry) {
  const settings = [await readJsonObject(path.join(root, ".claude", "settings.local.json")), await readJsonObject(path.join(root, ".claude", "settings.json"))];
  const sources = [cfgEntry ?? {}, ...settings];
  return {
    trusted: cfgEntry?.hasTrustDialogAccepted === true,
    enabled: [...new Set(sources.flatMap((source) => names(source.enabledMcpjsonServers)))],
    disabled: [...new Set(sources.flatMap((source) => names(source.disabledMcpjsonServers)))],
    enableAll: sources.some((source) => source.enableAllProjectMcpServers === true),
  };
}

const configPathFor = (options) => path.join(options.homedir ?? process.env.AOF_TEST_CLAUDE_HOME ?? os.homedir(), ".claude.json");

/**
 * readRepositoryApprovals(cwd, { homedir, autoApprove }) — what a lane started under `cwd` would be
 * asked: `{ root, configPath, configPresent, trusted, servers, enabled, disabled, undecided, fault }`.
 * `undecided` is the root's `.mcp.json` servers that neither claude nor the opt-in's lists decide. No
 * config at all (`configPresent: false`) is a machine where claude has never run. A config that cannot
 * be read is a `fault` naming it, and answers nothing as recorded. Never throws.
 */
async function readRepositoryApprovals(cwd, options = {}) {
  const root = (await repositoryRootOf(cwd)) ?? path.resolve(cwd);
  const configPath = configPathFor(options);
  let fault = null;
  let entry = null;
  let configPresent = true;
  try {
    await access(configPath);
  } catch {
    configPresent = false;
  }
  try {
    entry = (await readJsonObject(configPath)).projects?.[claudeProjectKey(root)] ?? null;
  } catch (error) {
    fault = error.message;
  }
  let recorded = { trusted: false, enabled: [], disabled: [], enableAll: false };
  let servers = [];
  try {
    recorded = await recordedDecisions(root, entry);
    servers = await mcpServerNames(root);
  } catch (error) {
    fault ??= error.message;
  }
  const optIn = options.autoApprove ?? { enable: [], decline: [] };
  const decided = new Set([...recorded.enabled, ...recorded.disabled, ...names(optIn.enable), ...names(optIn.decline)]);
  const undecided = recorded.enableAll ? [] : servers.filter((name) => !decided.has(name));
  return { root, configPath, configPresent, trusted: recorded.trusted, servers, enabled: recorded.enabled, disabled: recorded.disabled, undecided, fault };
}

/**
 * ensureRepositoryApproved(worktreeCwd, autoApprove, { homedir }) — under the opt-in, the trust and the
 * named MCP decisions, written under the main checkout's key in ONE read-modify-rename of claude's
 * config. Only a server the lane's `.mcp.json` declares is written, and a decision claude already holds
 * is never removed or moved: where the opt-in disagrees with it, the recorded one stands and a
 * `claude-trust` degrade names the server. An entry that already holds everything is not rewritten.
 * Best-effort, like the worktree write: a config it cannot read is a degrade naming the file, and the
 * file is left as it was. Never throws.
 */
async function ensureRepositoryApproved(worktreeCwd, autoApprove, options = {}) {
  if (typeof worktreeCwd !== "string" || worktreeCwd.length === 0 || autoApprove?.trust !== true) return;
  const cfgPath = configPathFor(options);
  try {
    const root = (await repositoryRootOf(worktreeCwd)) ?? path.resolve(worktreeCwd);
    const key = claudeProjectKey(root);
    const servers = new Set(await mcpServerNames(worktreeCwd));
    // Read as the worktree write reads it: a missing or unparseable config is a degrade, never a new file.
    const cfg = JSON.parse(await readFile(cfgPath, "utf8"));
    if (!isObject(cfg)) throw new Error("not a JSON object");
    const entry = isObject(cfg.projects?.[key]) ? cfg.projects[key] : {};
    const recorded = await recordedDecisions(root, entry);
    const next = { ...entry };
    let changed = false;
    if (next.hasTrustDialogAccepted !== true) {
      next.hasTrustDialogAccepted = true;
      changed = true;
    }
    for (const [list, field, opposite] of [[autoApprove.enable, "enabledMcpjsonServers", recorded.disabled], [autoApprove.decline, "disabledMcpjsonServers", recorded.enabled]]) {
      for (const name of names(list)) {
        if (!servers.has(name)) continue;
        if (opposite.includes(name)) {
          reportDegrade("claude-trust", new Error(`${cfgPath}: ${name} is already ${field === "enabledMcpjsonServers" ? "declined" : "enabled"} for ${root}; that decision stands over work.loop.autoApprove`));
          continue;
        }
        if (recorded.enabled.includes(name) || recorded.disabled.includes(name)) continue;
        next[field] = [...names(next[field]), name];
        changed = true;
      }
    }
    if (!changed) return;
    cfg.projects = { ...(isObject(cfg.projects) ? cfg.projects : {}), [key]: next };
    const tmp = `${cfgPath}.aof-trust-${randomUUID()}`;
    await writeFile(tmp, JSON.stringify(cfg, null, 2));
    await rename(tmp, cfgPath);
  } catch (error) {
    reportDegrade("claude-trust", String(error?.message).startsWith(cfgPath) ? error : new Error(`${cfgPath}: ${error?.message ?? error}`));
  }
}

  return { claudeProjectKey, ensureWorktreeTrusted, ensureRepositoryApproved, readRepositoryApprovals, repositoryRootOf };
}
