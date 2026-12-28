import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { exec } from "../src/exec.mjs";
import { scratch } from "./support/fixtures.mjs";

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test("a program that runs out of time goes with everything it started", async (t) => {
  const file = path.join(await scratch(t), "pid");
  const from = Date.now();
  const result = await exec(["bash", "-c", 'sleep 60 & echo $! > "$0"; wait', file], { timeoutMs: 1_000 });
  assert.deepEqual([result.timedOut, result.code !== 0], [true, true]);
  assert.match(result.stderr, /did not finish in 1 seconds/u);
  assert.ok(Date.now() - from < 20_000);
  assert.equal(alive(Number(await readFile(file, "utf8"))), false);
});

test("a program that is lent the terminal reads and writes it itself", async () => {
  const script = `import { lendTerminal } from ${JSON.stringify(new URL("../src/exec.mjs", import.meta.url).href)}; console.log(JSON.stringify(await lendTerminal(["bash", "-c", "read line; echo heard $line; exit 3"])));`;
  const { stdout } = await exec([process.execPath, "--input-type=module", "-e", script], { input: "hello\n" });
  assert.equal(stdout, 'heard hello\n{"code":3,"signal":null}\n');
});
