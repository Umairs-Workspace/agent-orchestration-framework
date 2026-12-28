// The private repository that holds cloud work, and the write key each run gets for it (ADR-004).
// "owner/name" is a GitHub repository, reached with the operator's own `gh` sign-in. Any other host
// declares its address and its key commands.
import { commandError } from "@aof/contracts/error";
import { exec as defaultExec, said } from "./exec.mjs";
import { fill } from "./pool.mjs";

// Git with the operator's own GitHub sign-in, whatever helper their git is set to use.
export const GITHUB_GIT = Object.freeze(["git", "-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"]);

const KEY_TITLE = "aof-cloud:";
export const keyTitle = (run) => `${KEY_TITLE}${run}`;
export const runOfKey = (title) => (title.startsWith(KEY_TITLE) ? title.slice(KEY_TITLE.length) : null);

export function createWorkRepository(setting, { exec = defaultExec } = {}) {
  const github = typeof setting === "string" ? setting : null;
  const url = github ? `https://github.com/${github}.git` : setting.url;

  async function run(argv, what, options) {
    const result = await exec(argv, options);
    if (result.code !== 0) throw commandError(`Could not ${what}: ${said(result)}`, "cloud-work-repository", 409);
    return result.stdout;
  }
  const gh = async (args, what) => run(["gh", "api", ...args], what);
  const json = (text) => { try { return JSON.parse(text.trim() || "[]"); } catch { return []; } };

  // GitHub's come one to a line, page after page. A declared command prints one list, and prints it when it is empty too.
  function keysIn(text) {
    try { return github ? text.split("\n").filter(Boolean).map((line) => JSON.parse(line)) : JSON.parse(text); } catch { throw commandError("The list of push keys could not be read.", "cloud-work-repository", 409); }
  }

  // Reads and writes from this machine use the operator's sign-in, and never ask for one.
  const gitWords = github ? GITHUB_GIT : ["git"];

  return Object.freeze({
    label: github ?? url,
    url,
    vmUrl: github ? `git@github.com:${github}.git` : url,
    git: (args, options = {}) => exec([...gitWords, ...args], { ...options, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...options.env } }),
    // The host's own SSH keys, so the VM does not have to trust the first answer it gets.
    hostKeys: async () => (github ? json(await gh(["meta", "--jq", ".ssh_keys"], "read GitHub's host keys")).map((key) => `github.com ${key}`) : []),
    async addKey(runId, publicKey) {
      if (github) await gh([`repos/${github}/keys`, "-f", `title=${keyTitle(runId)}`, "-f", `key=${publicKey}`, "-F", "read_only=false"], `add a deploy key to ${github}`);
      else await run(fill(setting.addKey, { title: keyTitle(runId), key: publicKey }), "add a push key");
    },
    // An answer that cannot be read is an error: "no keys" would leave one behind that still works.
    listKeys: async () => keysIn(github
      ? await gh([`repos/${github}/keys?per_page=100`, "--paginate", "--jq", ".[] | {id, title} | tojson"], `list the deploy keys of ${github}`)
      : await run(setting.listKeys, "list the push keys")).map(({ id, title }) => ({ id: String(id), run: runOfKey(title) })).filter((key) => key.run != null),
    // By its title, not by an id somebody remembered: an answer that was lost must not leave a key behind.
    async removeKeysOf(runId) {
      for (const key of await this.listKeys()) if (key.run === runId) await this.removeKey(key.id);
    },
    async removeKey(id) {
      if (!github) { await run(fill(setting.removeKey, { id }), "remove the push key"); return; }
      const result = await exec(["gh", "api", "-X", "DELETE", `repos/${github}/keys/${id}`]);
      if (result.code !== 0 && !/HTTP 404/u.test(result.stderr)) throw commandError(`Could not remove deploy key ${id} from ${github}: ${said(result)}`, "cloud-work-repository", 409);
    },
    // What is wrong with it as a place for unreviewed work, or an empty list.
    async problems() {
      const reached = await this.git(["ls-remote", "--heads", url]);
      if (reached.code !== 0) return [`git cannot read it: ${said(reached)}`];
      if (!github) return [];
      const about = json(await gh([`repos/${github}`], `read ${github}`));
      const found = [];
      if (about.private !== true) found.push("it is public, so half-finished work would be too");
      if (about.permissions?.admin !== true) found.push("your GitHub sign-in cannot add deploy keys to it");
      const actions = json(await gh([`repos/${github}/actions/permissions`], `read the Actions setting of ${github}`));
      if (actions.enabled !== false) found.push("GitHub Actions is on, so a pushed workflow would run");
      return found;
    },
  });
}
