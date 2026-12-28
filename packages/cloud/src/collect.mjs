// `aof cloud collect <run>`: bring the work home, then remove the key, the VM and the run's branches (ADR-004). What comes back is
// a stranger's code until someone has read it: it is fetched, checked and named, and never run or merged.
import { commandError } from "@aof/contracts/error";
import { readToken } from "./check.mjs";
import { said } from "./exec.mjs";
import { commitsHoldToken } from "./find-token.mjs";
import { askVm, machineOf, readRuns } from "./observe.mjs";
import { HOME } from "./prepare.mjs";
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
  const isHere = (name, commit) => isAncestor(commit, `${home}${name}`);
  const refsUnder = async (prefix) => new Map((await git(["for-each-ref", "--format=%(refname) %(objectname)", prefix])).split("\n").filter(Boolean).map((line) => { const [name, commit] = line.split(" "); return [name.slice(prefix.length), commit]; }));
  const seen = Object.entries(record.seen).flatMap(([name, commits]) => commits.map((commit) => [name, commit]));
  const rewritten = (name, commit) => refuse(`Branch ${branchPrefix(run)}${name} no longer holds ${commit.slice(0, 10)}, which was seen there before. Something else wrote to it, so nothing was collected.`, "cloud-branch-rewritten");

  // What comes in lands beside what is here, and what is here only ever moves forward: the work repository can be
  // behind what an earlier collect fetched from the VM. `fetch` answers like exec.
  async function takeIn(fetch) {
    const incoming = `refs/aof/cloud-incoming/${run}/`;
    const clear = async () => { for (const name of (await refsUnder(incoming)).keys()) await git(["update-ref", "-d", `${incoming}${name}`]); };
    await clear();
    try {
      const fetched = await fetch(incoming);
      if (fetched.code !== 0) return fetched;
      const here = await refsUnder(home);
      const forward = [];
      for (const [name, commit] of await refsUnder(incoming)) {
        const own = here.get(name) ?? null;
        if (own && await isAncestor(commit, own)) continue;
        for (const known of [...own ? [own] : [], ...seen.filter(([of]) => of === name).map(([, was]) => was)]) if (!await isAncestor(known, commit)) rewritten(name, known);
        forward.push([name, commit, own ?? ""]);
      }
      for (const [name, commit, own] of forward) await git(["update-ref", `${home}${name}`, commit, own]);
      return fetched;
    } finally { await clear(); }
  }
  const fetchWork = () => takeIn((into) => workRepository.git(["-c", "core.hooksPath=/dev/null", "-c", "fetch.fsckObjects=true", "fetch", "--quiet", "--no-tags", "--no-write-fetch-head", workRepository.url, `+refs/heads/${branchPrefix(run)}*:${into}*`], { cwd: record.projectRoot, timeoutMs: 15 * 60_000 }));

  // 1. Fetch, and find out whether the VM has anything more.
  const fetched = await fetchWork();
  if (fetched.code !== 0) refuse(`The work could not be fetched: ${said(fetched)}`, "cloud-collect-failed");
  const setUp = row.result === "failed" ? await setUpOnly({ context, record, row, main: (await refsUnder(home)).get("main") ?? null }) : { began: true };
  if (setUp.began !== true) {
    // It holds no work, but a setup that got as far as its first push left branches.
    const cleanup = setUp.began === false ? await cleanUp({ pool, workRepository, record, safe: true, isHere }) : { clean: false, notes: [setUp.why] };
    record = await records.write({ ...record, ...(cleanup.clean ? { collectedAt: new Date().toISOString() } : {}) });
    return { run, ref: record.ref, result: row.result, reason: row.reason, branch: null, commits: 0, files: 0, lanes: [], risky: [], notes: cleanup.notes };
  }

  const token = await readToken(setting.claudeToken, { exec }).then((value) => ({ value }), (error) => ({ problem: error.message }));
  const { safe, notes, heldToken } = await holdsEverything({ context, record, row, token, takeIn, isHere });

  // 2. Check that nothing that was seen has gone.
  const heads = await refsUnder(home);
  const main = heads.get("main") ?? refuse(`Run ${run} pushed no work.`, "cloud-nothing-to-collect");
  for (const [name, commit] of seen) if (!heads.has(name) || !await isAncestor(commit, heads.get(name))) rewritten(name, commit);
  if (!await isAncestor(record.base, main)) refuse("The work does not start from the commit that was sent, so nothing was collected.", "cloud-branch-rewritten");

  // 3. The branch: what the loop committed, and one commit for what it had not.
  const headOf = async (commit) => {
    const named = await git(["log", "-1", `--format=%(trailers:key=${HEAD_TRAILER},valueonly)`, commit]);
    return /^[0-9a-f]{40,64}$/u.test(named) && await isAncestor(named, commit) ? named : commit;
  };
  const treeOf = (commit) => git(["rev-parse", `${commit}^{tree}`]);
  const changes = async (commit) => (await git(["diff", "--name-only", "-z", record.base, commit])).split("\0").filter(Boolean);
  const head = await headOf(main);
  const tree = await treeOf(main);
  // Dated by the save it comes from, so that collecting the same work again makes the same commit.
  const when = await git(["log", "-1", "--format=%cI", main]);
  const work = await treeOf(head) === tree ? head : await git(["commit-tree", tree, "-p", head, "-m", `${record.ref}: work cloud run ${run} left uncommitted`], { env: { ...process.env, ...IDENTITY, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when } });
  const { branch, tip } = await placeBranch({ git, call, isAncestor, name: `aof/cloud/${refSlug(record.ref)}-${run}`, work, before: record.work ?? null, notes });
  const files = await changes(tip);
  const lanes = [];
  for (const [name, commit] of heads) {
    if (!name.startsWith("lane-")) continue;
    const laneHead = await headOf(commit);
    if (await isAncestor(laneHead, main) && await treeOf(laneHead) === await treeOf(commit)) continue;
    // A stash keeps new files in a commit beside its own.
    const stash = name.startsWith("lane-stash-");
    const beside = stash ? (await call(["rev-parse", "--verify", "--quiet", `${commit}^3`])).stdout.trim() : "";
    const changed = [...await changes(commit), ...beside ? (await git(["ls-tree", "-r", "--name-only", "-z", beside])).split("\0").filter(Boolean) : []];
    lanes.push({ name: name.slice("lane-".length), stash, ref: `${home}${name}`, files: changed.length, risky: riskyChanges(changed) });
  }

  // 4. Search it once more, on this side.
  let secret = null;
  if (heldToken) secret = true;
  else if (token.problem) notes.push(`The work was not searched for the Claude token: ${token.problem}`);
  else secret = await commitsHoldToken({ git, token: token.value, commits: [...heads.values()], known: [record.base] });
  if (secret) {
    notes.push("This run's work has held the Claude token. Stop using that token, and do not publish this branch.");
    // Kept here before the VM goes: once the token is replaced, no search finds the old one.
    record = await records.write({ ...record, heldToken: true });
  }

  // 5. Only now may the VM go.
  const cleanup = await cleanUp({ pool, workRepository, record, safe, isHere });
  const shown = record.shown === tip;
  record = await records.write({ ...record, work, shown: tip, ...(cleanup.clean ? { collectedAt: new Date().toISOString() } : {}) });
  const result = { run, ref: record.ref, result: row.result, reason: row.reason, branch, commit: tip, commits: Number(await git(["rev-list", "--count", `${record.base}..${tip}`])), files: files.length, lanes, risky: riskyChanges(files), secret, notes: [...notes, ...cleanup.notes] };
  if (!pr) return result;
  if (secret !== false) refuse(`Branch ${branch} is here, but it was not published: ${secret ? "its work has held the Claude token" : "it could not be searched for the Claude token"}.`, "cloud-not-published");
  if (!safe) refuse(`Branch ${branch} is here, but it was not published, because the VM may still have more.\n${result.notes.join("\n")}`, "cloud-not-published");
  // GitHub runs a changed workflow as soon as it is pushed, before anybody has looked at the pull request.
  const ci = result.risky.find((entry) => entry.kind === "CI");
  if (ci && !shown) refuse(`Branch ${branch} is here, but it was not published: GitHub would run what it changes as soon as it is pushed (${ci.files.join(", ")}). Read those files, then run this again to publish it.`, "cloud-not-published");
  return { ...result, pr: await publish({ context, record, result, tip }) };
}

