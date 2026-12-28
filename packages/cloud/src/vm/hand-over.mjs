// Asked over SSH what this VM still has. The operator's machine destroys a VM only on this answer, so it is
// read here, from the processes and the repository, and not from what a log branch says about them.
// Usage: hand-over.mjs <run dir> <project dir>, with { run, ref, base, token } on stdin. Without a token it only looks.
import { execFile } from "node:child_process";
import { readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSaver } from "./save.mjs";

const ps = (which) => new Promise((resolve) => { execFile("ps", ["-ww", "-o", "command=", ...which], { maxBuffer: 64 * 1024 * 1024 }, (error, stdout = "") => resolve(stdout.split("\n").filter(Boolean))); });
const everything = async () => {
  const lines = await ps(["-A"]);
  // This process is always one of them. An empty list means that nobody looked, not that nothing runs.
  if (lines.length === 0) throw new Error("the processes on this machine could not be listed");
  return lines;
};

// One at a time: a hand-over whose connection was cut carries on here.
async function alone(runDir, action) {
  const lock = path.join(runDir, "hand-over.pid");
  const take = () => writeFile(lock, String(process.pid), { flag: "wx" });
  await take().catch(async (error) => {
    if (error.code !== "EEXIST") throw error;
    const holder = (await readFile(lock, "utf8")).trim();
    if (/^\d+$/u.test(holder) && (await ps(["-p", holder])).some((line) => line.includes("hand-over.mjs"))) throw new Error("an earlier hand-over is still at work there");
    await rm(lock, { force: true });
    await take();
  });
  try { return await action(); } finally { await rm(lock, { force: true }); }
}

// → { projectDir, going, status } and, when asked for the work: { heads, unsaved, secret }.
export async function handOver(runDir, projectDir, { run, ref, base, token = null }) {
  const status = await readFile(path.join(runDir, "log", "status.json"), "utf8").then(JSON.parse).catch(() => null);
  const processes = await everything();
  const supervised = processes.some((line) => line.endsWith(`supervisor.mjs ${runDir}`));
  const going = supervised && status?.state !== "ended";
  const answer = { projectDir, going, status };
  if (token == null || going) return answer;
  return alone(runDir, async () => {
    const saver = createSaver({ projectDir, run, remote: null, token, base });
    // A supervisor that is still there has saved everything it could, and two savers would get in each other's way.
    if (supervised) return { ...answer, heads: await saver.heads(), unsaved: status.work.unsaved };
    // A loop outlives a supervisor that was killed, and would go on changing the work under the last save. Its number
    // may belong to another process since a restart, so what it is comes first.
    const known = Number.isInteger(status?.job) && (await ps(["-p", String(status.job)])).some((line) => line.includes("work start"));
    if (known) process.kill(-status.job, "SIGKILL");
    const { unsaved, secret } = await saver.save({ send: false });
    // Without its number, it is not for this script to guess which process to end.
    if (!known && processes.some((line) => line.includes(`work start ${ref} --autonomous`))) unsaved.push(`The loop still runs, with nobody looking after it. End \`aof work start ${ref}\``);
    return { ...answer, heads: await saver.heads(), unsaved, secret };
  });
}

if (await realpath(process.argv[1]).catch(() => null) === fileURLToPath(import.meta.url)) {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const [runDir, projectDir] = process.argv.slice(2);
  const answer = await handOver(runDir, projectDir, JSON.parse(Buffer.concat(chunks))).catch((error) => { process.stderr.write(`${error.message}\n`); process.exit(1); });
  process.stdout.write(`${JSON.stringify(answer)}\n`);
}
