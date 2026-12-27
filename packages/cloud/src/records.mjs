// What this machine remembers about its cloud runs: names, times and commits, never a secret. The work
// repository knows the rest, so a lost record costs convenience and not work.
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";

const RUN = /^[A-Za-z0-9-]+$/u;

export function createRecords(cloudRoot) {
  const dir = path.join(cloudRoot, "runs");
  const unknown = (run) => { throw commandError(`This machine started no cloud run "${run}". \`aof cloud status\` lists the ones it did.`, "cloud-run-unknown", 404); };
  const fileOf = (run) => (RUN.test(run ?? "") ? path.join(dir, `${run}.json`) : unknown(run));
  async function read(run) {
    try { return JSON.parse(await readFile(fileOf(run), "utf8")); } catch (error) { if (error.code === "ENOENT") unknown(run); throw error; }
  }
  return Object.freeze({
    read,
    knownHosts: (run) => fileOf(run).replace(/json$/u, "known_hosts"),
    async write(record) {
      await mkdir(dir, { recursive: true });
      const file = fileOf(record.run);
      await writeFile(`${file}.${process.pid}`, `${JSON.stringify(record, null, 2)}\n`);
      await rename(`${file}.${process.pid}`, file);
      return record;
    },
    async list() {
      const names = await readdir(dir).catch((error) => { if (error.code === "ENOENT") return []; throw error; });
      const records = await Promise.all(names.filter((name) => name.endsWith(".json")).map((name) => read(name.slice(0, -5))));
      return records.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    },
  });
}
