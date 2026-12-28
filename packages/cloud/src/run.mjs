// `aof cloud run <ref>`: check, lease a new VM, prepare it, start the item, return (ADR-001, ADR-003).
import { randomBytes } from "node:crypto";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { commandError } from "@aof/contracts/error";
import { readWorkItemView } from "@aof/work/store/work-item-store";
import { createWorkToolchain } from "@aof/work/testing/toolchain";
import { aofCommit, readToken } from "./check.mjs";
import { said } from "./exec.mjs";
import { holderFor, holderPrefix } from "./pool.mjs";
import { HOME, prepareMachine } from "./prepare.mjs";
import { createPushKey } from "./push-key.mjs";
import { DEFAULT_HOURS, MAX_HOURS } from "./settings.mjs";
import { openMachine } from "./ssh.mjs";

// A VM whose last push failed waits this long to be fetched from. With the longest run, that is the pool's longest lease.
const KEEP_HOURS = 12;
const ASK_AGAIN_MS = 30_000;

const { resolveWorktreePrepare } = createWorkToolchain({});
const refuse = (message, code) => { throw commandError(message, code, 409); };

function newRunId(now) {
  const two = (value) => String(value).padStart(2, "0");
  return `${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}-${randomBytes(2).toString("hex")}`;
}

// The project as it will be sent: its last commit. What is not committed stays behind, and is named.
async function readProject({ workspace, ref, exec }) {
  const git = async (...args) => exec(["git", "-C", workspace.projectRoot, ...args]);
  const top = await git("rev-parse", "--show-prefix", "--verify", "HEAD^{commit}");
  if (top.code !== 0) refuse(`${workspace.projectRoot} has no commit to send: ${said(top)}`, "cloud-project-not-committed");
  const [prefix, commit] = top.stdout.split("\n");
  if (prefix !== "") refuse("A cloud run sends a whole repository, so the project must be at its root.", "cloud-project-not-at-root");

  const view = await readWorkItemView(workspace);
  const item = view.items.find((row) => row.ref === ref);
  if (item == null) refuse(`There is no work item ${ref} here. A backlog item needs a number first: aof work promote.`, "ref-not-found");
  const { status, title } = await view.frontmatter(item);
  if (status === "done") refuse(`${ref} is already done.`, "cloud-item-done");
  // Without rename detection a moved file is a removed one and a new one, so both of its folders count.
  const changed = (await git("status", "--porcelain", "-z", "--no-renames", "--untracked-files=all")).stdout.split("\0").filter(Boolean).map((line) => line.slice(3));
  const folder = `${path.relative(workspace.projectRoot, item.dir).split(path.sep).join("/")}/`;
  if (changed.some((file) => file.startsWith(folder))) refuse(`${ref} has changes that are not committed. Commit ${folder} first: the VM gets only what is committed.`, "cloud-item-not-committed");

  const step = resolveWorktreePrepare(workspace.config, { projectRoot: workspace.projectRoot });
  if (!step.ok) refuse(step.message, step.code);
  const mcp = await git("show", "HEAD:.mcp.json");
  let mcpServers = [];
  try { if (mcp.code === 0) mcpServers = Object.keys(JSON.parse(mcp.stdout).mcpServers ?? {}); } catch { mcpServers = []; /* Claude Code reads no server from it either */ }
  return {
    name: path.basename(workspace.projectRoot).replace(/[^A-Za-z0-9._-]+/gu, "-"), dir: workspace.projectRoot, commit, title: title ?? ref,
    branch: (await git("symbolic-ref", "--quiet", "--short", "HEAD")).stdout.trim() || "aof-cloud",
    prepare: step.prepare, mcpServers, leftBehind: changed,
  };
}

const describeVms = (vms) => vms.map((vm) => `  ${vm.id}  ${vm.state}  ${vm.leased ? vm.leaseHolder : "not leased"}`).join("\n");

