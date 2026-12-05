// FF-21903 (219/ADR-006) — every board template @aof/work ships loads with the shared definition
// loader: its definition validates, and each declared operation and capability names a callable
// adapter export. The golden lanes read the shipped definitions, not a fixture copy, and the
// board-init verb and its template module name no template and no provider.
import assert from "node:assert/strict";
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadBoardDefinition } from "../../../packages/work/src/store/board-definition.mjs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const templatesDir = path.join(root, "packages", "work", "assets", "boards");

// Installs a template folder into a scratch project and loads it as `board init` would.
async function loadTemplate(dir, name, edit) {
  const project = await mkdtemp(path.join(os.tmpdir(), "aof-ff21903-"));
  try {
    const target = path.join(project, ".aof", "boards", name);
    await cp(dir, target, { recursive: true });
    if (edit) await edit(target);
    return await loadBoardDefinition({ projectRoot: project }, `.aof/boards/${name}/board.yaml`);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}

export const archTests = [
  { name: "arch/219 FF-21903 every shipped board template loads with the shared definition loader", async run() {
    const names = (await readdir(templatesDir, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
    assert.deepEqual(names, ["azure-devops", "linear"]);
    for (const name of names) {
      const board = await loadTemplate(path.join(templatesDir, name), name);
      for (const operation of ["readItems", "readChanges", "applyChanges", "accessProbe", "setup"]) {
        assert.equal(typeof board[operation], "function", `${name} binds ${operation}`);
      }
      const meta = await readFile(path.join(templatesDir, name, "template.yaml"), "utf8");
      assert.match(meta, /^description: \S/mu, `${name} describes itself in template.yaml`);
    }
  } },
  { name: "arch/219 FF-21903 catches a template whose capability names no adapter export", async run() {
    await assert.rejects(loadTemplate(path.join(templatesDir, "linear"), "linear", async target => {
      const file = path.join(target, "board.yaml");
      await writeFile(file, (await readFile(file, "utf8")).replace("setup: setup", "setup: prepareTheBoard"));
    }), { code: "work-board-definition-invalid", message: /setup requires a callable export named prepareTheBoard/u });
  } },
  { name: "arch/219 FF-21903 the golden lanes read the shipped definitions, and init names no template", async run() {
    const fixtures = path.join(root, "test", "golden", "fixtures", "work-stream");
    const entries = await readdir(fixtures);
    assert.ok(!entries.includes("linear") && !entries.includes("azure-devops"), "no fixture copy of a shipped template");
    const selector = await readFile(path.join(fixtures, "file-adapter.mjs"), "utf8");
    for (const name of ["linear", "azure-devops"]) assert.ok(selector.includes(`packages/work/assets/boards/${name}/board.yaml`), `the lanes load the ${name} template`);
    for (const rel of ["packages/work/src/commands/board-init.mjs", "packages/work/src/store/board-templates.mjs"]) {
      assert.doesNotMatch(await readFile(path.join(root, rel), "utf8"), /linear|azure/iu, `${rel} names no template or provider`);
    }
  } },
];
