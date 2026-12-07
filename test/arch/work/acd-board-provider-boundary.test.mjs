import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const providerModule = /azure-devops|azure-pipelines|@azure\/|@linear\/|(?:^|\/)boards\//i;
// 219/01 extends FF-20901 as FF-21901: Linear's GraphQL and OAuth endpoints, its credentials path and
// the GraphQL mutation documents its example sends stay in the example too.
const providerDetail = /(?:dev\.azure\.com|visualstudio\.com|x-vss-forcemsapassthrough|workitemsbatch|_apis\/wit\/|account get-access-token|api\.linear\.app|linear\.app\/oauth|credentials[\\/]linear\.json|\b(?:issue|project)(?:Relation)?(?:Create|Update|Delete)\s*\()/i;
const az = /^(?:.*[/\\])?az(?:\.cmd|\.exe)?$/i;

// A project's own board, and the templates @aof/work ships for one (219/ADR-006), hold provider detail.
const providerHomes = [".aof/boards/", "packages/work/assets/boards/"];

function violations(file, source) {
  if (providerHomes.some(home => file.startsWith(home))) return [];
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = [];
  function visit(node) {
    if (ts.isStringLiteralLike(node)) {
      const caller = node.parent;
      const imported = ts.isImportDeclaration(caller) || ts.isExportDeclaration(caller) ||
        (ts.isCallExpression(caller) && (caller.expression.kind === ts.SyntaxKind.ImportKeyword || caller.expression.getText(ast) === "require"));
      const called = ts.isCallExpression(caller) && caller.arguments[0] === node;
      const reason = imported && providerModule.test(node.text) ? "provider import" :
        (providerDetail.test(node.text) || (called && az.test(node.text))) ? "provider-specific call or value" : null;
      if (reason) found.push(`${file}:${ast.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${reason}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return found;
}

export const archTests = [
  { name: "arch/209 FF-20901 provider details stay in the selected project adapter", async run() {
    const files = await readRuntimeFiles(root);
    assert.ok(files.some(file => file.rel === "packages/work/src/store/board-store.mjs"));
    const results = await Promise.all(files.map(async file => violations(file.rel, await readFile(file.path, "utf8"))));
    assert.deepEqual(results.flat(), []);
  } },
  { name: "arch/219 FF-20901 the publish-stream verb and its store module hold no provider code", async run() {
    const files = await readRuntimeFiles(root);
    // 219/05 adds board init and its template module: they name no template and no provider.
    const verb = ["packages/work/src/commands/board-publish-stream.mjs", "packages/work/src/store/board-migration.mjs",
      "packages/work/src/commands/board-init.mjs", "packages/work/src/store/board-templates.mjs"];
    const scanned = files.filter(file => verb.includes(file.rel));
    assert.deepEqual(scanned.map(file => file.rel).sort(), [...verb].sort());
    const results = await Promise.all(scanned.map(async file => violations(file.rel, await readFile(file.path, "utf8"))));
    assert.deepEqual(results.flat(), []);
    for (const file of scanned) assert.doesNotMatch(await readFile(file.path, "utf8"), /azure|linear/i, `${file.rel} names no provider`);
  } },
  { name: "arch/219 FF-21901 catches a Linear endpoint, GraphQL document, OAuth endpoint or credentials path in shared code", run() {
    const text = [
      'const endpoint = "https://api.linear.app/graphql";',
      'const token = "https://api.linear.app/oauth/token";',
      'const file = ".aof/credentials/linear.json";',
      'const document = "mutation M($id: String!) { issueUpdate(id: $id, input: {}) { success } }";',
      'import { LinearClient } from "@linear/sdk";',
    ].join("\n");
    assert.deepEqual(violations("packages/work/src/commands/probe.mjs", text), [1, 2, 3, 4].map(line => `packages/work/src/commands/probe.mjs:${line}: provider-specific call or value`)
      .concat("packages/work/src/commands/probe.mjs:5: provider import"));
    assert.deepEqual(violations(".aof/boards/linear/adapter.mjs", text), [], "the project's own adapter holds them");
    assert.deepEqual(violations("packages/work/assets/boards/linear/adapter.mjs", text), [], "the shipped Linear template holds them (219/ADR-006)");
  } },
  { name: "arch/209 FF-20901 catches a provider import and CLI invocation in shared code", run() {
    const text = 'import azure from "azure-devops-node-api";\nspawn("az", ["account", "get-access-token"]);';
    assert.deepEqual(violations("packages/work/src/commands/probe.mjs", text), [
      "packages/work/src/commands/probe.mjs:1: provider import",
      "packages/work/src/commands/probe.mjs:2: provider-specific call or value",
    ]);
    assert.deepEqual(violations(".aof/boards/azure-devops/adapter.mjs", text), []);
  } },
  { name: "arch/219 FF-21901 Linear detail lives in the shipped template, and the runtime scan never reaches it", async run() {
    const files = await readRuntimeFiles(root);
    assert.ok(!files.some(file => file.rel.startsWith("packages/work/assets/")), "the runtime scan covers src and bin, never a package's assets");
    const template = await readFile(new URL("../../../packages/work/assets/boards/linear/graphql.mjs", import.meta.url), "utf8");
    assert.match(template, /api\.linear\.app/, "the Linear template is where the endpoint lives");
  } },
];
