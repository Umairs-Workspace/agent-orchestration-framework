import assert from "node:assert/strict";
import path from "node:path";
import { chmod, writeFile } from "node:fs/promises";
import test from "node:test";
import { exec } from "../src/exec.mjs";
import { createPushKey } from "../src/push-key.mjs";
import { scratch } from "./support/fixtures.mjs";

test("OpenSSH reads the private half and finds the same public half in it", async (t) => {
  for (const comment of ["aof-cloud:r", "aof-cloud:1227-1542-k3f9"]) {
    const { publicKey, privateKey } = createPushKey(comment);
    const file = path.join(await scratch(t), "key");
    await writeFile(file, privateKey);
    await chmod(file, 0o600);
    assert.equal((await exec(["ssh-keygen", "-y", "-f", file])).stdout.trim(), publicKey);
  }
  assert.notEqual(createPushKey("a").privateKey, createPushKey("a").privateKey);
});
