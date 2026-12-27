// The pool: declared commands that answer in JSON (ADR-002), and one VM per run (ADR-003). Nothing
// here knows which cloud answers.
import { commandError } from "@aof/contracts/error";
import { exec as defaultExec, said } from "./exec.mjs";

const REFUSALS = Object.freeze({ cap: "cloud-pool-full", leased: "cloud-vm-leased", "not-found": "cloud-vm-gone", "bad-request": "cloud-pool-refused" });
const HOLDER_LIMIT = 120;
// A new VM answers over SSH in a minute or two, and the pool waits for that itself.
const CREATE_TIMEOUT_MS = 20 * 60_000;

export const fill = (words, values) => words.map((word) => word.replace(/\{(\w+)\}/gu, (whole, name) => values[name] ?? whole));

const allowed = (text) => String(text).replace(/[^A-Za-z0-9.@=+-]+/gu, "-");
export function holderPrefix({ project, ref }) {
  const item = `:${allowed(ref)}:`;
  // Room is kept for the run id, so two holders of one item always share this prefix.
  return `aof:${allowed(project).slice(0, HOLDER_LIMIT - "aof:".length - item.length - 24)}${item}`;
}
export const holderFor = ({ project, ref, run }) => `${holderPrefix({ project, ref })}${run}`;

function parseAnswer(stdout) {
  // A script runner may print a line of its own above the answer.
  for (const text of [stdout, ...stdout.split(/\r?\n/u).reverse()]) {
    if (!text.trim().startsWith("{")) continue;
    try { return JSON.parse(text); } catch { continue; }
  }
  return null;
}

export function createPool(commands, { exec = defaultExec } = {}) {
  async function ask(verb, values = {}, options = {}) {
    const result = await exec(fill(commands[verb], values), options);
    const answer = parseAnswer(result.stdout);
    if (result.code === 0 && answer?.ok) return answer;
    const why = answer?.error ?? (said(result) || `it exited ${result.code} and said nothing`);
    throw commandError(`The VM pool could not ${verb}: ${why}`, REFUSALS[answer?.code] ?? "cloud-pool-unavailable", 409);
  }

  const list = async () => ask("list");
  const find = async (test) => (await list()).vms.find(test) ?? null;

  return Object.freeze({
    list,
    heldBy: (holder) => find((vm) => vm.leased && vm.leaseHolder === holder),
    create: async ({ holder, vcpu, hours }) => (await ask("create", { holder, vcpu: String(vcpu), hours: String(hours) }, { timeoutMs: CREATE_TIMEOUT_MS })).vm,
    // The only way a VM is destroyed. A VM that stopped has lost its lease, and may by now be someone else's.
    async release({ id, holder }) {
      const vm = await find((entry) => entry.id === id);
      if (vm == null) return { outcome: "already-gone" };
      if (vm.leased && vm.leaseHolder !== holder) return { outcome: "leased-to-another", holder: vm.leaseHolder };
      try { await ask("destroy", { id, holder }); } catch (error) {
        if (error.code === "cloud-vm-gone") return { outcome: "already-gone" };
        if (error.code === "cloud-vm-leased") return { outcome: "leased-to-another", holder: null };
        throw error;
      }
      return { outcome: "destroyed" };
    },
  });
}
