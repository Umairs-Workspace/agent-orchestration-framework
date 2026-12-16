// node scripts/benchmark-verification.mjs --samples 3 [--contended]
// A fixed subset, never an acceptance run. --quick exercises the report once.
// Run in a prepared checkout. The interval starts before the pool and harness
// load and ends when the verdict is assembled. Dependency installation is external.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const now = () => performance.now();
const start = now();
const { values } = parseArgs({ options: {
  samples: { type: "string", default: "3" }, contended: { type: "boolean" }, quick: { type: "boolean" },
} });
if (!/^(?:[1-9]|10)$/u.test(values.samples)) throw Error("--samples must be a whole number from 1 to 10");
const rounds = values.quick ? 1 : Number(values.samples);
const widths = values.quick ? [2] : [2, 4, 8];
const { runPool } = await import("./test-sharded-pool.mjs");
const { nativeArgs } = await import("./test-harness.mjs");
const repo = fileURLToPath(new URL("..", import.meta.url));
const host = {
  platform: process.platform, release: os.release(), arch: process.arch, node: process.version,
  cpu: os.cpus()[0]?.model, logicalCpus: os.availableParallelism(), memoryBytes: os.totalmem(),
  loadAtStart: os.loadavg(), contended: values.contended === true,
};

function shard(kind, file, positions) {
  return { key: file + ":" + positions.join(","), kind, positions, expected: positions.length,
    args: ["scripts/test-shard.mjs", file, positions.join(",")] };
}
function native(file, minimum) {
  return { key: file, kind: "native", native: { minimum }, positions: [0], expected: minimum, args: nativeArgs(file) };
}
const cli = "test/arch/command/acd-cli-entry-executes.test.mjs";
const plan = [
  { key: "work-memory", kind: "integration", lanes: true, positions: [], expected: 3,
    args: ["test/integration/cli.mjs", "work-memory"], env: { AOF_IN_PROCESS_INTEGRATION: "1" } },
  shard("process", cli, [0]),
  shard("process", cli, [2]),
  native("packages/work/test/commands.test.mjs", 3),
  native("packages/work/test/grade-command.test.mjs", 2),
  native("packages/work/test/mutations.test.mjs", 1),
  shard("pure", "test/grade/grade-green-is-evidence.test.mjs", [0, 1, 2, 3]),
  shard("pure", "test/grade/grade-skipped-is-not-evidence.test.mjs", [0, 1, 2, 3]),
];
const inventory = plan.map(({ key, kind, expected }) => ({ key, kind, expected }));
const ms = value => Math.round(value * 10) / 10;
const timeout = 120_000;
let cancelled = false;
const stop = new EventEmitter();
function cancel() { cancelled = true; stop.emit("end"); }
process.once("SIGINT", cancel);
process.once("SIGTERM", cancel);

