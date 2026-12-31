// What this machine remembers about its cloud runs: names, times and commits, never a secret. The work
// repository knows the rest, so a lost record costs convenience and not work.
import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";

const RUN = /^[A-Za-z0-9-]+$/u;

export function newRunId(now) {
  const two = (value) => String(value).padStart(2, "0");
  return `${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}-${randomBytes(2).toString("hex")}`;
}

export const isRunning = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };

// Where a run is. The first records did not say, and all of those are on a pool VM.
export const placeOf = (record) => record.where ?? "vm";
// A start in Claude's cloud that ended before `claude` was given the terminal.
export const wasCutShort = (record) => placeOf(record) === "claude" && record.state === "starting" && !isRunning(record.pid);
// May this run hold work that nobody has collected? A start that failed and left nothing behind does not.
const isOpen = (record) => !record.collectedAt && !(record.state === "failed" && record.leftNothing === true) && !wasCutShort(record);

export function createRecords(cloudRoot) {
  const dir = path.join(cloudRoot, "runs");
  const unknown = (run) => { throw commandError(`This machine started no cloud run "${run}". \`aof cloud status\` lists the ones it did.`, "cloud-run-unknown", 404); };
  const fileOf = (run) => (RUN.test(run ?? "") ? path.join(dir, `${run}.json`) : unknown(run));
  async function read(run) {
    try { return JSON.parse(await readFile(fileOf(run), "utf8")); } catch (error) { if (error.code === "ENOENT") unknown(run); throw error; }
  }
  async function write(record) {
    await mkdir(dir, { recursive: true });
    const file = fileOf(record.run);
    await writeFile(`${file}.${process.pid}`, `${JSON.stringify(record, null, 2)}\n`);
    await rename(`${file}.${process.pid}`, file);
    return record;
  }
  return Object.freeze({
    read,
    write,
    // Another terminal may have written to it since it was read, so only these fields change.
    update: async (run, fields) => write({ ...await read(run), ...fields }),
    knownHosts: (run) => fileOf(run).replace(/json$/u, "known_hosts"),
    async list() {
      const names = await readdir(dir).catch((error) => { if (error.code === "ENOENT") return []; throw error; });
      const records = await Promise.all(names.filter((name) => name.endsWith(".json")).map((name) => read(name.slice(0, -5))));
      return records.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    },
    // The newest open run of an item, from this folder or from another checkout of the same GitHub repository.
    async openRunOf({ dir: projectRoot, repo }, ref, { where = null } = {}) {
      const isSame = (record) => record.ref === ref && (record.projectRoot === projectRoot || (repo != null && record.repo === repo));
      return (await this.list()).filter((record) => isSame(record) && isOpen(record) && (where == null || placeOf(record) === where)).at(-1) ?? null;
    },
  });
}
