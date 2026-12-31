// Bringing work home, from either place: what in it is risky, the branch the operator gets, and the draft pull request.
// It knows no VM and no session. What it handles is a stranger's code, which it names and never runs.
import { commandError } from "@aof/contracts/error";
import { said } from "./exec.mjs";
import { githubUrl } from "./github.mjs";

// Files that run by themselves, or decide what may.
const RISKY = Object.freeze([
  ["CI", /^(\.github\/(workflows|actions)\/|\.gitlab-ci\.yml$|\.circleci\/|azure-pipelines|Jenkinsfile$)/u],
  ["hooks", /^(\.githooks\/|\.husky\/|\.pre-commit-config|\.(claude|codex|opencode)\/(hooks|plugins?)\/|\.claude\/settings)/u],
  ["controls", /^\.aof\//u],
  ["install scripts", /(^|\/)(package\.json|\.npmrc|\.yarnrc\.yml|\.mcp\.json|install\.(sh|ps1)|Makefile|setup\.py|build\.rs)$|^\.yarn\//u],
]);
// A name can hold a line break, and would then say things of its own wherever it is shown.
const onOneLine = (name) => name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, (character) => `\\u{${character.codePointAt(0).toString(16)}}`);
export const riskyChanges = (files) => RISKY.map(([kind, pattern]) => ({ kind, files: files.filter((file) => pattern.test(file)).map(onOneLine) })).filter((row) => row.files.length);

// The branch the operator gets. It follows the run for as long as it is only ours. Once they have worked on it or
// checked it out, it is theirs, and later work comes on a branch of its own.
// Only where a session may drop commits of its own does the branch go back with it.
export async function placeBranch({ git, call, isAncestor, name, work, before, notes, mayGoBack = false }) {
  const at = async (branch) => (await call(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`])).stdout.trim();
  const own = await at(name);
  if (own === "") { await git(["update-ref", `refs/heads/${name}`, work, ""]); return { branch: name, tip: work }; }
  const checkedOut = (await git(["worktree", "list", "--porcelain"])).split("\n").includes(`branch refs/heads/${name}`);
  const goesBack = mayGoBack && own === before && !checkedOut;
  if (own === work || (!goesBack && await isAncestor(work, own))) return { branch: name, tip: own };
  if (!checkedOut && work !== before && (own === before || await isAncestor(own, work))) { await git(["update-ref", `refs/heads/${name}`, work, own]); return { branch: name, tip: work }; }
  const later = `${name}-${work.slice(0, 7)}`;
  const placed = await at(later);
  // The same work as last time, and it went on their branch then: what differs is what they did to it.
  if (placed === "" && work === before) return { branch: name, tip: own };
  if (placed === "") await git(["update-ref", `refs/heads/${later}`, work, ""]);
  notes.push(`Branch ${name} is in use, so it was left as it is. The run's later work is on ${later}.`);
  return { branch: later, tip: placed || work };
}

// The open pull request from a branch of the project's own repository. → its address, or null. An answer that cannot be read is an error.
export async function openPullRequest({ exec, cwd, slug, branch }) {
  const answer = await exec(["gh", "pr", "list", "--repo", slug, "--head", branch, "--state", "open", "--json", "url,isCrossRepository"], { cwd });
  if (answer.code !== 0) throw new Error(said(answer));
  let found;
  try { found = JSON.parse(answer.stdout); } catch { /* said below */ }
  if (!Array.isArray(found)) throw new Error("its answer could not be read.");
  // A fork may have a branch of the same name.
  return found.find((row) => row.isCrossRepository === false)?.url ?? null;
}

// Indented, it is code to GitHub: no mention, link or "Fixes #1" in it counts as the operator's.
const quoted = (heading, text) => `${heading}\n\n${String(text).split(/\r\n|\r|\n/u).map((line) => `    ${line}`).join("\n")}`;

// A draft, with the operator's own sign-in, from a branch that is on GitHub already. → its address
export async function openDraft({ exec, git, slug, record, result }) {
  const checked = (done) => { if (done.code !== 0) throw commandError(`Branch ${result.branch} is here, but no pull request was opened: ${said(done)}`, "cloud-not-published", 409); return done.stdout.trim(); };
  const based = checked(await git(["ls-remote", "--heads", githubUrl(slug), `refs/heads/${record.branch}`])) !== "";
  // The reason, the question and the file names can all be the agent's own words.
  const body = [`Work on ${record.ref} from cloud run ${record.run}. Result: ${result.result}.`,
    "An agent wrote this with nobody present. It has not been reviewed.",
    ...(result.reason ? [quoted("Why it ended:", result.reason)] : []),
    ...(result.question ? [quoted("It asks:", result.question)] : []),
    ...(result.risky.length ? [quoted("Changes to check first:", result.risky.map(({ kind, files }) => `${kind}: ${files.join(", ")}`).join("\n"))] : [])].join("\n\n");
  return checked(await exec(["gh", "pr", "create", "--draft", "--repo", slug, "--head", result.head ?? result.branch, ...(based ? ["--base", record.branch] : []), "--title", `${record.ref}: ${record.title}`, "--body-file", "-"], { cwd: record.projectRoot, input: body }));
}
