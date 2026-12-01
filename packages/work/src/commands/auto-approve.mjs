import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { AUTO_APPROVE_KEY, autoApproveSettingIn, resolveLoopAutoApprove, withAutoApproveSetting } from "@aof/contracts/loop-bounds";

// work:auto-approve — THE OPT-IN'S ONE WRITER (215, task 03).
//
// `work.loop.autoApprove` lets this machine's loop lanes answer claude's repository prompts: the
// main checkout's folder trust, and the `.mcp.json` servers the operator names. It is one person's
// decision about one machine (215 Q1), so this verb writes `.aof/aof.config.local.json` and nothing
// else: never the project's committed config, and never claude's own config, which the lane path
// writes before a spawn (task 02). From a lane's worktree it writes the MAIN checkout's local file,
// where every lane reads it. Read-merge-write: every other block of the file is kept as it was.
//
// The halt line of a lane stopped on claude's trust or MCP prompt names this verb (task 01), and
// `aof work doctor` names it before a loop is started, so the key is found where it is needed.
//
// EVERY REFUSAL IS CODED AND LANDS BEFORE ANY WRITE.

const USAGE = "aof work auto-approve [--trust] [--enable <server>]... [--decline <server>]... [--off] [--json]";

export const AUTO_APPROVE_FLAGS = Object.freeze({
  trust: Object.freeze({ type: "boolean", description: "let loop lanes on this machine trust this repository's main checkout before they spawn" }),
  enable: Object.freeze({ type: "string", repeatable: true, description: "repeatable: an MCP server of the project's .mcp.json that lanes enable" }),
  decline: Object.freeze({ type: "string", repeatable: true, description: "repeatable: an MCP server of the project's .mcp.json that lanes decline" }),
  off: Object.freeze({ type: "boolean", description: "remove the opt-in; trust claude has already recorded stays recorded" }),
});

const isPlainObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
// A flag's names, blank ones dropped: an empty name would write a value the loop then refuses.
const listOf = (value) => (Array.isArray(value) ? value : [value]).filter((name) => typeof name === "string" && name.trim() !== "");

