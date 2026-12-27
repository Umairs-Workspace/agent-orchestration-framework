#!/usr/bin/env node
// A pool with no machines: it answers like `yarn vm -Json` from a state file, and refuses the way the
// real one does. Usage: scripted-pool.mjs <state.json> <create|list|destroy> [args]
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// → { code, stdout, stderr }, for the suites that ask it often: macOS can take seconds to start a `node`.
export function askScriptedPool([stateFile, verb, ...args]) {
  const state = JSON.parse(readFileSync(stateFile, "utf8"));
  const option = (name) => { const at = args.indexOf(name); return at < 0 ? null : args[at + 1]; };
  const save = () => writeFileSync(stateFile, JSON.stringify(state));
  const answer = (value) => ({ code: 0, stdout: `${JSON.stringify(value)}\n`, stderr: "" });
  const refuse = (code, error) => ({ code: ["error", "not-ready", "busy"].includes(code) ? 3 : 2, stdout: `${JSON.stringify({ ok: false, code, error })}\n`, stderr: `${error}\n` });
  // Exit 3 and no JSON: what the real script does when it never got as far as an answer.
  const fail = (error) => ({ code: 3, stdout: "", stderr: `${error}\n` });
  state.calls = [...state.calls ?? [], [verb, ...args]];
  save();

  if (state.signedOut) return fail("AWS sign-in has expired: run yarn env:aws aws sso login");
  if (state.refuse?.[verb]) return refuse(state.refuse[verb], `the pool says ${state.refuse[verb]}`);
  const vms = state.vms ?? [];
  if (verb === "list") return answer({ ok: true, vms, usage: { vms: vms.length, runningVcpus: 0 }, caps: { maxVms: state.maxVms ?? 4, maxVcpus: 32 } });
  if (verb === "create") {
    const vm = { id: state.nextId ?? "k3f9qa", state: "running", leased: true, leaseHolder: option("-Holder"), leaseUntil: "2099-01-01T00:00:00Z", dormant: false };
    vm.name = state.address ?? `test-vm-${vm.id}`;
    state.vms = [...vms, vm];
    save();
    // The real script leases first and then waits for SSH, so this failure leaves a VM behind.
    return state.unreachable ? fail(`${vm.name} is not reachable after 15 minutes`) : answer({ ok: true, vm, created: true });
  }
  const vm = vms.find((entry) => entry.id === args[0]);
  if (!vm) return refuse("not-found", `No VM ${args[0]}`);
  if (vm.leased && vm.leaseHolder !== option("-Holder")) return refuse("leased", `${args[0]} is leased to ${vm.leaseHolder}`);
  state.vms = vms.filter((entry) => entry !== vm);
  save();
  return answer({ ok: true, destroyed: vm.id });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { code, stdout, stderr } = askScriptedPool(process.argv.slice(2));
  process.stderr.write(stderr);
  process.stdout.write(stdout, () => process.exit(code));
}