// Did a set-up that this machine calls failed get as far as work? The connection can break just as it starts. The first
// push comes before the work does, and the run's folder before that. → { began: true | false | null, why }
async function setUpOnly({ context, record, row, main }) {
  if (main != null && main !== record.base) return { began: true };
  if (record.vm == null || row.place === "gone") return { began: false };
  if (row.place === "up") {
    const look = await machineOf(context, { ...record, vm: row.vm }).call(`if [ -d "$HOME/${HOME}/run/${record.run}" ]; then echo began; else echo empty; fi`, { timeoutMs: 60_000 });
    if (look.code !== 0) return { began: null, why: `The VM is up but could not be asked whether any work was started: ${said(look)}. Run this again when it can be reached.` };
    return { began: look.stdout.trim() !== "empty" };
  }
  if (row.place === "standing" && main == null) return { began: false };
  return { began: null, why: row.place == null ? "The pool could not be asked about the VM. Run this again when it can." : `VM ${record.vm.id} has stopped, and may hold work. Start it with the pool's own command and run this again, or destroy it with the pool's own command.` };
}

// Does this machine hold every commit the run made? Only the VM can say so while it is up: any run's key can write
// to this run's branches, so what its log says there is not enough. → { safe, notes, heldToken }
async function holdsEverything({ context, record, row, token, takeIn, isHere }) {
  let heldToken = row.heldToken;
  const keep = (why) => ({ safe: false, notes: [why], heldToken });
  if (row.place === "gone") return { safe: true, heldToken, notes: row.confirmed ? [] : ["The VM has gone. What it had not pushed by then went with it."] };
  if (row.place !== "up") {
    // A VM that stopped after a confirmed end has nothing more to give.
    if (row.place === "standing" && row.confirmed) return { safe: true, heldToken, notes: [] };
    return keep(row.place == null ? "The pool could not be asked about the VM. Run this again when it can." : `VM ${record.vm.id} has stopped, and may hold work that was never pushed. Start it with the pool's own command and run this again. To give that work up, destroy the VM with the pool's own command.`);
  }
  if (token.problem) return keep(`The VM was not asked for its last work, because that work could not be searched for the Claude token: ${token.problem}`);
  const there = { ...record, vm: row.vm };
  const { destination, fetch } = machineOf(context, there);
  const vm = await askVm(context, there, token.value);
  if (vm.problem) return keep(`The VM is up but could not be asked whether it has more: ${vm.problem}. Run this again when it can be reached.`);
  if (vm.going) refuse(`Run ${record.run} is still at work on its VM, whatever its log says. Stop it first: aof cloud stop ${record.run}`, "cloud-run-not-ended");
  heldToken ||= vm.status?.heldToken === true || vm.secret === true;
  const notes = [];
  const missing = async () => { const names = []; for (const [name, commit] of Object.entries(vm.heads)) if (!await isHere(name, commit)) names.push(name); return names; };
  if ((await missing()).length) {
    const fetched = await takeIn((into) => fetch(record.projectRoot, vm.projectDir, `+${SAVED}*:${into}*`).then(() => ({ code: 0 }), (error) => ({ code: 1, stderr: error.message })));
    if (fetched.code !== 0) return keep(`The VM's last work could not be fetched from it: ${fetched.stderr}`);
    if ((await missing()).length) return keep(`The VM has saves that did not arrive: ${(await missing()).join(", ")}. Run this again.`);
    notes.push("The VM's last push had not arrived, so its work was fetched from the VM.");
  }
  if (vm.unsaved.length === 0) return { safe: true, heldToken, notes };
  return { safe: false, heldToken, notes: [...notes, `The VM has work that no save could take in: ${vm.unsaved.join("; ")}. Put that right there and run this again (\`ssh ${destination}\`). Only if you cannot: copy what you need of it from there, destroy the VM with the pool's own command, and then run this again.${row.fetchBy ? ` The VM is kept until ${row.fetchBy}.` : ""}`] };
}

