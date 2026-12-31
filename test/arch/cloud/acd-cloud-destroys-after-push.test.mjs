// FF-03 (ADR-003): a VM may hold the only copy of someone's work. One function destroys one, only for its
// holder; two places call it: a setup that failed, and a collect whose work is known to be safe. Never by force.
// The run's branches are the other copy. They go last, and only what this machine already holds. For a run in Claude's cloud
// (ADR-010) its branch on GitHub is the only other copy: it goes after the work is on a branch here, on a lease.
// Whether the work is safe is said in one function, `holdsEverything`, and each time it says yes is listed here
// with the condition it stands under. What each means for a real run is in packages/cloud/test/collect.test.mjs.
import assert from "node:assert/strict";
import { eachNode, enclosing, plant, sources, ts } from "./support.mjs";

const CALLERS = ["collect.mjs cleanUp", "run.mjs abandonSetup"];
// Who may take the branch of a run in Claude's cloud from GitHub.
const CLEARERS = ["claude/collect.mjs clearAway", "claude/collect.mjs collectClaudeRun", "claude/start.mjs giveUp"];
const SAFE = {
  'row.place === "gone"': "the pool says the VM is not there",
  'row.place !== "up" > row.place === "standing" && row.confirmed': "the VM stopped after an end it had confirmed",
  "vm.unsaved.length === 0": "the VM was asked, and this machine has every commit it named",
};
// `safe` is also true for a set-up that failed, once it is known that no work was started.
const FAILED = "setUp.began !== true > setUp.began === false";
// What those conditions rest on, word for word. A change here is a change to what may destroy work.
const RESTS_ON = {
  "collect.mjs": [
    'const isHere = (name, commit) => isAncestor(commit, `${home}${name}`);',
    'const isAncestor = async (older, newer) => (await call(["merge-base", "--is-ancestor", older, newer])).code === 0;',
    "const missing = async () => { const names = []; for (const [name, commit] of Object.entries(vm.heads)) if (!await isHere(name, commit)) names.push(name); return names; };",
    "if (vm.problem) return keep(",
    "if (look.code !== 0) return { began: null,",
    "if (vm.going) refuse(",
    'const setUp = row.result === "failed" ? await setUpOnly(',
    "if (main != null && main !== record.base) return { began: true };",
    'return { began: look.stdout.trim() !== "empty" };',
    'if (row.place === "standing" && main == null) return { began: false };',
  ],
  "observe.mjs": [
    'if (vm == null || (vm.leased && vm.leaseHolder !== record.holder)) return "gone";',
    'return vm.state === "running" ? "up" : "standing";',
    'if (record.state === "failed" && !begun) return',
    'result: ENDINGS.includes(status.result) ? status.result : "lost"',
    'const ENDINGS = ["done", "needs-you", "stopped"];',
  ],
  "run.mjs": ["if (own.length) refuse(", "&& set -C && : > "],
  "github.mjs": ["if (there !== commit) return", "`--force-with-lease=refs/heads/${branch}:${commit}`"],
  "claude/start.mjs": ["removeBranch({ git, url, branch, commit });", "const { commit, leftBehind } = project;"],
  "claude/status.mjs": ["if (saved.code !== 0) return { there: null,", "if (before && !await isAncestorIn(git)(before, arrived)) {", 'moved = await git(["update-ref", kept, arrived, before ?? ""]);'],
  "claude/collect.mjs": ["if (tip != null && !await isAncestor(base, tip)) refuse(", "if (commits.length === 0) {", "removeBranch({ git: call, url, branch: name, commit: base })", "removeBranch({ git, url, branch, commit: tip })", "if (open) return { why:"],
  "vm/supervisor.mjs": ['if (await writeFile(go, "", { flag: "wx" }).then(() => true, (error) => error.code !== "EEXIST")) { log("nobody said go'],
  "vm/hand-over.mjs": ["if (lines.length === 0) throw", "unsaved: status.work.unsaved }", "return { ...answer, heads: await saver.heads(), unsaved, secret };"],
  "vm/save.mjs": ['commit, previous ?? ""]);', "could not open directory", '"refs/stash"', 'if (name !== "log") for (const { inside, problem } of await pointersIn(commit)) if (!(inside && gone(name))) unsaved.push(', '!name.startsWith("lane-stash-") && !found.some((source) => source.name === name && source.dir)'],
};

