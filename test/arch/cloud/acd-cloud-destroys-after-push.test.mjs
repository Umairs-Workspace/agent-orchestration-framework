// FF-03 (ADR-003): a VM may hold the only copy of someone's work. One function destroys one, only for its
// holder; two places call it: a setup that failed, and a collect whose work is known to be safe. Never by force.
// The run's branches are the other copy. They go last, and only what this machine already holds.
import assert from "node:assert/strict";
import { eachNode, enclosing, plant, sources, ts } from "./support.mjs";

const CALLERS = ["collect.mjs cleanUp", "run.mjs abandonSetup"];
// The only things that may say a run's work is safe elsewhere.
const SAFE = ['row.confirmed || row.result === "lost"', "true"];

function violations(files) {
  const found = [];
  const callers = [];
  for (const file of files) {
    eachNode(file, (node) => {
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && (/^-+force$/iu.test(node.text) || (file.rel === "pool.mjs" && /^-f$/iu.test(node.text)))) found.push(`${file.rel}: uses ${node.text}`);
      if (ts.isVariableDeclaration(node) && node.name.getText() === "safe" && !SAFE.includes(node.initializer?.getText())) found.push(`${file.rel}: calls work safe because ${node.initializer?.getText()}`);
      if (!ts.isCallExpression(node)) return;
      const call = node.expression.getText();
      if (call === "ask" && node.arguments[0]?.getText() === '"destroy"') {
        const before = file.text.slice(0, node.getStart());
        if (enclosing(node) !== "createPool" || !before.includes('if (vm.leased && vm.leaseHolder !== holder) return')) found.push(`${file.rel}: destroys without checking the holder`);
      }
      if (/(^|\.)release$/u.test(call)) callers.push(`${file.rel} ${enclosing(node)}`.replace(/ $/u, ""));
      if (call === "abandonSetup") {
        let at = node;
        while (at && !ts.isCatchClause(at)) at = at.parent;
        if (at == null) found.push(`${file.rel}: gives up a VM outside a failed setup`);
      }
    });
    if (file.rel === "collect.mjs" && !/async function cleanUp\([^)]*\) \{\n\s+if \(!safe\) return/u.test(file.text)) found.push("collect.mjs: cleanUp does not start by asking whether the work is safe");
    if (file.rel === "collect.mjs" && (file.text.match(/removeBranches\(/gu)?.length !== 2 || !file.text.includes('if (clean) await attempt("The run\'s branches were not removed", () => removeBranches('))) found.push("collect.mjs: removes branches before the VM and the key are gone");
    if (file.rel === "collect.mjs" && !(file.text.includes("if (!await isHere(name.slice(prefix.length), commit)) throw") && file.text.includes("`--force-with-lease=${name}:${commit}`"))) found.push("collect.mjs: removes branches without checking what they hold");
  }
  if (JSON.stringify([...new Set(callers)].sort()) !== JSON.stringify(CALLERS)) found.push(`VMs are released from ${callers.join(", ")}`);
  return found;
}

export const archTests = [
  { name: "arch/cloud FF-03: a VM goes only after its work is safe or its setup failed, and never by force", run: async () => assert.deepEqual(violations(await sources()), []) },
  { name: "arch/cloud FF-03: seen to fail on each way to lose work", run: async () => {
    const files = await sources();
    const fails = (rel, from, to) => assert.notDeepEqual(violations(plant(files, rel, from, to)), [], `${rel}: ${to}`);
    fails("collect.mjs", "  if (!safe) return {", "  if (false) return {");
    fails("collect.mjs", "if (clean) await attempt(\"The run's branches", "await attempt(\"The run's branches");
    fails("collect.mjs", "if (!await isHere(name.slice(prefix.length), commit)) throw", "if (false) throw");
    fails("collect.mjs", "`--force-with-lease=${name}:${commit}`", '"--quiet"');
    fails("collect.mjs", 'let safe = row.confirmed || row.result === "lost";', 'let safe = row.state === "ended";');
    fails("pool.mjs", "if (vm.leased && vm.leaseHolder !== holder) return", "if (false) return");
    fails("pool.mjs", 'await ask("destroy", { id, holder });', 'await ask("destroy", { id, holder }, ["-Force"]);');
    fails("observe.mjs", "return { run, asked: true, result: null };", "await context.pool.release(row.vm); return { run, asked: true, result: null };");
  } },
];