// Keep per-worker queue waits and concurrent occupancy distinct from elapsed
// phases. Summing waits with run time would double-count concurrent activity.
async function measure(units, jobs, limit = timeout) {
  const requested = now();
  const temp = mkdtempSync(path.join(os.tmpdir(), "aof-verify-benchmark-"));
  const launches = [];
  const settled = [];
  let firstFailure = null;
  const ready = now();
  try {
    const pool = await runPool(units, {
      jobs, now, stdin: stop, unitTimeoutMs: limit, budgetMs: 180_000,
      spawnUnit(unit, label) {
        const home = mkdtempSync(path.join(temp, "home-"));
        const env = { ...process.env, ...unit.env, AOF_GLOBAL_HOME: home, AOF_TEST_CLAUDE_HOME: home };
        delete env.AOF_TEST_CLI_BUNDLE;
        const before = now();
        const child = spawn(process.execPath, unit.args, { cwd: repo, windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"] });
        launches.push({ key: unit.key, retry: label.startsWith("retry-"), atMs: ms(before - ready), spawnMs: ms(now() - before) });
        return { child };
      },
      checkpoint: {
        begin() {},
        finish(result, retry) {
          const { unit, output, notFinished, failed, seconds } = result;
          const names = [...output.matchAll(/^ok (?:\d+ )?- (.*)$/gmu)].map(match => match[1]);
          const complete = !notFinished && names.length === unit.expected;
          const passed = result.ok && complete;
          if (!notFinished && !passed && !firstFailure) {
            firstFailure = { atMs: ms(now() - requested), key: unit.key,
              detail: failed[0] ?? "Expected " + unit.expected + " passes, saw " + names.length };
          }
          settled.push({ key: unit.key, retry, passed, complete, workerMs: ms(seconds * 1000),
            cases: names.length, names });
        },
      },
    });
    const drained = now();
    const first = settled.filter(row => !row.retry);
    const retries = settled.filter(row => row.retry);
    const retryStart = launches.find(row => row.retry)?.atMs;
    const workerMs = rows => ms(rows.reduce((sum, row) => sum + row.workerMs, 0));
    const incomplete = pool.stopped || pool.notFinished.length > 0 || first.length !== units.length ||
      first.some(row => !row.complete);
    const fingerprint = createHash("sha256").update(JSON.stringify(first
      .map(row => [row.key, row.names]).sort(([a], [b]) => a.localeCompare(b)))).digest("hex");
    const report = {
      jobs, status: incomplete ? "incomplete" : first.every(row => row.passed) ? "passed" : "failed",
      fingerprint, firstFailure, cases: first.reduce((sum, row) => sum + row.cases, 0),
      stoppedBy: pool.stoppedBy, interrupted: pool.notFinished, notStarted: pool.notStarted,
      setupMs: ms(ready - requested), lastQueueStartMs: Math.max(0, ...launches.filter(l => !l.retry).map(l => l.atMs)),
      initialPoolMs: retryStart ?? ms(drained - ready), retryWallMs: retryStart == null ? 0 : ms(drained - ready - retryStart),
      workerMs: workerMs(settled), retryWorkerMs: workerMs(retries), launches,
      results: settled.map(({ names, ...row }) => row),
    };
    rmSync(temp, { recursive: true, force: true });
    const verdict = now();
    return { ...report, reportingAndCleanupMs: ms(verdict - drained), wallMs: ms(verdict - requested) };
  } catch (error) {
    rmSync(temp, { recursive: true, force: true });
    throw error;
  }
}

// Exercise the real assertion reporter, isolated retry and interrupted worker
// separately. None of these deliberate events enter successful latency samples.
async function probe() {
  const temp = mkdtempSync(path.join(os.tmpdir(), "aof-verification-fault-"));
  try {
    const file = path.join(temp, "planted.test.mjs");
    writeFileSync(file, 'export const tests = [{name:"planted regression", run(){ throw Error("benchmark fault"); }}];\n');
    const red = await measure([{ ...shard("probe", file, [0]), key: "forced failure" }], 1, 15_000);
    if (cancelled) return null;
    const stopped = await measure([{ key: "forced interruption", lanes: true, expected: 1,
      args: ["-e", "setInterval(() => {}, 60000)"] }], 1, 100);
    return { firstFailure: red.firstFailure, retryWallMs: red.retryWallMs, interrupted: stopped.interrupted,
      confirmed: red.firstFailure?.detail === "planted regression" && red.results.length === 2 &&
        stopped.status === "incomplete" && stopped.interrupted.length === 1 };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

const setupMs = ms(now() - start);
const attempts = [];
for (let round = 0; round < rounds && !cancelled; round++) {
  // Rotate the first width so one worker count does not always pay first use.
  for (let i = 0; i < widths.length && !cancelled; i++) {
    const jobs = widths[(i + round) % widths.length];
    const result = await measure(plan, jobs);
    attempts.push({ round: round + 1, load: os.loadavg(), ...result });
    console.error(jobs + " workers, round " + (round + 1) + ": " + result.status +
      " (" + result.wallMs + " ms wall, " + result.workerMs + " ms workers)");
  }
}
const probeResult = cancelled ? null : await probe();
const sameInventory = new Set(attempts.map(row => row.fingerprint)).size === 1;
const summary = widths.map(jobs => {
  const trials = attempts.filter(row => row.jobs === jobs);
  const passed = trials.filter(row => row.status === "passed");
  const percentile = (field, p) => passed.map(row => row[field]).sort((a, b) => a - b)[Math.ceil(p * passed.length) - 1] ?? null;
  return { jobs, samples: passed.length, attempts: trials.length,
    wallP50Ms: percentile("wallMs", 0.5), wallP95Ms: percentile("wallMs", 0.95),
    workerP50Ms: percentile("workerMs", 0.5), workerP95Ms: percentile("workerMs", 0.95),
    incomplete: trials.filter(row => row.status === "incomplete").length,
    interruptions: trials.reduce((count, row) => count + row.interrupted.length, 0),
    overTwoMinutes: trials.filter(row => row.wallMs > 120_000).length };
});
const complete = !cancelled && sameInventory && probeResult?.confirmed === true &&
  summary.every(group => group.samples === rounds);
console.log(JSON.stringify({
  scope: "Prepared checkout subset. Nearest-rank percentiles of clean trials. No full-gate estimate.",
  host, inventory, setupMs, attempts, summary, sameInventory, probe: probeResult,
  complete, cancelled, experimentMs: ms(now() - start),
}, null, 2));
if (!complete) process.exitCode = 1;
