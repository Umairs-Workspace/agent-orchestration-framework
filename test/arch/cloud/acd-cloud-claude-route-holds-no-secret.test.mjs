// FF-06 (ADR-009): in Claude's cloud nothing of ours is on the machine. So the code of that route loads no module that
// knows the pool, the push key, the Claude token or the work repository, directly or through another, and names none of
// them. The verbs that lead there start without the machine's `cloud` setting, so they work where there is no pool.
import assert from "node:assert/strict";
import path from "node:path";
import { eachNode, plant, sources, ts } from "./support.mjs";

const SHARED = new Set(["bring-home.mjs", "exec.mjs", "github.mjs", "project.mjs", "records.mjs"]);
const NAMES = /\b(claudeToken|readToken|pushKey|privateKey|createPushKey|createPool|workRepo|workRepository|readCloudSetting|setup-token|\w*(?:OAUTH|AUTH|GH|GITHUB)_TOKEN)\b/u;
// What `open()` in commands.mjs adds for a VM. The route may not take it from a caller either.
const GIVEN = new Set(["pool", "setting", "workRepository", "aofSource"]);
const OPENS = /\b(?:open|readCloudSetting|createPool|createWorkRepository)\(/gu;
const isClaudes = (rel) => rel.startsWith("claude/");

function loads(file) {
  const found = [];
  eachNode(file, (node) => {
    const from = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) ? node.moduleSpecifier : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : null;
    if (from == null) return;
    if (!ts.isStringLiteral(from)) found.push(`a computed module, ${from.getText()}`);
    else if (from.text.startsWith(".")) found.push(path.posix.normalize(path.posix.join(path.posix.dirname(file.rel), from.text)));
  });
  return found;
}

function violations(files) {
  const found = [];
  const route = files.filter((file) => isClaudes(file.rel) || SHARED.has(file.rel));
  for (const file of route) {
    for (const target of loads(file)) if (!isClaudes(target) && !SHARED.has(target)) found.push(`${file.rel}: loads ${target}`);
    file.text.split("\n").forEach((line, at) => { const name = NAMES.exec(line); if (name) found.push(`${file.rel}:${at + 1} names ${name[1]}`); });
    if (isClaudes(file.rel)) eachNode(file, (node) => { if (ts.isIdentifier(node) && GIVEN.has(node.text)) found.push(`${file.rel}: takes ${node.text} from its caller`); });
  }
  let [verbs, ways] = [0, 0];
  eachNode(files.find((file) => file.rel === "commands.mjs"), (node) => {
    if (ts.isFunctionDeclaration(node) && node.name.text === "near" && /\b(open|readCloudSetting|createPool|createWorkRepository)\(/u.test(node.getText())) found.push("commands.mjs: near() reaches the pool");
    // `logs`, `stop` and `collect` are for both places, and a run in Claude's cloud is sent on before the pool is opened.
    if (ts.isFunctionDeclaration(node) && node.name.text === "wherever" && !(node.getText().includes('return placeOf(record) === "claude" ? claude(base, record) : vm(await open());') && node.getText().match(OPENS).length === 1)) found.push("commands.mjs: a run in Claude's cloud opens the pool");
    if (ts.isCallExpression(node) && node.expression.getText() === "verb" && node.getText().includes("wherever(")) {
      ways += 1;
      if (OPENS.test(node.getText())) found.push("commands.mjs: a run in Claude's cloud opens the pool");
    }
    if (!ts.isCallExpression(node) || node.expression.getText() !== "verb" || !ts.isStringLiteral(node.arguments[0]) || !node.arguments[0].text.startsWith("claude ")) return;
    verbs += 1;
    if (/\b(open|readCloudSetting)\b/u.test(node.getText())) found.push(`commands.mjs: "${node.arguments[0].text}" opens the pool`);
  });
  if (verbs < 3 || ways < 3 || route.filter((file) => isClaudes(file.rel)).length < 6) found.push("the route was not found, so nothing was checked");
  return found;
}

export const archTests = [
  { name: "arch/cloud FF-06: the route to Claude's cloud uses no pool, push key, Claude token or work repository", run: async () => assert.deepEqual(violations(await sources()), []) },
  { name: "arch/cloud FF-06: seen to fail on each way to bring one in", run: async () => {
    const files = await sources();
    const fails = (rel, from, to, why) => assert.ok(violations(plant(files, rel, from, to)).some((line) => why.test(line)), `${rel}: ${to}`);
    fails("claude/start.mjs", 'import { checkClaude } from "./check.mjs";', 'import { checkClaude } from "./check.mjs";\nimport { fill } from "../pool.mjs";', /loads pool\.mjs/u);
    fails("claude/start.mjs", "const now = new Date();", 'const { createWorkRepository } = await import("../work-repository.mjs"); const now = new Date();', /loads work-repository\.mjs/u);
    fails("claude/status.mjs", "const MINUTE =", "const other = await import(process.argv[2]);\nconst MINUTE =", /computed module/u);
    fails("project.mjs", 'import { said } from "./exec.mjs";', 'import { said } from "./exec.mjs";\nimport { readToken } from "./check.mjs";', /project\.mjs: loads check\.mjs/u);
    fails("claude/start.mjs", "{ cwd: project.dir });\n    //", "{ cwd: project.dir, env: { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: record.token } });\n    //", /names CLAUDE_CODE_OAUTH_TOKEN/u);
    fails("claude/status.mjs", "followClaudeRun({ records, exec }, record) {", "followClaudeRun({ records, exec, pool }, record) {", /takes pool from its caller/u);
    fails("bring-home.mjs", 'import { said } from "./exec.mjs";', 'import { said } from "./exec.mjs";\nimport { askVm } from "./observe.mjs";', /bring-home\.mjs: loads observe\.mjs/u);
    fails("commands.mjs", "sendToClaudeRun(await near()", "sendToClaudeRun(await open()", /"claude send" opens the pool/u);
    fails("commands.mjs", ".stopClaudeRun(base, record)", ".stopClaudeRun(await open(), record)", /a run in Claude's cloud opens the pool/u);
    fails("commands.mjs", "    const record = await base.records.read(run);\n    return placeOf", "    await open();\n    const record = await base.records.read(run);\n    return placeOf", /a run in Claude's cloud opens the pool/u);
    fails("commands.mjs", "run: ({ run }) => wherever(run, {", "run: async ({ run }) => await open() && wherever(run, {", /a run in Claude's cloud opens the pool/u);
    fails("commands.mjs", "checkClaude({ ...await near(), claudeHome", "checkClaude({ ...await open(), claudeHome", /"claude check" opens the pool/u);
    fails("commands.mjs", "return { records: createRecords(cloudRoot),", "return { setting: await readCloudSetting(configPath), records: createRecords(cloudRoot),", /near\(\) reaches the pool/u);
  } },
];