// Room for one more VM, or the reason there is none. A full pool makes room by destroying a stopped VM.
async function findRoom({ pool, records, log }) {
  const { vms, caps } = await pool.list();
  if (!caps?.maxVms || vms.length < caps.maxVms) return;
  if (!vms.some((vm) => vm.dormant)) refuse(`The pool is full (${vms.length} of ${caps.maxVms} VMs):\n${describeVms(vms)}`, "cloud-pool-full");
  const held = new Map((await records.list()).filter((record) => record.vm && !record.collectedAt).map((record) => [record.vm.id, record.run]));
  const own = vms.filter((vm) => vm.dormant && held.has(vm.id)).map((vm) => `${vm.id} (cloud run ${held.get(vm.id)}, not collected)`);
  // Which one it would destroy is the pool's choice, and a stopped VM may hold the only copy of a run's work.
  if (own.length) refuse(`The pool is full, and would make room by destroying a stopped VM. That could be ${own.join(" or ")}. Collect it first: aof cloud collect ${held.get(vms.find((vm) => vm.dormant && held.has(vm.id)).id)}`, "cloud-pool-full");
  log("The pool is full, so it will destroy the VM that has been stopped longest to make room.");
}

async function leaseVm({ pool, records, holder, vcpu, hours, waitMinutes, log, signal }) {
  const until = Date.now() + waitMinutes * 60_000;
  for (;;) {
    try {
      await findRoom({ pool, records, log });
      const leaseUntil = new Date(Date.now() + hours * 3_600_000).toISOString();
      return { vm: await pool.create({ holder, vcpu, hours }), leaseUntil };
    } catch (error) {
      if (error.code !== "cloud-pool-full" || Date.now() >= until) throw error;
      log(`${error.message.split("\n")[0]} Waiting for a VM.`);
      await sleep(Math.min(ASK_AGAIN_MS, Math.max(0, until - Date.now())), null, { signal });
    }
  }
}

async function startSupervisor({ machine, home, aofDir, payload }) {
  // The two secrets travel here, on stdin, and nowhere else.
  const result = await machine.call(`"$HOME/${HOME}/node/bin/node" '${aofDir}/packages/cloud/src/vm/launch.mjs'`, { input: JSON.stringify({ ...payload, home, runDir: `${home}/${HOME}/run/${payload.run}` }), timeoutMs: 15 * 60_000 });
  let answer = null;
  try { answer = JSON.parse(result.stdout.trim().split("\n").at(-1)); } catch { answer = null; /* reported below, in the machine's words */ }
  if (answer?.ok) {
    // It waits for this word. Without it nothing starts, so a set-up that is reported as failed has no work.
    // It waits five minutes. Whichever side makes the file first has decided, so one that gave up cannot be told.
    const told = await machine.call(`kill -0 ${Number(answer.pid)} && set -C && : > "$HOME/${HOME}/run/${payload.run}/go"`, { timeoutMs: 60_000 });
    if (told.code !== 0) throw Object.assign(commandError(`Setting up the VM failed at "start": ${said(told)}`, "cloud-setup-failed", 409), { detail: { step: "start" } });
    return;
  }
  const step = answer?.step ?? "supervisor";
  throw Object.assign(commandError(`Setting up the VM failed at "${step}": ${answer?.error ?? said(result)}`, "cloud-setup-failed", 409), { detail: { step } });
}

