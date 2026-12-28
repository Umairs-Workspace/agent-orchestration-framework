// A pool of local containers, answering in the real pool's JSON. It only ever lists or removes containers
// that carry its own label. It runs in the suite's own process: macOS can take minutes to let a new `node` start.
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { exec, said } from "../../src/exec.mjs";

// askPool([config file, "create" | "list" | "destroy", ...args]) → { code, stdout, stderr }
export async function askPool([configFile, verb, ...args]) {
  const { pool, image, authorizedKey, identity, gitHostPort, claudeVersion, maxVms = 8 } = JSON.parse(await readFile(configFile, "utf8"));
  const docker = async (...words) => { const done = await exec(["docker", ...words]); if (done.code !== 0) throw new Error(said(done)); return done.stdout.trim(); };
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const answer = (value) => ({ code: 0, stdout: `${JSON.stringify(value)}\n`, stderr: "" });
  const refuse = (code, error) => ({ code: 2, stdout: `${JSON.stringify({ ok: false, code, error })}\n`, stderr: "" });

  async function vms() {
    const ids = (await docker("ps", "-aq", "--filter", `label=aof.cloud.pool=${pool}`)).split("\n").filter(Boolean);
    // One that another case removes between the two calls is simply not there any more.
    const boxes = (await Promise.all(ids.map((id) => docker("inspect", id).then(JSON.parse, (error) => { if (/no such/iu.test(error.message)) return []; throw error; })))).flat();
    return boxes.map((box) => {
      const running = box.State.Running;
      const port = box.NetworkSettings.Ports["22/tcp"]?.[0]?.HostPort;
      // As in the real pool, a VM that stopped has lost its lease.
      return { id: box.Config.Labels["aof.cloud.vm"], name: `127.0.0.1:${port}`, state: running ? "running" : "stopped", dormant: !running,
        leased: running, leaseHolder: running ? box.Config.Labels["aof.cloud.holder"] : null, container: box.Id };
    });
  }

  try {
    const all = await vms();
    if (verb === "list") return answer({ ok: true, vms: all, usage: { vms: all.length }, caps: { maxVms } });
    if (verb === "create") {
      if (all.length >= maxVms) return refuse("cap", `The pool is at its cap of ${maxVms} VMs`);
      const id = randomBytes(3).toString("hex");
      await docker("run", "-d", "--init", "--label", `aof.cloud.pool=${pool}`, "--label", `aof.cloud.vm=${id}`, "--label", `aof.cloud.holder=${option("-Holder")}`,
        "-e", `AUTHORIZED_KEY=${authorizedKey}`, "-e", `GIT_HOST_PORT=${gitHostPort}`, "-e", `STAND_IN_CLAUDE_VERSION=${claudeVersion ?? ""}`,
        "--add-host", "host.docker.internal:host-gateway", "-p", "127.0.0.1::22", option("-Image") ?? image);
      const vm = (await vms()).find((entry) => entry.id === id);
      for (const until = Date.now() + 30_000; ;) {
        const reached = await exec(["ssh", "-i", identity, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=no", "-o", "UserKnownHostsFile=/dev/null", `ssh://ubuntu@${vm.name}`, "true"]);
        if (reached.code === 0) return answer({ ok: true, vm, created: true });
        if (Date.now() > until) throw new Error(said(reached));
      }
    }
    const vm = all.find((entry) => entry.id === args[0]);
    if (!vm) return refuse("not-found", `No VM ${args[0]}`);
    if (vm.leased && vm.leaseHolder !== option("-Holder")) return refuse("leased", `leased to ${vm.leaseHolder}`);
    await docker("rm", "-f", vm.container);
    return answer({ ok: true, destroyed: vm.id });
  } catch (error) { return { code: 3, stdout: "", stderr: `${error.message}\n` }; }
}
