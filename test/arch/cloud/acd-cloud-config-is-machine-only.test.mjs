// FF-02 (ADR-002): `cloud` holds commands that run with the operator's sign-ins, and a project's config arrives
// with a clone. So one module reads the key, from one path, and core gives it the machine's.
import assert from "node:assert/strict";
import { eachNode, plant, sources, ts } from "./support.mjs";

function violations(files) {
  const found = [];
  for (const file of files) {
    eachNode(file, (node) => {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text : ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression) ? node.argumentExpression.text : null;
      if (key === "cloud" && file.rel !== "settings.mjs") found.push(`${file.rel}: reads a "cloud" key`);
      if (!ts.isCallExpression(node)) return;
      const call = node.expression.getText();
      if (call === "readCloudSetting" && node.arguments[0]?.getText() !== "configPath") found.push(`${file.rel}: reads the setting from ${node.arguments[0]?.getText()}`);
      if (call === "createCloudCommands") {
        const path = node.arguments[0].properties.find((property) => property.name?.getText() === "configPath")?.initializer?.getText();
        const home = /const (\w+) = workspace\.globalWorkspacePaths\(\{ env \}\);/u.exec(file.text)?.[1];
        if (home == null || path !== `${home}.configPath`) found.push(`${file.rel}: gives the cloud commands ${path}`);
      }
    });
  }
  return found;
}

export const archTests = [
  { name: "arch/cloud FF-02: the cloud key is read once, from the machine's own config", run: async () => {
    const files = await sources({ all: true });
    assert.deepEqual(violations(files), []);
    assert.equal(files.filter((file) => /createCloudCommands\(\{\n/u.test(file.text) && !file.text.includes("export function createCloudCommands")).length, 1, "core builds the commands in one place");
  } },
  { name: "arch/cloud FF-02: seen to fail when a project's config is read, or handed over as the machine's", run: async () => {
    const files = await sources({ all: true });
    assert.deepEqual(violations(plant(files, "run.mjs", "resolveWorktreePrepare(workspace.config,", "resolveWorktreePrepare(workspace.config.cloud,")), ['run.mjs: reads a "cloud" key']);
    assert.equal(violations(plant(files, "commands.mjs", "readCloudSetting(configPath)", "readCloudSetting(ctx.workspace.configPath)")).length, 1);
    assert.equal(violations(plant(files, "packages/core/src/application/assemble.mjs", "configPath: cloudHome.configPath,", "configPath: project.configPath,")).length, 1);
  } },
];
