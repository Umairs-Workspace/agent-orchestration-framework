import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { readCloudSetting } from "../src/settings.mjs";
import { poolCommands, scratch } from "./support/fixtures.mjs";

const good = () => ({ workRepo: "someone/cloud-work", claudeToken: ["print-token"], pool: poolCommands("/pool.json") });
async function configured(t, value) {
  const file = path.join(await scratch(t), "aof.config.json");
  await writeFile(file, typeof value === "string" ? value : JSON.stringify(value));
  return file;
}

test("the machine's config declares the pool, the work repository and the token command", async (t) => {
  const setting = await readCloudSetting(await configured(t, { cloud: good() }));
  assert.equal(setting.workRepo, "someone/cloud-work");
  assert.deepEqual(setting.claudeToken, ["print-token"]);
  assert.equal(setting.pool.ssh.at(-1), "ubuntu@{name}");
});

test("a machine that declares nothing is told what to add, and where", async (t) => {
  const file = await configured(t, { name: "x" });
  for (const target of [file, path.join(path.dirname(file), "absent.json")]) {
    await assert.rejects(readCloudSetting(target), (error) => error.code === "cloud-not-configured" && error.message.includes(target));
  }
});

test("a torn file or a wrong value is refused by name", async (t) => {
  const wrong = async (edit) => { const cloud = good(); edit(cloud); return configured(t, { cloud }); };
  const cases = [
    ["{", /valid JSON/u],
    [await wrong((cloud) => { delete cloud.pool.list; }), /cloud\.pool\.list/u],
    [await wrong((cloud) => { cloud.pool.create = "yarn vm create"; }), /cloud\.pool\.create/u],
    [await wrong((cloud) => { cloud.pool.destroy = ["vm", "destroy", "-Holder", "{holder}"]; }), /\{id\}/u],
    [await wrong((cloud) => { cloud.pool.create = ["vm", "create"]; }), /\{holder\}/u],
    [await wrong((cloud) => { cloud.pool.destroy.push("-Force"); }), /force/iu],
    [await wrong((cloud) => { cloud.pool.ssh = "ubuntu@somewhere"; }), /cloud\.pool\.ssh/u],
    [await wrong((cloud) => { cloud.claudeToken = "sk-ant-oat01-secret"; }), /claudeToken/u],
    [await wrong((cloud) => { cloud.workRepo = "not a repo"; }), /workRepo/u],
  ];
  for (const [value, message] of cases) {
    const file = value.startsWith("/") ? value : await configured(t, value);
    await assert.rejects(readCloudSetting(file), (error) => error.code === "cloud-config-invalid" && message.test(error.message) && !error.message.includes("sk-ant"));
  }
});

test("a project's own cloud key is never read", async (t) => {
  const dir = await scratch(t);
  await mkdir(path.join(dir, ".aof"));
  await writeFile(path.join(dir, ".aof", "aof.config.json"), JSON.stringify({ cloud: good() }));
  const { createCloudCommands } = await import("../src/commands.mjs");
  const check = createCloudCommands({ configPath: path.join(dir, "machine.json"), cloudRoot: dir }).find((command) => command.id === "cloud:vm-check");
  await assert.rejects(check.run({}, { workspace: { projectRoot: dir } }), { code: "cloud-not-configured" });
});
