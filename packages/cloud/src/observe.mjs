// What a run is doing, and how it ended (ADR-006). The work repository is read first, so this answers after
// the VM has gone; the pool only settles whether a run that never reported its end is still alive.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { readClaudeRun } from "./claude/status.mjs";
import { said } from "./exec.mjs";
import { HOME } from "./prepare.mjs";
import { isRunning, placeOf } from "./records.mjs";
import { openMachine } from "./ssh.mjs";
import { branchPrefix } from "./vm/save.mjs";

// How a run that had begun can end, in its supervisor's words.
const ENDINGS = ["done", "needs-you", "stopped"];
// A save is due every two minutes. Five missed ones are worth a word.
const QUIET_MS = 10 * 60_000;

export const machineOf = ({ setting, records, exec }, record) => openMachine({ ssh: setting.pool.ssh, vm: record.vm, knownHosts: records.knownHosts(record.run), exec });

// Where a run's VM is: "up", "standing" (there, but not running), "gone", or null when the pool did not say.
// A VM that is not running, or whose lease has run out, still has its disk. Only the pool can say that it has gone.
export function whereIsVm({ record, vms }) {
  if (vms == null) return null;
  const vm = vms.find((entry) => entry.id === record.vm?.id);
  if (vm == null || (vm.leased && vm.leaseHolder !== record.holder)) return "gone";
  return vm.state === "running" ? "up" : "standing";
}

// Ask the VM itself. → { projectDir, going, status, heads?, unsaved? }, or { problem } when it cannot answer.
// With the Claude token it also makes a last save there, which is searched for that token like every other.
export async function askVm(context, record, token = null) {
  const root = `"$HOME/${HOME}`;
  const command = `${root}/node/bin/node" ${root}/aof/packages/cloud/src/vm/hand-over.mjs" ${root}/run/${record.run}" "$HOME/work/${record.project}"`;
  const answer = await machineOf(context, record).call(command, { input: JSON.stringify({ run: record.run, ref: record.ref, base: record.base, token }), timeoutMs: token == null ? 60_000 : 15 * 60_000 });
  if (answer.code !== 0) return { problem: said(answer) };
  try { return JSON.parse(answer.stdout.trim().split("\n").at(-1)); } catch { return { problem: `it gave no answer that could be read: ${said(answer)}` }; }
}

// The one place that turns what is known into what a run is. `going` is the VM's own word on whether anything still
// runs there, when it was asked. → { state, result, reason }
export function judgeRun({ record, status, vms, going = null, quietMs = QUIET_MS, now = Date.now() }) {
  // A set-up can fail here just as the work begins there, when the connection breaks. Then the VM is right.
  const begun = ["running", "stopping", "ended"].includes(status?.state);
  if (record.state === "failed" && !begun) return { state: "ended", result: "failed", reason: record.reason };
  // Only this machine calls a set-up failed. No supervisor does, whatever a log says.
  if (status?.state === "ended") return { state: "ended", result: ENDINGS.includes(status.result) ? status.result : "lost", reason: status.reason };
  // Until the supervisor reports, the run is only as alive as the command that is setting it up.
  if (record.state === "setting-up" && !begun) {
    if (isRunning(record.pid)) return { state: "setting-up", result: null, reason: null };
    // Once it has reported, it may have started the work just as that command went away.
    if (status == null) return { state: "ended", result: "failed", reason: "Setup was cut short, so no work was started." };
  }
  const place = whereIsVm({ record, vms });
  if (place === "gone") return { state: "ended", result: "lost", reason: "The VM went away before the end. Its last saved work is kept." };
  if (place === "standing") return { state: "ended", result: "lost", reason: "The VM stopped before the end. It is still there, and may hold work that was never pushed." };
  if (place === "up" && going === false) return { state: "ended", result: "lost", reason: "What looked after the run on its VM has died. The VM still has the work." };
  if (status == null) return { state: place == null ? "unknown" : "running", result: null, reason: "It has pushed no status." };
  const quiet = now - Date.parse(status.heartbeatAt);
  const minutes = Math.round(quiet / 60_000);
  // A report without a time that can be read counts as an old one.
  const isQuiet = !(quiet <= quietMs);
  const last = Number.isNaN(minutes) ? "Its last report has no time" : `It last reported ${minutes} minutes ago`;
  if (place == null && isQuiet) return { state: "unknown", result: null, reason: `${last}, and the pool could not be asked whether its VM is still there.` };
  return { state: status?.state ?? "running", result: null, reason: isQuiet ? `${last}.` : null };
}

