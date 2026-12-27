// What a run is doing, and how it ended (ADR-006). The work repository is read first, so this answers after
// the VM has gone; the pool only settles whether a run that never reported its end is still alive.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { said } from "./exec.mjs";
import { HOME } from "./prepare.mjs";
import { openMachine } from "./ssh.mjs";
import { branchPrefix } from "./vm/save.mjs";

// A save is due every two minutes. Five missed ones are worth a word.
const QUIET_MS = 10 * 60_000;

export const machineOf = ({ setting, records, exec }, record) => openMachine({ ssh: setting.pool.ssh, vm: record.vm, knownHosts: records.knownHosts(record.run), exec });

const isRunning = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };

// The one place that turns what is known into what a run is. → { state, result, reason }
export function judgeRun({ record, status, vms, quietMs = QUIET_MS, now = Date.now() }) {
  if (record.state === "failed") return { state: "ended", result: "failed", reason: record.reason };
  if (status?.state === "ended") return { state: "ended", result: status.result, reason: status.reason };
  const vm = vms?.find((entry) => entry.id === record.vm?.id);
  const alive = vms == null ? null : vm != null && vm.state === "running" && !(vm.leased && vm.leaseHolder !== record.holder);
  // Until the supervisor reports, the run is only as alive as the command that is setting it up.
  if (record.state === "setting-up" && !["running", "stopping"].includes(status?.state)) {
    return isRunning(record.pid) ? { state: "setting-up", result: null, reason: null } : { state: "ended", result: "failed", reason: "Setup was cut short, so no work was started." };
  }
  if (alive === false) return { state: "ended", result: "lost", reason: "The VM went away before the end. Its last saved work is kept." };
  const quiet = status == null ? Infinity : now - Date.parse(status.heartbeatAt);
  const minutes = Math.round(quiet / 60_000);
  if (alive == null && quiet > quietMs) return { state: "unknown", result: null, reason: `It last reported ${minutes} minutes ago, and the pool could not be asked whether its VM is still there.` };
  return { state: status?.state ?? "running", result: null, reason: quiet > quietMs && status ? `It last reported ${minutes} minutes ago.` : null };
}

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
  const wanted = runs ? await Promise.all(runs.map((run) => records.read(run))) : (await records.list()).filter((record) => !record.collectedAt);
  const cache = await openCache(context);
  const [branchesOf, asked, keys] = await Promise.all([
    cache.refresh(wanted.map((record) => record.run)),
    pool.list().then(({ vms }) => ({ vms }), (error) => ({ vms: null, error: error.message })),
    workRepository.listKeys().catch(() => null),
  ]);
  const rows = await Promise.all(wanted.map(async (record) => {
    const branches = branchesOf(record.run);
    const judge = (known) => judgeRun({ record, status: known, vms: asked.vms, quietMs: context.pace.quietMs });
    let status = cache.parse(await cache.show(record.run, "status.json"));
    let judged = judge(status);
    // The end may have happened with nothing to push to. The VM still knows, and holds the work.
    const vmIsUp = asked.vms?.some((vm) => vm.id === record.vm?.id && vm.state === "running" && vm.leaseHolder === record.holder) ?? null;
    if (judged.state !== "ended" && judged.reason != null && vmIsUp) {
      const local = await machineOf(context, record).call(`cat "$HOME/${HOME}/run/${record.run}/log/status.json"`, { timeoutMs: 60_000 });
      const own = local.code === 0 ? cache.parse(local.stdout) : null;
      if (own) { status = own; judged = judge(own); }
    }
    // Any run's key can write to this run's branches, so every commit seen here is held against what is collected.
    const news = Object.entries(branches).filter(([name, commit]) => !record.seen[name]?.includes(commit));
    if (news.length) await records.write({ ...record, seen: { ...record.seen, ...Object.fromEntries(news.map(([name, commit]) => [name, [...record.seen[name] ?? [], commit]])) } });
    return { run: record.run, ref: record.ref, project: record.project, ...judged, startedAt: record.startedAt, until: status?.until ?? null, itemStatus: status?.itemStatus ?? null, doing: judged.state === "ended" ? null : status?.doing || null,
      savedAt: status?.work?.savedAt ?? null, confirmed: status?.work?.confirmed ?? false, problems: status?.work?.problems ?? [], fetchBy: status?.work?.fetchBy ?? null, branches, vmIsUp, vm: record.vm, collectedAt: record.collectedAt ?? null };
  }));
  const live = new Set(rows.filter((row) => row.state !== "ended").map((row) => row.run));
  const mine = new Set((await records.list()).map((record) => record.run));
  const leftoverKeys = (keys ?? []).filter((key) => !live.has(key.run) && (runs == null || runs.includes(key.run))).map((key) => ({ ...key, here: mine.has(key.run) }));
  return { runs: rows, leftoverKeys, ...(asked.error ? { poolProblem: asked.error } : {}) };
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
  if (row.state === "ended") return { run, asked: false, result: row.result };
  if (row.vm == null) throw commandError(`Run ${run} is still being set up. Press Ctrl+C where it was started.`, "cloud-run-setting-up", 409);
  const asked = await machineOf(context, row).call(`touch "$HOME/${HOME}/run/${run}/stop"`, { timeoutMs: 60_000 });
  if (asked.code !== 0) throw commandError(`The VM of run ${run} could not be reached: ${said(asked)}`, "cloud-machine", 409);
  return { run, asked: true, result: null };
}
