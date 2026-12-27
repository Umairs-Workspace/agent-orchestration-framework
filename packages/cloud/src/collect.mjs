// `aof cloud collect <run>`: bring the work home, then remove the key, the VM and the run's branches (ADR-004). What comes back is
// a stranger's code until someone has read it: it is fetched, checked and named, and never run or merged.
import { commandError } from "@aof/contracts/error";
import { readToken } from "./check.mjs";
import { said } from "./exec.mjs";
import { commitsHoldToken } from "./find-token.mjs";
import { machineOf, readRuns } from "./observe.mjs";
import { GITHUB_GIT } from "./work-repository.mjs";
import { branchPrefix, HEAD_TRAILER, IDENTITY, SAVED } from "./vm/save.mjs";

// Files that run by themselves, or decide what may.
const RISKY = Object.freeze([
  ["CI", /^(\.github\/(workflows|actions)\/|\.gitlab-ci\.yml$|\.circleci\/|azure-pipelines|Jenkinsfile$)/u],
  ["hooks", /^(\.githooks\/|\.husky\/|\.pre-commit-config|\.(claude|codex|opencode)\/(hooks|plugins?)\/|\.claude\/settings)/u],
  ["controls", /^\.aof\//u],
  ["install scripts", /(^|\/)(package\.json|\.npmrc|\.yarnrc\.yml|\.mcp\.json|install\.(sh|ps1)|Makefile|setup\.py|build\.rs)$|^\.yarn\//u],
]);
export const riskyChanges = (files) => RISKY.map(([kind, pattern]) => ({ kind, files: files.filter((file) => pattern.test(file)) })).filter((row) => row.files.length);

const refSlug = (ref) => String(ref).replace(/[^A-Za-z0-9]+/gu, "-");
const refuse = (message, code) => { throw commandError(message, code, 409); };

export async function collectRun(context, run, { pr = false } = {}) {
  const { setting, pool, records, workRepository, exec } = context;
  const { runs: [row] } = await readRuns(context, [run]);
  let record = await records.read(run);
  if (row.state !== "ended") refuse(`Run ${run} has not ended (${row.state}). Stop it first: aof cloud stop ${run}`, "cloud-run-not-ended");

  const call = (args, options = {}) => exec(["git", "-c", "core.hooksPath=/dev/null", ...args], { cwd: record.projectRoot, timeoutMs: 15 * 60_000, ...options });
  const git = async (args, options) => { const result = await call(args, options); if (result.code !== 0) refuse(`git ${args[0]}: ${said(result)}`, "cloud-collect-failed"); return result.stdout.trim(); };
  const isAncestor = async (older, newer) => (await call(["merge-base", "--is-ancestor", older, newer])).code === 0;
  const home = `refs/${branchPrefix(run)}`;
  const fetchWork = () => workRepository.git(["-c", "core.hooksPath=/dev/null", "-c", "fetch.fsckObjects=true", "fetch", "--quiet", "--no-tags", "--no-write-fetch-head", workRepository.url, `+refs/heads/${branchPrefix(run)}*:${home}*`], { cwd: record.projectRoot, timeoutMs: 15 * 60_000 });
  const isHere = (name, commit) => isAncestor(commit, `${home}${name}`);

  if (row.result === "failed") {
    // It holds no work, but a setup that got as far as its first push left branches.
    await fetchWork();
    const cleanup = await cleanUp({ pool, workRepository, record, safe: true, isHere });
    record = await records.write({ ...record, ...(cleanup.clean ? { collectedAt: new Date().toISOString() } : {}) });
    return { run, ref: record.ref, result: row.result, reason: row.reason, branch: null, commits: 0, files: 0, lanes: [], risky: [], notes: cleanup.notes };
  }

  // 1. Fetch. When the last push never arrived and the VM still stands, the VM itself is asked.
  const fetched = await fetchWork();
  if (fetched.code !== 0) refuse(`The work could not be fetched: ${said(fetched)}`, "cloud-collect-failed");
  const notes = [];
  let safe = row.confirmed || row.result === "lost";
  if (!safe && row.vmIsUp && row.problems.every((problem) => !problem.includes("Claude token"))) {
    const machine = machineOf(context, record);
    const vmHome = (await machine.call("printf %s \"$HOME\"", { timeoutMs: 60_000 })).stdout.trim();
    try {
      await machine.fetch(record.projectRoot, `${vmHome}/work/${record.project}`, `${SAVED}*:${home}*`);
      safe = true;
      notes.push("The VM's last push had not arrived, so its work was fetched from the VM.");
    } catch (error) { notes.push(`The VM's last work could not be fetched from it: ${error.message}`); }
  }
  // A VM that has gone or stopped sends nothing more: the push key and the token were only in its memory.
  if (!safe && row.vmIsUp === false) {
    safe = true;
    notes.push(`Some of the last work never left the VM, and the VM is no longer running: ${row.problems.join("; ")}`);
  }
  if (!safe) notes.push(`Some of the last work never left the VM: ${row.problems.join("; ") || "its last push failed"}.${row.fetchBy ? ` The VM is kept until ${row.fetchBy}.` : ""}`);

  // 2. Check that nobody rewrote it.
  const heads = new Map((await git(["for-each-ref", "--format=%(refname) %(objectname)", home])).split("\n").filter(Boolean).map((line) => { const [name, commit] = line.split(" "); return [name.slice(home.length), commit]; }));
  const main = heads.get("main") ?? refuse(`Run ${run} pushed no work.`, "cloud-nothing-to-collect");
  for (const [name, commit] of Object.entries(record.seen).flatMap(([name, commits]) => commits.map((commit) => [name, commit]))) {
    if (!heads.has(name) || !await isAncestor(commit, heads.get(name))) refuse(`Branch ${branchPrefix(run)}${name} no longer holds ${commit.slice(0, 10)}, which \`aof cloud status\` saw there. Something else wrote to it, so nothing was collected.`, "cloud-branch-rewritten");
  }
  if (!await isAncestor(record.base, main)) refuse("The work does not start from the commit that was sent, so nothing was collected.", "cloud-branch-rewritten");

  // 3. The branch: what the loop committed, and one commit for what it had not.
  const branch = `aof/cloud/${refSlug(record.ref)}-${run}`;
  const headOf = async (commit) => {
    const named = await git(["log", "-1", `--format=%(trailers:key=${HEAD_TRAILER},valueonly)`, commit]);
    return /^[0-9a-f]{40,64}$/u.test(named) && await isAncestor(named, commit) ? named : commit;
  };
  const treeOf = (commit) => git(["rev-parse", `${commit}^{tree}`]);
  const head = await headOf(main);
  const existing = await call(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`]);
  let tip = existing.stdout.trim();
  if (existing.code !== 0) {
    const tree = await treeOf(main);
    tip = await treeOf(head) === tree ? head : await git(["commit-tree", tree, "-p", head, "-m", `${record.ref}: work cloud run ${run} left uncommitted`], { env: { ...process.env, ...IDENTITY } });
    await git(["update-ref", `refs/heads/${branch}`, tip, ""]);
  }
  const files = (await git(["diff", "--name-only", "-z", record.base, tip])).split("\0").filter(Boolean);
  const lanes = [];
  for (const [name, commit] of heads) {
    if (!name.startsWith("lane-")) continue;
    const laneHead = await headOf(commit);
    if (!(await isAncestor(laneHead, main) && await treeOf(laneHead) === await treeOf(commit))) lanes.push({ name: name.slice("lane-".length), ref: `${home}${name}`, files: (await git(["diff", "--name-only", "-z", record.base, commit])).split("\0").filter(Boolean).length });
  }

  // 4. Search it once more, on this side.
  let secret = null;
  try { secret = await commitsHoldToken({ git, token: await readToken(setting.claudeToken, { exec }), commits: [...heads.values()], known: [record.base] }); } catch (error) { notes.push(`The work was not searched for the Claude token: ${error.message}`); }
  if (secret) notes.push("The work holds the Claude token. Cancel that token, and do not publish this branch.");

  // 5. Only now may the VM go.
  const cleanup = await cleanUp({ pool, workRepository, record, safe, isHere });
  record = await records.write({ ...record, ...(cleanup.clean ? { collectedAt: new Date().toISOString() } : {}) });
  const result = { run, ref: record.ref, result: row.result, reason: row.reason, branch, commit: tip, commits: Number(await git(["rev-list", "--count", `${record.base}..${tip}`])), files: files.length, lanes, risky: riskyChanges(files), secret, notes: [...notes, ...cleanup.notes] };
  if (!pr) return result;
  if (secret !== false) refuse(`Branch ${branch} is here, but it was not published: ${secret ? "it holds the Claude token" : "it could not be searched for the Claude token"}.`, "cloud-not-published");
  return { ...result, pr: await publish({ context, record, result, tip }) };
}

// The VM goes only when its work is safe elsewhere (or it never had any). The push key goes either way
// once the run is over, unless a VM is still trying to push with it. The run's branches go last, when nothing
// can push to them any more, because the work repository may be the project's own.
async function cleanUp({ pool, workRepository, record, safe, isHere }) {
  if (!safe) return { clean: false, notes: ["The VM and its push key were left as they are."] };
  const notes = [];
  let clean = true;
  const attempt = async (what, action) => { try { await action(); } catch (error) { clean = false; notes.push(`${what}: ${error.message} Run this again to finish.`); } };
  if (record.keyId) await attempt("The push key was not removed", () => workRepository.removeKey(record.keyId));
  await attempt("The VM was not destroyed", async () => {
    const id = record.vm?.id ?? (await pool.heldBy(record.holder))?.id;
    if (id == null) return;
    const { outcome } = await pool.release({ id, holder: record.holder });
    if (outcome === "leased-to-another") notes.push(`VM ${id} had stopped and is now leased to someone else, so it was left alone.`);
  });
  if (clean) await attempt("The run's branches were not removed", () => removeBranches({ workRepository, record, isHere }));
  return { clean, notes };
}

// Only what this machine already holds is removed, and only while it is still what was looked at.
async function removeBranches({ workRepository, record, isHere }) {
  const prefix = `refs/heads/${branchPrefix(record.run)}`;
  const ask = async (args) => { const result = await workRepository.git(["-c", "core.hooksPath=/dev/null", ...args], { cwd: record.projectRoot, timeoutMs: 15 * 60_000 }); if (result.code !== 0) throw new Error(said(result)); return result.stdout; };
  const branches = (await ask(["ls-remote", "--heads", workRepository.url, `${prefix}*`])).split("\n").filter(Boolean).map((line) => line.split(/\s+/u));
  for (const [commit, name] of branches) if (!await isHere(name.slice(prefix.length), commit)) throw new Error(`${name.slice("refs/heads/".length)} holds work that is not on this machine.`);
  if (branches.length) await ask(["push", "--quiet", "--no-verify", ...branches.map(([commit, name]) => `--force-with-lease=${name}:${commit}`), workRepository.url, ...branches.map(([, name]) => `:${name}`)]);
}

export const githubSlug = (url) => /github\.com[/:]([^/\s]+\/[^/\s]+?)(\.git)?\/?$/u.exec(url)?.[1] ?? null;

// A draft, with the operator's own sign-in. Nothing else here reaches the project's repository.
async function publish({ context: { exec }, record, result, tip }) {
  const cwd = record.projectRoot;
  const origin = (await exec(["git", "remote", "get-url", "origin"], { cwd })).stdout.trim();
  const slug = githubSlug(origin) ?? refuse("The project's origin is not on GitHub, so no pull request was opened. The branch is here.", "cloud-not-published");
  const url = `https://github.com/${slug}.git`;
  const run = async (argv, options) => { const done = await exec(argv, { cwd, ...options }); if (done.code !== 0) refuse(`Branch ${result.branch} is here, but it was not published: ${said(done)}`, "cloud-not-published"); return done.stdout.trim(); };
  await run([...GITHUB_GIT, "-c", "core.hooksPath=/dev/null", "push", "--no-verify", url, `${tip}:refs/heads/${result.branch}`], { timeoutMs: 15 * 60_000 });
  const based = (await run([...GITHUB_GIT, "ls-remote", "--heads", url, `refs/heads/${record.branch}`])) !== "";
  const body = [`Work on ${record.ref} from cloud run ${record.run}. Result: ${result.result}.${result.reason ? ` ${result.reason}` : ""}`,
    "An agent wrote this with nobody present. It has not been reviewed.",
    ...(result.risky.length ? [`Changes to check first:\n\n${result.risky.map((entry) => `- ${entry.kind}: ${entry.files.map((file) => `\`${file}\``).join(", ")}`).join("\n")}`] : [])].join("\n\n");
  return run(["gh", "pr", "create", "--draft", "--repo", slug, "--head", result.branch, ...(based ? ["--base", record.branch] : []), "--title", `${record.ref}: ${record.title}`, "--body-file", "-"], { input: body });
}
