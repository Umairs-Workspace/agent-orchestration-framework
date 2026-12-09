import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadBundle, renderBundleOutputsWithConfig } from "../../../packages/core/src/work/bundle.mjs";

const commands = ["continue", "refine", "review", "verify"];
const marker = "<!-- aof-prompt-version: 2 -->";
const contract = ".codex/aof/workflows/workflow-contract-v2.md";
const overlayFile = new URL("../../../packages/acd/assets/v2/bundle.json", import.meta.url);

function render(config, change) {
  const readOverlay = () => {
    const overlay = JSON.parse(readFileSync(overlayFile, "utf8"));
    change?.(overlay);
    return overlay;
  };
  const bundle = loadBundle({ config, readOverlay });
  return new Map(renderBundleOutputsWithConfig(bundle, config, { runtimes: ["codex"] })
    .map(({ path, content }) => [path.replaceAll("\\", "/"), content]));
}

function checkLifecycle(files) {
  assert.ok(files.has(contract), contract);
  for (const command of commands) {
    const dir = `.agents/skills/aof-${command}`;
    const entry = files.get(`${dir}/SKILL.md`);
    assert.ok(entry.includes(marker) && entry.includes(contract) && entry.includes("procedure.md"), command);
    assert.ok(files.get(`${dir}/procedure.md`)?.includes(marker), `${command} procedure needs the v2 marker`);
  }
}

function checkReview(files) {
  assert.ok(!files.has(".codex/agents/aof-judge.toml"), "unexpected Codex judge TOML");
  assert.match(files.get(contract), /inline self-review/u);
  assert.match(files.get(contract), /fresh Codex session/u);
}

export const archTests = [
  { name: "arch/FF-22701 Codex v2 installs four native skills and their versioned attachments", run() {
    const legacy = render({});
    assert.deepEqual(render({ version: 1 }), legacy);
    assert.ok(!legacy.has(contract));
    checkLifecycle(render({ version: 2 }));
    const stale = render({ version: 2 }, overlay => {
      overlay.replace.find(member => member.id === "review").variants.codex.associatedFiles[0].file = "variants/codex/workflow.md";
    });
    assert.throws(() => checkLifecycle(stale), /review procedure needs the v2 marker/u);
  } },
  { name: "arch/FF-22702 Codex review follows the installed route even with a judge model pin", run() {
    const config = { version: 2, work: { agents: { runtimes: { codex: { models: { "aof-judge": "gpt-6.2-sol" } } } } } };
    checkReview(render(config));
    const exposed = render(config, overlay => overlay.add.find(member => member.id === "aof-judge").runtimes.push("codex"));
    assert.throws(() => checkReview(exposed), /unexpected Codex judge TOML/u);
  } },
];
