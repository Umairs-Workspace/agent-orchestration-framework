import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { createCloudCommands } from "../src/commands.mjs";
import { exec } from "../src/exec.mjs";
import { scriptedPool } from "./support/fixtures.mjs";

const TOKEN = "dummy-token-for-tests-only";

async function machine(t, { pool = {}, edit = () => {} } = {}) {
  const scripted = await scriptedPool(t, pool);
  const work = path.join(scripted.dir, "work.git");
  await exec(["git", "init", "--bare", work]);
  const source = path.join(scripted.dir, "aof");
  await mkdir(source);
  await exec(["git", "init", source]);
  await exec(["git", "-C", source, "-c", "user.name=t", "-c", "user.email=t@t.invalid", "commit", "--allow-empty", "-m", "one"]);
  const keys = ["true"];
  const cloud = { workRepo: { url: work, addKey: keys, listKeys: keys, removeKey: keys }, claudeToken: ["echo", TOKEN], pool: scripted.commands };
  edit(cloud, scripted);
  const configPath = path.join(scripted.dir, "aof.config.json");
  await writeFile(configPath, JSON.stringify({ cloud }));
  const check = createCloudCommands({ configPath, cloudRoot: path.join(scripted.dir, "cloud"), aofSource: source }).find((command) => command.id === "cloud:vm-check");
  return { ...scripted, check, result: await check.run({}, {}) };
}
const failed = (result) => result.checks.filter((row) => !row.ok).map((row) => row.id);

test("a ready machine passes every check, creates nothing, and never shows the token", async (t) => {
  const { result, check, state } = await machine(t);
  assert.deepEqual([failed(result), result.ok], [[], true]);
  assert.deepEqual(result.checks.map((row) => row.id), ["programs", "pool", "work-repository", "claude-token", "aof-source"]);
  assert.deepEqual((await state()).calls, [["list"]]);
  assert.ok(!JSON.stringify(result).includes(TOKEN) && !check.cli.render(result).includes(TOKEN));
  assert.equal(check.cli.exit(result), 0);
});

test("each thing that is not ready is named with what to do, and the rest is still checked", async (t) => {
  const { result, check } = await machine(t, { pool: { signedOut: true }, edit: (cloud) => {
    cloud.pool.requires = ["no-such-program-here"];
    cloud.workRepo.url += "-absent";
    cloud.claudeToken = ["false"];
  } });
  assert.deepEqual(failed(result), ["programs", "pool", "work-repository", "claude-token"]);
  assert.match(check.cli.render(result), /no-such-program-here[\s\S]*sso login/u);
  assert.equal(check.cli.exit(result), 1);
});
