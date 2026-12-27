// FF-04 (ADR-007): the Claude token and the push key travel on standard input and live in memory. Neither is
// ever a word of a command, the content of a file, a record or a line of a log.
import assert from "node:assert/strict";
import { eachNode, plant, sources, ts } from "./support.mjs";

const SECRETS = new Set(["token", "pushKey", "privateKey", "CLAUDE_CODE_OAUTH_TOKEN"]);
// Everything that puts its arguments where someone else can read them.
const OPEN = /^(exec|spawn|call|run|git|gh|log|writeFile|appendFile|writeStatus|remember|(\w+\.)*(records\.write|machine\.(call|run)|stdout\.write|stderr\.write)|console\.\w+)$/u;
// Standard input and the environment of a child are how a secret is handed on.
const HANDED_ON = new Set(["input", "env"]);
// A call that takes a secret out of a text, or looks for one, does not reveal it.
const REMOVES = /\.(replaceAll|includes)$|^commitsHoldToken$|^holdsToken$/u;

function exposed(node, found = []) {
  if (ts.isPropertyAssignment(node) && HANDED_ON.has(node.name.getText())) return found;
  if (ts.isShorthandPropertyAssignment(node) && HANDED_ON.has(node.name.text)) return found;
  if (ts.isCallExpression(node) && REMOVES.test(node.expression.getText())) { if (ts.isPropertyAccessExpression(node.expression)) exposed(node.expression.expression, found); return found; }
  // `setting.claudeToken` is the command that prints it, and a property of that name is not the secret itself.
  if (ts.isIdentifier(node) && SECRETS.has(node.text)) found.push(node.text);
  ts.forEachChild(node, (child) => { exposed(child, found); });
  return found;
}

function violations(files) {
  const found = [];
  for (const file of files) {
    eachNode(file, (node) => {
      if (!ts.isCallExpression(node) || !OPEN.test(node.expression.getText())) return;
      for (const secret of node.arguments.flatMap((argument) => exposed(argument))) found.push(`${file.rel}: ${node.expression.getText()}() is given ${secret}`);
    });
  }
  return found;
}

export const archTests = [
  { name: "arch/cloud FF-04: neither secret reaches a command's words, a file, a record or a log", run: async () => assert.deepEqual(violations(await sources()), []) },
  { name: "arch/cloud FF-04: seen to fail on each of them", run: async () => {
    const files = await sources();
    const fails = (rel, from, to) => assert.equal(violations(plant(files, rel, from, to)).length, 1, `${rel}: ${to}`);
    fails("vm/supervisor.mjs", 'exec(["ssh-add", "-q", "-"], { env: gitEnv, input: pushKey })', 'exec(["ssh-add", "-q", pushKey], { env: gitEnv })');
    fails("vm/supervisor.mjs", "await rm(agentSocket, { force: true });", 'await writeFile(path.join(run.runDir, "key"), pushKey);');
    fails("vm/supervisor.mjs", "log(`the loop ended (${signal ?? code})`)", "log(`the loop ended with ${token}`)");
    fails("run.mjs", "await remember({ vm: { id: vm.id, name: vm.name } });", "await remember({ vm: { id: vm.id, name: vm.name }, token });");
  } },
];
