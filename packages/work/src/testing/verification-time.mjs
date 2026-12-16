import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { writeText } from "@aof/foundation/fs";
import { commandError } from "@aof/contracts/error";

// Each request owns a file. A killed caller leaves an open attempt. Summing
// worker durations would charge concurrent calls twice and miss idle gaps.
export async function beginVerification({ dir, ref, minutes, kind, requestedAt = Date.now(),
  now = Date.now, monotonic = () => performance.now() }) {
  if (!Number.isFinite(minutes) || minutes <= 0) throw commandError(
    "work.test.verificationMinutes must be a positive number.", "invalid-verification-budget", 409);
  const start = monotonic();
  const entered = now();
  const folder = path.join(dir, "verification", encodeURIComponent(ref));
  await mkdir(folder, { recursive: true });
  const id = randomUUID() + ".json";
  const file = path.join(folder, id);
  const attempt = { ref, kind, requestedAt, entered };
  await writeText(file, JSON.stringify(attempt));
  const previous = [];
  for (const name of await readdir(folder)) {
    if (name === id || !name.endsWith(".json")) continue;
    const row = JSON.parse(await readFile(path.join(folder, name), "utf8"));
    if (row.ref !== ref || !Number.isFinite(row.requestedAt)) throw Error("Invalid verification history for " + ref);
    previous.push(row);
  }
  const first = Math.min(requestedAt, ...previous.map(row => row.requestedAt));
  const targetMs = minutes * 60_000;
  const time = () => Math.max(now(), entered + Math.round(monotonic() - start));
  const remaining = () => Math.max(0, targetMs - (time() - first));
  return {
    remaining, targetMs,
    async finish({ complete, runMs = 0, startedAt = entered, result }) {
      const ended = time();
      const elapsedMs = ended - first;
      const timing = {
        first, elapsedMs, targetMs, remainingMs: Math.max(0, targetMs - elapsedMs), overrun: elapsedMs > targetMs,
        previousMs: requestedAt - first, attempts: previous.length + 1,
        unfinished: previous.filter(row => !row.complete).length + Number(!complete),
        setupMs: Math.max(0, startedAt - requestedAt), runMs,
        reportingMs: Math.max(0, ended - startedAt - runMs),
        complete, result,
      };
      await writeText(file, JSON.stringify({ ...attempt, ...timing, ended }));
      return timing;
    },
  };
}

export function verificationLine(timing) {
  if (!timing) return "";
  const phases = ["previousMs", "setupMs", "runMs", "reportingMs"];
  const longest = phases.reduce((a, b) => timing[b] > timing[a] ? b : a);
  return "\nVerification " + timing.elapsedMs + " ms across " + timing.attempts + " requests, " +
    timing.unfinished + " unfinished, " + timing.remainingMs + " ms remaining" +
    (timing.overrun ? ". Over target. Largest interval " + longest + " (" + timing[longest] + " ms)" : "");
}