// A branch's name is the VM's choice, and "constructor" is a name too.
const seenAs = (record, name) => (Object.hasOwn(record.seen, name) ? record.seen[name] : []);

export async function openCache({ cloudRoot, workRepository }) {
  const dir = path.join(cloudRoot, "work.git");
  await mkdir(cloudRoot, { recursive: true });
  const git = (args) => workRepository.git(args, { cwd: cloudRoot });
  const inCache = (args) => git([`--git-dir=${dir}`, ...args]);
  if ((await inCache(["rev-parse", "--git-dir"])).code !== 0) await git(["init", "--quiet", "--bare", dir]);
  const ref = (run) => `refs/heads/${branchPrefix(run)}log`;
  return {
    // The heads of every cloud branch, and the logs of the runs asked about.
    async refresh(runs) {
      const listed = await git(["ls-remote", "--heads", workRepository.url, "refs/heads/aof/cloud/*"]);
      if (listed.code !== 0) throw commandError(`The work repository could not be read: ${said(listed)}`, "cloud-work-repository", 409);
      const heads = new Map(listed.stdout.split("\n").filter(Boolean).map((line) => { const [commit, name] = line.split(/\s+/u); return [name, commit]; }));
      const wanted = runs.map(ref).filter((name) => heads.has(name));
      if (wanted.length) {
        const fetched = await inCache(["-c", "fetch.fsckObjects=true", "fetch", "--quiet", "--no-tags", workRepository.url, ...wanted.map((name) => `+${name}:${name}`)]);
        if (fetched.code !== 0) throw commandError(`The logs could not be read: ${said(fetched)}`, "cloud-work-repository", 409);
      }
      return (run) => Object.fromEntries([...heads].filter(([name]) => name.startsWith(`refs/heads/${branchPrefix(run)}`)).map(([name, commit]) => [name.slice(`refs/heads/${branchPrefix(run)}`.length), commit]));
    },
    async show(run, file) { const shown = await inCache(["show", `${ref(run)}:${file}`]); return shown.code === 0 ? shown.stdout : null; },
    parse: (text) => { try { return text == null ? null : JSON.parse(text); } catch { return null; } },
  };
}

export async function readRuns(context, runs = null) {
  const { pool, records, workRepository } = context;
  const wanted = runs ? await Promise.all(runs.map((run) => records.read(run))) : (await records.list()).filter((record) => !record.collectedAt && placeOf(record) === "vm");
  const cache = await openCache(context);
  const [branchesOf, asked, keys] = await Promise.all([
    cache.refresh(wanted.map((record) => record.run)),
    pool.list().then(({ vms }) => ({ vms }), (error) => ({ vms: null, error: error.message })),
    workRepository.listKeys().catch(() => null),
  ]);
  const rows = await Promise.all(wanted.map(async (record) => {
    const branches = branchesOf(record.run);
    const judge = (known, going) => judgeRun({ record, status: known, vms: asked.vms, going, quietMs: context.pace.quietMs });
    let status = cache.parse(await cache.show(record.run, "status.json"));
    let judged = judge(status);
    // The end may have happened with nothing to push to. The VM still knows, and holds the work.
    const place = whereIsVm({ record, vms: asked.vms });
    // A VM that was started again may answer at another address, and the pool knows it.
    const vm = asked.vms?.find((entry) => entry.id === record.vm?.id) ?? record.vm;
    if (judged.state !== "ended" && judged.reason != null && place === "up") {
      const own = await askVm(context, { ...record, vm });
      if (!own.problem) { status = own.status ?? status; judged = judge(status, own.going); }
    }
    // Any run's key can write to this run's branches, so every commit seen here is held against what is collected.
    const news = Object.entries(branches).filter(([name, commit]) => !seenAs(record, name).includes(commit));
    if (news.length) await records.write({ ...record, seen: { ...record.seen, ...Object.fromEntries(news.map(([name, commit]) => [name, [...seenAs(record, name), commit]])) } });
    return { run: record.run, ref: record.ref, project: record.project, where: "vm", ...judged, startedAt: record.startedAt, until: status?.until ?? null, itemStatus: status?.itemStatus ?? null, doing: judged.state === "ended" ? null : status?.doing || null,
      savedAt: status?.work?.savedAt ?? null, confirmed: status?.work?.confirmed ?? false, problems: status?.work?.problems ?? [], fetchBy: status?.work?.fetchBy ?? null, branches, place, vm, heldToken: status?.heldToken === true || record.heldToken === true, collectedAt: record.collectedAt ?? null };
  }));
  const live = new Set(rows.filter((row) => row.state !== "ended").map((row) => row.run));
  const over = (keys ?? []).filter((key) => !live.has(key.run) && (runs == null || runs.includes(key.run)));
  return { runs: rows, leftoverKeys: await markOwn(records, over), ...(asked.error ? { poolProblem: asked.error } : {}) };
}

