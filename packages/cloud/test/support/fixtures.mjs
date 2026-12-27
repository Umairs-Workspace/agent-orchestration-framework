import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const program = fileURLToPath(new URL("./scripted-pool.mjs", import.meta.url));

export async function scratch(t, prefix = "aof-cloud-") {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

export const poolCommands = (stateFile) => ({
  create: [process.execPath, program, stateFile, "create", "-Holder", "{holder}", "-Vcpu", "{vcpu}", "-Hours", "{hours}"],
  list: [process.execPath, program, stateFile, "list"],
  destroy: [process.execPath, program, stateFile, "destroy", "{id}", "-Holder", "{holder}"],
  ssh: "ubuntu@{name}",
  keepAwake: ["runner-hold", "{minutes}m"],
});

export async function scriptedPool(t, state = {}) {
  const dir = await scratch(t);
  const file = path.join(dir, "pool.json");
  await writeFile(file, JSON.stringify(state));
  return { dir, commands: poolCommands(file), state: async () => JSON.parse(await readFile(file, "utf8")) };
}

export const vm = (fields = {}) => ({ id: "aaaaaa", name: "test-vm-aaaaaa", state: "running", leased: true, leaseHolder: "someone", leaseUntil: "2099-01-01T00:00:00Z", dormant: false, ...fields });
