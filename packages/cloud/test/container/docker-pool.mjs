#!/usr/bin/env node
// A pool of local containers, answering in the real pool's JSON. It only ever lists or removes containers
// that carry its own label. Usage: docker-pool.mjs <config.json> <create|list|destroy> [args]
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const [configFile, verb, ...args] = process.argv.slice(2);
const { pool, image, authorizedKey, identity, gitHostPort, claudeVersion, maxVms = 8 } = JSON.parse(readFileSync(configFile, "utf8"));
const docker = (...words) => execFileSync("docker", words, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const answer = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);
const refuse = (code, error) => { answer({ ok: false, code, error }); process.exit(2); };

function vms() {
  const ids = docker("ps", "-aq", "--filter", `label=aof.cloud.pool=${pool}`).split("\n").filter(Boolean);
  // One that another case removes between the two calls is simply not there any more.
  const boxes = ids.flatMap((id) => { try { return JSON.parse(docker("inspect", id)); } catch (error) { if (/no such/iu.test(error.stderr)) return []; throw error; } });
  return boxes.map((box) => {
    const running = box.State.Running;
    const port = box.NetworkSettings.Ports["22/tcp"]?.[0]?.HostPort;
    // As in the real pool, a VM that stopped has lost its lease.
    return { id: box.Config.Labels["aof.cloud.vm"], name: `127.0.0.1:${port}`, state: running ? "running" : "stopped", dormant: !running,
      leased: running, leaseHolder: running ? box.Config.Labels["aof.cloud.holder"] : null, container: box.Id };
  });
}

if (verb === "list") answer({ ok: true, vms: vms(), usage: { vms: vms().length }, caps: { maxVms } });
if (verb === "create") {
  if (vms().length >= maxVms) refuse("cap", `The pool is at its cap of ${maxVms} VMs`);
  const id = randomBytes(3).toString("hex");
  docker("run", "-d", "--init", "--label", `aof.cloud.pool=${pool}`, "--label", `aof.cloud.vm=${id}`, "--label", `aof.cloud.holder=${option("-Holder")}`,
    "-e", `AUTHORIZED_KEY=${authorizedKey}`, "-e", `GIT_HOST_PORT=${gitHostPort}`, "-e", `STAND_IN_CLAUDE_VERSION=${claudeVersion ?? ""}`,
    "--add-host", "host.docker.internal:host-gateway", "-p", "127.0.0.1::22", option("-Image") ?? image);
  const vm = vms().find((entry) => entry.id === id);
  const until = Date.now() + 30_000;
  for (;;) {
    try {
      execFileSync("ssh", ["-i", identity, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=no", "-o", "UserKnownHostsFile=/dev/null", `ssh://ubuntu@${vm.name}`, "true"], { stdio: "ignore" });
      break;
    } catch (error) { if (Date.now() > until) throw error; }
  }
  answer({ ok: true, vm, created: true });
}
if (verb === "destroy") {
  const vm = vms().find((entry) => entry.id === args[0]);
  if (!vm) refuse("not-found", `No VM ${args[0]}`);
  if (vm.leased && vm.leaseHolder !== option("-Holder")) refuse("leased", `leased to ${vm.leaseHolder}`);
  docker("rm", "-f", vm.container);
  answer({ ok: true, destroyed: vm.id });
}