async function markOwn(records, keys) {
  const mine = new Set((await records.list()).map((record) => record.run));
  return keys.map((key) => ({ ...key, here: mine.has(key.run) }));
}

// Every run, or one, wherever it is. `open` reaches the pool, and a machine that only uses Claude's cloud has none.
export async function listRuns({ near, open }, run = null) {
  const wanted = run ? [await near.records.read(run)] : (await near.records.list()).filter((record) => !record.collectedAt);
  const there = wanted.filter((record) => placeOf(record) === "claude");
  async function onVms() {
    if (there.length < wanted.length) {
      return open().then((context) => readRuns(context, run ? [run] : null)).catch((error) => {
        if (there.length === 0) throw error;
        return { runs: [], leftoverKeys: [], poolProblem: `The runs on pool VMs could not be read: ${error.message}` };
      });
    }
    // No VM to ask about, and perhaps no pool either. A push key that an old run left behind is still worth a line.
    if (run) return { runs: [], leftoverKeys: [] };
    try { return { runs: [], leftoverKeys: await markOwn(near.records, await (await open()).workRepository.listKeys()) }; } catch (error) {
      return { runs: [], leftoverKeys: [], ...(error.code === "cloud-not-configured" ? {} : { poolProblem: `Push keys that old runs left behind could not be looked for: ${error.message}` }) };
    }
  }
  const [vms, claude] = await Promise.all([onVms(), Promise.all(there.map((record) => readClaudeRun(near, record)))]);
  return { ...vms, runs: [...vms.runs, ...claude].sort((a, b) => a.startedAt.localeCompare(b.startedAt)) };
}

export async function readLog(context, run, lines) {
  await context.records.read(run);
  const cache = await openCache(context);
  await cache.refresh([run]);
  const text = await cache.show(run, "loop.txt") ?? await cache.show(run, "supervisor.txt");
  if (text == null) throw commandError(`Run ${run} has pushed no log.`, "cloud-no-log", 404);
  return { run, lines: text.trimEnd().split("\n").slice(-lines) };
}

export async function stopRun(context, run) {
  const { runs: [row] } = await readRuns(context, [run]);
  // A log can say that a run is over while its VM is still at work.
  const going = row.state === "ended" && row.place === "up" && (await askVm(context, { ...await context.records.read(run), vm: row.vm })).going === true;
  if (row.state === "ended" && !going) return { run, asked: false, result: row.result };
  if (row.vm == null) throw commandError(`Run ${run} is still being set up. Press Ctrl+C where it was started.`, "cloud-run-setting-up", 409);
  const asked = await machineOf(context, row).call(`touch "$HOME/${HOME}/run/${run}/stop"`, { timeoutMs: 60_000 });
  if (asked.code !== 0) throw commandError(`The VM of run ${run} could not be reached: ${said(asked)}`, "cloud-machine", 409);
  return { run, asked: true, result: null };
}
