// The project and the item, as any cloud run sends them: the last commit. Both places read and refuse with these words.
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { readWorkItemView } from "@aof/work/store/work-item-store";
import { said } from "./exec.mjs";
import { githubSlug } from "./github.mjs";

const refuse = (message, code) => { throw commandError(message, code, 409); };

// A ref as part of a branch's name.
export const refSlug = (ref) => String(ref).replace(/[^A-Za-z0-9]+/gu, "-");

export const gitIn = ({ dir, exec }) => (...args) => exec(["git", "-C", dir, ...args]);

export async function readRepository({ dir, exec }) {
  const git = gitIn({ dir, exec });
  const top = await git("rev-parse", "--show-prefix", "--verify", "HEAD^{commit}");
  if (top.code !== 0) refuse(`${dir} has no commit to send: ${said(top)}`, "cloud-project-not-committed");
  const [prefix, commit] = top.stdout.split("\n");
  if (prefix !== "") refuse("A cloud run sends a whole repository, so the project must be at its root.", "cloud-project-not-at-root");
  // The address itself is never shown: it can hold a password.
  return { commit, repo: githubSlug((await git("remote", "get-url", "origin")).stdout.trim()) };
}

// What is not committed stays behind, and is named.
export async function readProject({ workspace, ref, exec }) {
  const dir = workspace.projectRoot;
  const git = gitIn({ dir, exec });
  const { commit, repo } = await readRepository({ dir, exec });

  const view = await readWorkItemView(workspace);
  const item = view.items.find((row) => row.ref === ref);
  // An item in the backlog is found by its name, and has no number yet.
  if (item == null || item.number == null) refuse(`There is no work item ${ref} here. A backlog item needs a number first: aof work promote.`, "ref-not-found");
  const { status, title } = await view.frontmatter(item);
  if (status === "done") refuse(`${ref} is already done.`, "cloud-item-done");
  // Without rename detection a moved file is a removed one and a new one, so both of its folders count.
  const changed = (await git("status", "--porcelain", "-z", "--no-renames", "--untracked-files=all")).stdout.split("\0").filter(Boolean).map((line) => line.slice(3));
  const folder = `${path.relative(dir, item.dir).split(path.sep).join("/")}/`;
  if (changed.some((file) => file.startsWith(folder))) refuse(`${ref} has changes that are not committed. Commit ${folder} first: a cloud run gets only what is committed.`, "cloud-item-not-committed");
  return {
    name: path.basename(dir).replace(/[^A-Za-z0-9._-]+/gu, "-"), dir, commit, repo, title: title ?? ref,
    branch: (await git("symbolic-ref", "--quiet", "--short", "HEAD")).stdout.trim() || "aof-cloud", leftBehind: changed,
  };
}
