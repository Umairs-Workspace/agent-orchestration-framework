// Scheduling hints only. The flat file remains CI's {file: {seconds, cases}}
// interface. Its companion keeps observations separated by execution environment.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const MONTH = 30 * 24 * 60 * 60 * 1000;
const valid = value => Number.isFinite(value?.seconds) && value.seconds >= 0 &&
  Number.isSafeInteger(value.cases) && value.cases >= 0;

export function timingEnvironment(jobs) {
  return [process.platform, process.arch, os.cpus()[0]?.model, os.availableParallelism(),
    "node" + process.versions.node.split(".")[0], process.env.CI ? "ci" : "local", "jobs" + jobs].join("/");
}

function readObject(target) {
  try {
    const data = JSON.parse(readFileSync(target, "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("Invalid timings: " + target);
    return Object.assign(Object.create(null), data);
  } catch (error) {
    if (error.code === "ENOENT") return Object.create(null);
    throw error;
  }
}

function publish(target, data) {
  const temp = target + "." + randomUUID() + ".tmp";
  try {
    writeFileSync(temp, JSON.stringify(data), { flag: "wx", flush: true });
    renameSync(temp, target);
  } finally { remove(temp); }
}

function remove(file) {
  try { unlinkSync(file); } catch (error) { if (error.code !== "ENOENT") throw error; }
}

function alive(marker) {
  const pid = Number(marker.split("-")[0]);
  if (!Number.isSafeInteger(pid) || pid < 1) return true;
  try { process.kill(pid, 0); return true; } catch (error) { return error.code !== "ESRCH"; }
}

// A per-target process lock makes the read/merge/rename transaction exclusive.
// A killed writer's unique marker is safe to unlink even if a successor has begun.
function lock(target) {
  const dir = target + ".lock";
  const owner = path.join(dir, process.pid + "-" + randomUUID());
  const deadline = performance.now() + 5000;
  for (;;) {
    try {
      mkdirSync(dir);
      writeFileSync(owner, "");
      return () => { remove(owner); rmdirSync(dir); };
    } catch (error) {
      if (error.code !== "EEXIST" || performance.now() > deadline) throw error;
      try {
        const entries = readdirSync(dir);
        if (entries.length === 1 && !alive(entries[0])) {
          unlinkSync(path.join(dir, entries[0]));
          rmdirSync(dir);
        } else if (!entries.length && Date.now() - statSync(dir).mtimeMs > 1000) rmdirSync(dir);
      } catch (race) {
        if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(race.code)) throw race;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
}

// Only overlapping sharded runs on this host signal contention automatically.
// An explicit --contended also covers unrelated loads outside this runner.
export function trackContention(target) {
  const directory = target + ".active";
  mkdirSync(directory, { recursive: true });
  const id = process.pid + "-" + randomUUID();
  const marker = path.join(directory, id);
  const overlap = () => readdirSync(directory).some(name => {
    if (name === id) return false;
    if (alive(name)) return true;
    remove(path.join(directory, name));
    return false;
  });
  writeFileSync(marker, "");
  const atStart = overlap();
  return () => {
    try { return atStart || overlap(); } finally { remove(marker); }
  };
}

// Unknown-age flat entries from older runners stay useful as fallback estimates.
// A measurement made on another host or worker count is never a warm observation.
export function readTimings(target, environment) {
  const flat = readObject(target);
  const history = readObject(target + ".history.json");
  const estimates = Object.create(null);
  for (const [key, value] of Object.entries(flat)) {
    if (!history[key] && valid(value)) estimates[key] = value;
  }
  for (const [key, profiles] of Object.entries(history)) {
    const estimate = profiles?.[environment]?.estimate ?? profiles?.legacy;
    if (valid(estimate)) estimates[key] = estimate;
  }
  return estimates;
}

export function timingState(prior, cases, now) {
  if (!valid(prior)) return "cold";
  if (prior.cases !== cases || !Number.isFinite(prior.at) || prior.at > now || now - prior.at > MONTH) return "stale";
  return "warm";
}

// Capture a killed or partial file without learning its truncated duration. Packed
// units may never have printed a line for one of their files. Do not invent a time.
export function timingSamples(perFile, expected, results, notFinished, contended) {
  const incomplete = new Set(notFinished);
  const failed = new Set();
  for (const result of results) if (!result.ok && !result.notFinished) {
    for (const file of result.unit.files ?? [result.unit]) failed.add(file.key);
  }
  const keys = new Set([...Object.keys(perFile), ...incomplete, ...failed]);
  return Object.fromEntries([...keys].map(key => {
    const value = perFile[key] ?? { cases: 0, seconds: null };
    const interrupted = incomplete.has(key) || value.cases !== expected.get(key);
    return [key, { ...value, interrupted, contended, failed: failed.has(key) }];
  }));
}

export function mergeTimings(target, environment, samples, at = Date.now()) {
  mkdirSync(path.dirname(target), { recursive: true });
  const release = lock(target);
  try {
    const flat = readObject(target);
    const history = readObject(target + ".history.json");
    for (const [key, sample] of Object.entries(samples)) {
      if (!valid(sample) && !(sample.interrupted && sample.seconds === null)) throw Error("Invalid timing: " + key);
      const profiles = history[key] ??= Object.create(null);
      if (!Object.keys(profiles).length && valid(flat[key])) profiles.legacy = flat[key];
      const profile = profiles[environment] ??= {};
      const state = timingState(profile.estimate ?? profiles.legacy, sample.cases, at);
      const bucket = sample.interrupted ? "interrupted" : sample.failed ? "failed" : sample.contended ? "contended" : state;
      const observation = { ...sample, at, state };
      if (!(profile[bucket]?.at > at)) profile[bucket] = observation;
      if (!sample.failed && !sample.interrupted && !sample.contended && !(profile.estimate?.at > at)) {
        profile.estimate = observation;
        flat[key] = { seconds: sample.seconds, cases: sample.cases };
      }
    }
    publish(target + ".history.json", history);
    publish(target, flat);
  } finally { release(); }
}

export function remainingBudget(budgetMs, elapsedMs) {
  if (budgetMs == null) return null;
  if (!Number.isFinite(budgetMs) || budgetMs < 0) throw Error("--budget-min must be a non-negative number");
  return Math.max(0, Math.floor(budgetMs - elapsedMs));
}

// The checkpoint sees each worker completion once, including failed and interrupted retries.
export function observeProgress(progress, elapsedSeconds, onFirstFailure = () => {}) {
  const stats = { summedSeconds: 0, retrySeconds: 0, firstFailure: null };
  return {
    stats,
    begin(unit) { progress?.begin(unit); },
    finish(result, retry) {
      stats.summedSeconds += result.seconds;
      if (retry) stats.retrySeconds += result.seconds;
      if (!result.ok && !result.notFinished && !stats.firstFailure) {
        stats.firstFailure = { seconds: elapsedSeconds(), unit: result.unit.key, cases: result.failed };
        onFirstFailure(stats.firstFailure);
      }
      progress?.finish(result, retry);
    },
  };
}
