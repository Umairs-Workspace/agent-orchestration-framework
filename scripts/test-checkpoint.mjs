// One immutable inventory and a compact atomic progress file per attempt. Never
// infer passes from log text after a crash. A packed unit commits as a whole.
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export function publishJson(file, value) {
  const target = path.resolve(file);
  mkdirSync(path.dirname(target), { recursive: true });
  const temp = target + "." + randomUUID() + ".tmp";
  writeFileSync(temp, JSON.stringify(value), { flag: "wx" });
  renameSync(temp, target);
}

function describe(unit) {
  return unit.lanes ? { lane: unit.key } : {
    files: (unit.files ?? [unit]).map(({ key, positions }) => ({ key, positions })),
  };
}

export function readResume(filesPath) {
  if (filesPath == null) return null;
  try {
    return JSON.parse(readFileSync(filesPath + ".resume", "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

// Rebuild the original groups from the current registry. Never execute argv,
// environment or absolute paths from a checkpoint. Timings can change between
// attempts, so freshly packed group names do not identify a unit.
export function resumeUnits(resume, registered, lanes, independent, relative) {
  const byName = new Map([...registered].map(([file, positions]) => [relative(file), { file, positions }]));
  const laneByName = new Map(lanes.map(unit => [unit.key, unit]));
  const todo = [];
  const visited = new Map();
  const mismatch = () => { throw new Error("Resume inventory does not match the registered cases and lanes"); };
  if (laneByName.size !== lanes.length) mismatch();
  for (const [index, group] of resume.inventory.entries()) {
    const due = resume.states[index] !== "p";
    if (group.lane != null) {
      const unit = laneByName.get(group.lane);
      if (!unit || !laneByName.delete(group.lane)) mismatch();
      if (due) todo.push(unit);
      continue;
    }
    const files = group.files.map(({ key, positions }) => {
      const entry = byName.get(key);
      if (!entry || !positions.length) mismatch();
      if (!independent.has(entry.file) && (entry.positions.length !== positions.length ||
          entry.positions.some((p, i) => positions[i] !== p))) mismatch();
      const seen = visited.get(key) ?? new Set();
      for (const p of positions) {
        if (seen.has(p) || !entry.positions.includes(p)) mismatch();
        seen.add(p);
      }
      visited.set(key, seen);
      return { file: entry.file, key, positions };
    });
    if (!files.length) mismatch();
    if (due) todo.push(files.length === 1 ? files[0] : {
      key: "packed " + files.length + " files from " + files[0].key, packed: true, files,
      positions: files.flatMap(entry => entry.positions),
    });
  }
  if (laneByName.size || [...byName].some(([key, entry]) => visited.get(key)?.size !== entry.positions.length)) mismatch();
  return todo;
}

export function startCheckpoint(report, plan, { total, logs, resume = null, strict = false }) {
  if (!report) return null;
  const inventory = resume?.inventory ?? plan.map(describe);
  const states = inventory.map((_, i) => resume?.states[i] === "p" ? "p" : "n");
  const slots = new Map();
  for (const [i, state] of states.entries()) {
    if (state === "p") continue;
    const unit = plan[slots.size];
    if (!unit || JSON.stringify(describe(unit)) !== JSON.stringify(inventory[i])) throw new Error("Unexpected resume unit");
    slots.set(unit, i);
  }
  if (slots.size !== plan.length) throw new Error("Unexpected checkpoint inventory");
  const checkpoint = { version: 1, attempt: randomUUID(), total, logs, inventory };
  const digest = createHash("sha256").update(JSON.stringify(checkpoint)).digest("hex");
  function save() {
    const progress = states.join("");
    const checksum = createHash("sha256").update(digest + progress).digest("hex");
    publishJson(report + ".progress", { progress, checksum });
  }
  save();
  publishJson(report, { checkpoint, stopped: true });
  return {
    checkpoint,
    begin(unit) {
      states[slots.get(unit)] = "i";
      save();
    },
    finish(result, retry) {
      const state = result.notFinished ? "i"
        : result.ok && !(retry && strict) ? "p"
        : retry ? "f" : "r";
      states[slots.get(result.unit)] = state;
      save();
    },
  };
}
