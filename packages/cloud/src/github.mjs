// GitHub with the operator's own `gh` sign-in, whatever helper their git is set to use. No key or token passes through aof.
export const GITHUB_GIT = Object.freeze(["git", "-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"]);

// "owner/name", or null for an address that is not on GitHub.
export const githubSlug = (url) => /^(?:[a-z+]+:\/\/)?(?:[^@/\s]+@)?(?:(?:www|ssh)\.)?github\.com(?::\d+\/|[/:])([^/\s]+\/[^/\s]+?)(\.git)?\/?$/iu.exec(url)?.[1] ?? null;
export const githubUrl = (slug) => `https://github.com/${slug}.git`;

// A push sends the refs it names and nothing else, whatever the operator's git is set to send along.
export const PUSH = Object.freeze(["push", "--no-verify", "--no-follow-tags", "--recurse-submodules=no"]);

// Git on a GitHub address. No hook of the project runs, and nothing asks for a password.
export const createGithubGit = ({ exec, cwd }) => (args) => exec([...GITHUB_GIT, "-c", "core.hooksPath=/dev/null", ...args], { cwd, timeoutMs: 15 * 60_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" } });