// Application composition supplies where the local file is, the gitignore keeper and the repository's root.
export function createAutoApproveCommand({ localConfigWritePath, ensureAofGitignore, repositoryRootOf }) {
  async function readLocal(file) {
    try {
      const value = JSON.parse(await readFile(file, "utf8"));
      if (!isPlainObject(value)) throw new Error("it is not a JSON object");
      return { config: value, created: false };
    } catch (error) {
      if (error?.code === "ENOENT") return { config: {}, created: true };
      throw commandError(`${file} cannot be read, so ${AUTO_APPROVE_KEY} was not written: ${error.message}. Fix or remove the file, then run this again.`, "config-local-unreadable", 400);
    }
  }

  // The request checked before anything is read: what it asks, or a coded refusal.
  function decideRequest(input) {
    const enable = [...new Set(listOf(input.enable))];
    const decline = [...new Set(listOf(input.decline))];
    const trust = input.trust === true;
    const off = input.off === true;
    if (!trust && !off && enable.length === 0 && decline.length === 0) {
      throw commandError(`Nothing asked: name --trust, --enable <server>, --decline <server> or --off. Usage: ${USAGE}`, "auto-approve-nothing-asked", 400);
    }
    if (off && (trust || enable.length > 0 || decline.length > 0)) {
      throw commandError("--off removes the opt-in, so it cannot be given with --trust, --enable or --decline.", "auto-approve-contradicts", 400);
    }
    const both = enable.filter((name) => decline.includes(name));
    if (both.length > 0) {
      throw commandError(`${both.join(", ")} cannot be both enabled and declined.`, "auto-approve-contradicts", 400);
    }
    return { trust, off, enable, decline };
  }

  // The opt-in after this request, merged onto what the file holds. A list is written when it was
  // there before or this request touches it, so deciding a server again moves it between the lists.
  function mergeOptIn(current, request) {
    const before = isPlainObject(current) ? current : {};
    const servers = isPlainObject(before.mcpServers) ? before.mcpServers : {};
    const next = { trust: true };
    const lists = {};
    for (const [key, added, removed] of [["enable", request.enable, request.decline], ["decline", request.decline, request.enable]]) {
      const had = Array.isArray(servers[key]);
      if (!had && added.length === 0) continue;
      lists[key] = [...listOf(servers[key]).filter((name) => !removed.includes(name)), ...added.filter((name) => !listOf(servers[key]).includes(name))];
    }
    if (Object.keys(lists).length > 0) next.mcpServers = lists;
    return next;
  }

  async function runAutoApprove(input, ctx) {
    const request = decideRequest(input);
    const workspace = ctx.workspace;
    const file = await localConfigWritePath(workspace.aofDir);
    const root = (await repositoryRootOf(workspace.projectRoot)) ?? workspace.projectRoot;
    const { config, created } = await readLocal(file);
    const current = autoApproveSettingIn(config);

    if (request.off) {
      if (current === undefined) return { configPath: file, root, off: true, changed: false, autoApprove: null };
      await writeFile(file, `${JSON.stringify(withAutoApproveSetting(config, undefined), null, 2)}\n`);
      return { configPath: file, root, off: true, changed: true, autoApprove: null };
    }

    if (!request.trust && resolveLoopAutoApprove(current)?.trust !== true) {
      throw commandError(`Deciding an MCP server lets lanes start in a repository they must first trust: add --trust (aof work auto-approve --trust ${[...request.enable.map((name) => `--enable ${name}`), ...request.decline.map((name) => `--decline ${name}`)].join(" ")}).`, "auto-approve-needs-trust", 400);
    }
    const autoApprove = mergeOptIn(current, request);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify(withAutoApproveSetting(config, autoApprove), null, 2)}\n`);
    // The file is one person's: kept out of git, as `aof work init` keeps it.
    await ensureAofGitignore(path.dirname(path.dirname(file)));
    return { configPath: file, created, root, off: false, changed: true, autoApprove };
  }

  function renderAutoApprove(result) {
    if (result.off) {
      if (!result.changed) return `${result.configPath} sets no ${AUTO_APPROVE_KEY}; nothing was written.`;
      return `Removed ${AUTO_APPROVE_KEY} from ${result.configPath}. Loop lanes on this machine will no longer trust ${result.root} for you. Trust claude has already recorded stays recorded in claude's own config; change it there if you want it gone.`;
    }
    const servers = result.autoApprove.mcpServers ?? {};
    const decided = [
      listOf(servers.enable).length > 0 ? `enable ${servers.enable.join(", ")}` : null,
      listOf(servers.decline).length > 0 ? `decline ${servers.decline.join(", ")}` : null,
    ].filter(Boolean);
    return `Wrote ${AUTO_APPROVE_KEY} to ${result.configPath}: loop lanes on this machine will trust ${result.root} before they spawn${decided.length > 0 ? `, and ${decided.join(" and ")} for it` : ""}. This also trusts ${result.root} for your own claude sessions there.`;
  }

  const autoApproveCommand = {
    id: "work:auto-approve",
    input: {
      type: "object",
      properties: {
        trust: { type: "boolean" },
        enable: { type: ["array", "string"] },
        decline: { type: ["array", "string"] },
        off: { type: "boolean" },
      },
      additionalProperties: false,
    },
    async run(input, ctx) {
      return await runAutoApprove(input, ctx);
    },
    cli: {
      route: ["work", "auto-approve"],
      spec: { usage: USAGE, flags: AUTO_APPROVE_FLAGS },
      argv: (_positionals, options) => ({
        trust: options.trust === true,
        enable: listOf(options.enable),
        decline: listOf(options.decline),
        off: options.off === true,
      }),
      json: (result) => result,
      render: renderAutoApprove,
    },
  };

  return { AUTO_APPROVE_FLAGS, autoApproveCommand, renderAutoApprove, runAutoApprove };
}