// The branch the operator gets. It follows the run for as long as it is only ours. Once they have worked on it or
// checked it out, it is theirs, and later work comes on a branch of its own.
async function placeBranch({ git, call, isAncestor, name, work, before, notes }) {
  const at = async (branch) => (await call(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`])).stdout.trim();
  const own = await at(name);
  if (own === "") { await git(["update-ref", `refs/heads/${name}`, work, ""]); return { branch: name, tip: work }; }
  if (await isAncestor(work, own)) return { branch: name, tip: own };
  const checkedOut = (await git(["worktree", "list", "--porcelain"])).split("\n").includes(`branch refs/heads/${name}`);
  if (!checkedOut && work !== before && (own === before || await isAncestor(own, work))) { await git(["update-ref", `refs/heads/${name}`, work, own]); return { branch: name, tip: work }; }
  const later = `${name}-${work.slice(0, 7)}`;
  const placed = await at(later);
  // The same work as last time, and it went on their branch then: what differs is what they did to it.
  if (placed === "" && work === before) return { branch: name, tip: own };
  if (placed === "") await git(["update-ref", `refs/heads/${later}`, work, ""]);
  notes.push(`Branch ${name} is in use, so it was left as it is. The run's later work is on ${later}.`);
  return { branch: later, tip: placed || work };
}

// The VM goes only when its work is safe elsewhere (or it never had any), and the push key with it, because the
// VM may still be trying to push. The run's branches go last, when nothing can push to them any more, because the
// work repository may be the project's own.
async function cleanUp({ pool, workRepository, record, safe, isHere }) {
  if (!safe) return { clean: false, notes: ["The VM and its push key were left as they are."] };
  const notes = [];
  let clean = true;
  const attempt = async (what, action) => { try { await action(); } catch (error) { clean = false; notes.push(`${what}: ${error.message} Run this again to finish.`); } };
  await attempt("The push key was not removed", () => workRepository.removeKeysOf(record.run));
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
