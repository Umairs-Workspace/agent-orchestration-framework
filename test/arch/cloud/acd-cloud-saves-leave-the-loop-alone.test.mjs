// FF-05 (ADR-004): the loop cuts its lanes from HEAD while the saver runs beside it. So a save uses only git
// commands that cannot move HEAD, an index or a branch, writes no ref but its own, forces no push, and looks at
// every worktree. What a save does to a real repository is in packages/cloud/test/save.test.mjs.
import assert from "node:assert/strict";
import { eachNode, plant, sources, ts } from "./support.mjs";

const HARMLESS = new Set(["rev-parse", "merge-base", "for-each-ref", "ls-remote", "log", "worktree", "rev-list", "commit-tree", "update-ref", "push", "ls-tree", "status", "diff", "cat-file"]);

function violations(files) {
  const file = files.find((entry) => entry.rel === "vm/save.mjs");
  const found = [];
  const used = new Set();
  eachNode(file, (node) => {
    if (!ts.isCallExpression(node) || !["git", "call"].includes(node.expression.getText())) return;
    const [words] = node.arguments;
    // `args` is the helper passing on what its caller gave, and the caller is read here too.
    if (!words || !ts.isArrayLiteralExpression(words)) { if (words?.getText() !== "args") found.push(`runs git with ${words?.getText()}`); return; }
    const [verb, ...rest] = words.elements.map((word) => word.getText().replace(/^["'`]|["'`]$/gu, ""));
    used.add(verb);
    if (!HARMLESS.has(verb)) found.push(`runs git ${verb}`);
    if (verb === "worktree" && rest[0] !== "list") found.push(`runs git worktree ${rest[0]}`);
    if (verb === "update-ref" && !rest[0].startsWith("${SAVED}")) found.push(`writes ${rest[0]}`);
    if (verb === "push" && (rest.some((word) => /^(-f|--force|--delete|--mirror)/u.test(word)) || /[`"']\+/u.test(words.getText()))) found.push("forces a push");
  });
  // Two trees are compared, and never the working tree with an index.
  if (used.has("diff") && !file.text.includes('"--diff-filter=d", "-z", base, at]')) found.push("compares something else than two trees");
  // Left to itself, `git status` writes what it learned into the index.
  if (!file.text.includes('exec(["git", "--no-optional-locks",')) found.push("lets git status write an index");
  if (!used.has("worktree")) found.push("does not look at the linked worktrees");
  if (!/export const SAVED = "refs\/aof\/cloud\/saved\/";/u.test(file.text)) found.push("keeps its saves somewhere else");
  return found;
}

export const archTests = [
  { name: "arch/cloud FF-05: a save moves nothing the loop uses, and covers every worktree", run: async () => assert.deepEqual(violations(await sources()), []) },
  { name: "arch/cloud FF-05: seen to fail on each way to disturb the loop", run: async () => {
    const files = await sources();
    const fails = (from, to, why) => assert.ok(violations(plant(files, "vm/save.mjs", from, to)).some((line) => why.test(line)), `${to} is caught`);
    fails('await git(["update-ref", `${SAVED}${name}`, commit, previous ?? ""]);', 'await git(["update-ref", `refs/heads/${name}`, commit]);', /writes refs\/heads/u);
    fails('await git(["update-ref", `${SAVED}${name}`, commit, previous ?? ""]);', 'await git(["commit", "-am", name]);', /runs git commit/u);
    fails('call(["push", "--porcelain",', 'call(["push", "--force", "--porcelain",', /forces a push/u);
    fails('exec(["git", "--no-optional-locks",', 'exec(["git",', /write an index/u);
    fails('(await git(["worktree", "list", "--porcelain"]))', '(await git(["rev-parse", "--show-toplevel"]))', /linked worktrees/u);
  } },
];