// Every `if` a node stands under inside its function, outermost first. An `else` is named as one: it stands
// under the opposite of what its `if` says.
function condition(node) {
  const under = [];
  for (let at = node; at.parent && !ts.isFunctionLike(at); at = at.parent) {
    if (ts.isIfStatement(at.parent) && at !== at.parent.expression) under.unshift(`${at === at.parent.elseStatement ? "not " : ""}${at.parent.expression.getText()}`);
    if (ts.isConditionalExpression(at.parent) && at !== at.parent.condition) under.unshift(`${at === at.parent.whenFalse ? "not " : ""}${at.parent.condition.getText()}`);
  }
  return under.join(" > ");
}

function violations(files) {
  const found = [];
  const [callers, clearers] = [[], []];
  for (const file of files) {
    eachNode(file, (node) => {
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && (/^-+force$/iu.test(node.text) || (file.rel === "pool.mjs" && /^-f$/iu.test(node.text)))) found.push(`${file.rel}: uses ${node.text}`);
      if (ts.isPropertyAssignment(node) && node.name.getText() === "safe" && node.initializer.kind !== ts.SyntaxKind.FalseKeyword) {
        const under = condition(node);
        const known = enclosing(node) === "holdsEverything" ? Object.hasOwn(SAFE, under) : under === FAILED;
        if (node.initializer.kind !== ts.SyntaxKind.TrueKeyword || !known) found.push(`${file.rel}: calls work safe because ${under || node.initializer.getText()}`);
      }
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && node.left.getText() === "safe") found.push(`${file.rel}: changes its mind about what is safe`);
      if (ts.isVariableDeclaration(node) && node.name.getText() === "safe") found.push(`${file.rel}: decides what is safe outside holdsEverything`);
      if (!ts.isCallExpression(node)) return;
      const call = node.expression.getText();
      if (call === "ask" && node.arguments[0]?.getText() === '"destroy"') {
        const before = file.text.slice(0, node.getStart());
        if (enclosing(node) !== "createPool" || !before.includes('if (vm.leased && vm.leaseHolder !== holder) return')) found.push(`${file.rel}: destroys without checking the holder`);
      }
      if (/(^|\.)release$/u.test(call)) callers.push(`${file.rel} ${enclosing(node)}`.replace(/ $/u, ""));
      if (call === "removeBranch") clearers.push(`${file.rel} ${enclosing(node)}`);
      if (call === "abandonSetup") {
        let at = node;
        while (at && !ts.isCatchClause(at)) at = at.parent;
        if (at == null) found.push(`${file.rel}: gives up a VM outside a failed setup`);
      }
    });
    if (file.rel === "collect.mjs") {
      // Being asked comes first, then every commit the VM named has to be here.
      const asked = file.text.indexOf("await askVm(");
      const here = file.text.indexOf("if ((await missing()).length) return keep(");
      if (!(asked > 0 && here > asked && file.text.indexOf("if (vm.unsaved.length === 0) return") > here)) found.push("collect.mjs: does not check that the VM's commits are here");
      if (!file.text.includes('if (row.place !== "up") {')) found.push("collect.mjs: does not ask a VM that is up");
    }
    for (const words of RESTS_ON[file.rel] ?? []) if (!file.text.includes(words)) found.push(`${file.rel}: no longer says ${words}`);
    if (file.rel === "collect.mjs" && !/async function cleanUp\([^)]*\) \{\n\s+if \(!safe\) return/u.test(file.text)) found.push("collect.mjs: cleanUp does not start by asking whether the work is safe");
    if (file.rel === "collect.mjs" && (file.text.match(/removeBranches\(/gu)?.length !== 2 || !file.text.includes('if (clean) await attempt("The run\'s branches were not removed", () => removeBranches('))) found.push("collect.mjs: removes branches before the VM and the key are gone");
    if (file.rel === "claude/collect.mjs") {
      const [placed, cleared] = [file.text.indexOf("await placeBranch("), file.text.indexOf("await clearAway(")];
      if (!(placed > 0 && cleared > placed)) found.push("claude/collect.mjs: removes the branch before its work is here");
    }
    if (file.rel === "collect.mjs" && !(file.text.includes("if (!await isHere(name.slice(prefix.length), commit)) throw") && file.text.includes("`--force-with-lease=${name}:${commit}`"))) found.push("collect.mjs: removes branches without checking what they hold");
  }
  if (JSON.stringify(clearers.sort()) !== JSON.stringify(CLEARERS)) found.push(`branches are removed from ${clearers.join(", ")}`);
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
    fails("collect.mjs", 'if (row.place === "gone") return', 'if (row.place !== "up") return');
    fails("collect.mjs", 'if (row.place === "standing" && row.confirmed) return', 'if (row.result === "lost") return');
    fails("collect.mjs", 'if (row.place === "standing" && row.confirmed) return', "if (row.confirmed) return");
    fails("collect.mjs", "  let heldToken = row.heldToken;", "  let heldToken = row.heldToken; if (row.confirmed) return { safe: true, heldToken, notes: [] };");
    fails("collect.mjs", "if (vm.unsaved.length === 0) return { safe: true, heldToken, notes };", "if (vm.unsaved.length === 0) return { safe: true, heldToken, notes }; else return { safe: true, heldToken, notes };");
    fails("collect.mjs", "if (!await isHere(name, commit)) names.push(name); return names;", "names.length = 0; return names;");
    fails("collect.mjs", "const isHere = (name, commit) => isAncestor(commit, `${home}${name}`);", "const isHere = async () => true;");
    fails("collect.mjs", "if (vm.going) refuse(", "if (false) refuse(");
    fails("collect.mjs", "setUp.began === false ? await cleanUp(", "setUp.began !== true ? await cleanUp(");
    fails("observe.mjs", 'if (record.state === "failed" && !begun) return', 'if (record.state === "failed" || place === "standing") return');
    fails("observe.mjs", 'ENDINGS.includes(status.result) ? status.result : "lost"', "status.result");
    fails("collect.mjs", "if (look.code !== 0) return { began: null,", "if (look.code !== 0) return { began: false,");
    fails("vm/save.mjs", "|could not open directory", "");
    fails("run.mjs", "if (own.length) refuse(", "if (own.length) log(");
    fails("run.mjs", "&& set -C && : > ", "&& touch ");
    fails("vm/supervisor.mjs", 'if (await writeFile(go, "", { flag: "wx" })', "if (await stat(go)");
    fails("vm/save.mjs", "if (!(inside && gone(name))) unsaved.push(", "if (!gone(name)) unsaved.push(");
    fails("vm/save.mjs", 'commit, previous ?? ""]);', "commit]);");
    fails("collect.mjs", "if (vm.unsaved.length === 0) return", "if (true) return");
    fails("collect.mjs", "if ((await missing()).length) return keep(", "if (false) return keep(");
    fails("collect.mjs", "return { safe: false, heldToken, notes: [...notes,", "return { safe: row.confirmed, heldToken, notes: [...notes,");
    fails("collect.mjs", 'if (row.place !== "up") {', 'if (row.place !== "up" || row.confirmed) {');
    fails("collect.mjs", "const { safe, notes, heldToken } = await holdsEverything(", "let safe = true; const { notes, heldToken } = await holdsEverything(");
    fails("observe.mjs", 'if (vm == null || (vm.leased', 'if (vm == null || vm.state !== "running" || (vm.leased');
    fails("pool.mjs", "if (vm.leased && vm.leaseHolder !== holder) return", "if (false) return");
    fails("pool.mjs", 'await ask("destroy", { id, holder });', 'await ask("destroy", { id, holder }, ["-Force"]);');
    fails("github.mjs", "if (there !== commit) return", "if (false) return");
    fails("github.mjs", "`--force-with-lease=refs/heads/${branch}:${commit}`", '"--quiet"');
    fails("claude/collect.mjs", "removeBranch({ git, url, branch, commit: tip })", "removeBranch({ git, url, branch, commit: record.seenTip })");
    fails("claude/collect.mjs", "  // 1. A run without", "  if (row.result === \"done\") await clearAway({ near, git: call, url, record, tip });\n  // 1. A run without");
    fails("claude/collect.mjs", "if (open) return { why:", "if (false) return { why:");
    fails("claude/collect.mjs", "if (tip != null && !await isAncestor(base, tip)) refuse(", "if (false) refuse(");
    fails("claude/status.mjs", "if (saved.code !== 0) return { there: null,", "if (false) return { there: null,");
    fails("claude/status.mjs", "export const readClaudeRun =", "export const tidy = (given) => removeBranch(given);\nexport const readClaudeRun =");
    fails("claude/start.mjs", "removeBranch({ git, url, branch, commit });", "removeBranch({ git, url, branch, commit: await git([\"rev-parse\", branch]) });");
    fails("claude/status.mjs", "if (before && !await isAncestorIn(git)(before, arrived)) {", "if (false) {");
    fails("observe.mjs", "return { run, asked: true, result: null };", "await context.pool.release(row.vm); return { run, asked: true, result: null };");
  } },
];