export async function startRun({ setting, pool, workRepository, records, aofSource, exec, workspace, input, log, pace }) {
  const { ref, hours = DEFAULT_HOURS, vcpu = 4, waitMinutes = 0 } = input;
  if (!(hours > 0 && hours <= MAX_HOURS)) refuse(`--hours must be more than 0 and at most ${MAX_HOURS}.`, "invalid-input");
  if (!(Number.isInteger(vcpu) && vcpu > 0)) refuse("--vcpu must be a whole number.", "invalid-input");
  if (!(waitMinutes >= 0)) refuse("--wait-for-vm must be a number of minutes.", "invalid-input");

  const project = await readProject({ workspace, ref, exec });
  const aof = { dir: aofSource, ...await aofCommit(aofSource, { exec }) };
  const claude = /\d+\.\d+\.\d+/u.exec((await exec(["claude", "--version"])).stdout)?.[0] ?? refuse("Claude Code is not installed here, so the version the VM needs is not known.", "cloud-no-claude");
  const token = await readToken(setting.claudeToken, { exec });
  const unfit = await workRepository.problems();
  if (unfit.length) refuse(`${workRepository.label} cannot take a run's work: ${unfit.join("; ")}.`, "cloud-work-repository");

  const running = (await pool.list()).vms.find((vm) => vm.leased && vm.leaseHolder?.startsWith(holderPrefix({ project: project.name, ref })));
  if (running) return { run: running.leaseHolder.split(":").at(-1), ref, existing: true, vm: { id: running.id, name: running.name } };

  const now = new Date();
  const run = newRunId(now);
  const holder = holderFor({ project: project.name, ref, run });
  let record = { run, ref, title: project.title, project: project.name, projectRoot: project.dir, branch: project.branch, base: project.commit, holder, workRepo: workRepository.label, startedAt: now.toISOString(), hours, state: "setting-up", pid: process.pid, vm: null, seen: {} };
  const remember = async (fields) => { record = await records.write({ ...record, ...fields }); };
  // Ctrl+C ends the command that is running, which fails the step and leads to the clean-up below.
  const interrupt = new AbortController();
  const onInterrupt = () => interrupt.abort();
  process.on("SIGINT", onInterrupt);
  try {
    await remember({});
    const key = createPushKey(`aof-cloud:${run}`);
    const hostKeys = await workRepository.hostKeys();
    await workRepository.addKey(run, key.publicKey);
    log("Creating a VM. This takes a minute or two.");
    const { vm, leaseUntil } = await leaseVm({ pool, records, holder, vcpu, hours: hours + KEEP_HOURS, waitMinutes, log, signal: interrupt.signal });
    await remember({ vm: { id: vm.id, name: vm.name } });

    const machine = openMachine({ ssh: setting.pool.ssh, vm, knownHosts: records.knownHosts(run), exec });
    const { home, aofDir, projectDir } = await prepareMachine({ machine, claudeVersion: claude, nodeVersion: process.versions.node, aof, project, log: (step) => { if (interrupt.signal.aborted) refuse("Interrupted.", "cloud-interrupted"); log(`Setting up: ${step}`); } });
    log("Setting up: claude-sign-in, first-push");
    await startSupervisor({ machine, home, aofDir, payload: { run, ref, project: project.name, projectDir, remote: workRepository.vmUrl, hostKeys, base: project.commit, hours, leaseUntil, keepAwake: setting.pool.keepAwake, token, pushKey: key.privateKey, pace } });
    await remember({ state: "started" });
    return { run, ref, existing: false, vm: record.vm, until: new Date(Date.now() + hours * 3_600_000).toISOString(), commit: project.commit, aof: aof.commit, leftBehind: project.leftBehind };
  } catch (error) {
    const problem = interrupt.signal.aborted ? "Interrupted." : error.message;
    const left = await abandonSetup({ pool, workRepository, record });
    await remember({ state: "failed", reason: problem, step: error.detail?.step ?? null, endedAt: new Date().toISOString() });
    throw Object.assign(commandError(`${problem}\nNo work was started. ${left.length ? `Still to clean up: ${left.join("; ")}.` : "The VM and the push key are gone."}`, error.code ?? "cloud-setup-failed", 409), { detail: { run, result: "failed", step: error.detail?.step ?? null } });
  } finally { process.off("SIGINT", onInterrupt); }
}

// Setup failed, so the VM holds no work. A create that failed may still have left one, known only by its holder.
async function abandonSetup({ pool, workRepository, record }) {
  const left = [];
  try {
    const id = record.vm?.id ?? (await pool.heldBy(record.holder))?.id;
    if (id) await pool.release({ id, holder: record.holder });
  } catch (error) { left.push(`a VM held by ${record.holder} (${error.message})`); }
  try { await workRepository.removeKeysOf(record.run); } catch (error) { left.push(`the push key of ${record.run} (${error.message})`); }
  return left;
}
