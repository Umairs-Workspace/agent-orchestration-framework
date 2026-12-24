import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defaultApplication as app } from "aof/default-application";
import { defaultSessionDriver as services } from "aof/session-services";
import { childArgv } from "../../loop/loop-autonomous-flag.test.mjs";

function ordinaryLaunch(args) {
  const hash = createHash("sha256").update(JSON.stringify(args)).digest("hex");
  assert.equal(hash, "4a921b27ef847a93997ad0cc6badbadf1721c37e813c73137d2c44b4e6062c19", "launch argv changed");
}

export const archTests = [{
  name: "213/04 FF-21303 ordinary phase commands, child argv and the worker prompt keep their pre-213 bytes",
  async run() {
    const command = app.loop.commandTools.drive.phaseCommand;
    for (const [phase, mode, options, suffix] of [
      ["refine", "solo", { all: true }, " --solo --all"], ["build", "orchestrated", {}, " --orchestrated"],
      ["verify", null, {}, ""], ["review", null, {}, ""], ["repair", null, { halt: "handover" }, " handover"],
    ]) {
      assert.equal(command(phase, "213/00", mode, options), "/aof:" + phase + " 213/00" + suffix);
      const child = await childArgv(phase, { all: options.all, haltFile: options.halt });
      assert.deepEqual(child, ["work", "drive", phase, "213/00", "--run", "r1",
        ...(options.halt ? ["--halt", options.halt] : []), ...(options.all ? ["--all"] : []), "--json"]);
    }
    ordinaryLaunch(services.agentSessionDriver.resolveInteractiveDriverLaunch("claude", { which: () => "/fixture/claude", env: {} }).args);
    // Load a fresh assembly with one word changed in the ordinary producer.
    const mutant = spawnSync(process.execPath, ["--input-type=module", "-e", `
      import { registerHooks } from "node:module";
      registerHooks({ load(url, ctx, next) {
        const mod = next(url, ctx);
        if (!url.endsWith("/packages/agent-gateway/src/session-driver.mjs")) return mod;
        return { ...mod, source: String(mod.source).replace("running autonomously on a worker", "running differently on a worker") };
      } });
      const { defaultSessionDriver } = await import("aof/session-services");
      const launch = defaultSessionDriver.agentSessionDriver.resolveInteractiveDriverLaunch("claude", { which: () => "/fixture/claude", env: {} });
      process.stdout.write(JSON.stringify(launch.args));
    `], { cwd: fileURLToPath(new URL("../../../", import.meta.url)), encoding: "utf8" });
    assert.equal(mutant.status, 0, mutant.stderr);
    assert.throws(() => ordinaryLaunch(JSON.parse(mutant.stdout)), /launch argv changed/u);
  },
}];
