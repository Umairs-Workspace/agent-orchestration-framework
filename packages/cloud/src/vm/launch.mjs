// Started over SSH with the run on stdin. It hands that, secrets included, to a supervisor that outlives
// the connection, waits until the supervisor has proved it can work, and prints its answer.
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function launch(payload, { env = process.env } = {}) {
  const { runDir } = JSON.parse(payload);
  mkdirSync(path.join(runDir, "log"), { recursive: true });
  const out = openSync(path.join(runDir, "log", "supervisor.txt"), "a");
  // The run's folder is there for whoever asks this machine whether that run is still looked after.
  const child = spawn(process.execPath, [fileURLToPath(new URL("./supervisor.mjs", import.meta.url)), runDir], { detached: true, cwd: runDir, env, stdio: ["pipe", out, out, "ipc"] });
  closeSync(out);
  child.stdin.end(payload);
  const answer = await new Promise((resolve) => {
    child.once("message", resolve);
    child.once("exit", (code) => resolve({ ok: false, step: "supervisor", error: `it ended at once (exit ${code})` }));
  });
  if (child.connected) child.disconnect();
  child.unref();
  return answer;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  process.stdout.write(`${JSON.stringify(await launch(Buffer.concat(chunks)))}\n`);
}
