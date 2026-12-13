import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { promptVersionFromConfig } from "@aof/contracts/agent-mode";
import { commandError } from "@aof/contracts/error";

const remedy = "Run `aof work update` in this project to refresh its installed AOF assets.";
const missing = target => commandError(`Missing native asset: ${target}. ${remedy}`, "runtime-asset-missing", 409);
const incompatible = target => commandError(`Incompatible installed Codex asset: ${target}. ${remedy}`, "runtime-asset-incompatible", 409);

async function readAsset(target) {
  try { return await readFile(target, "utf8"); } catch { throw missing(target); }
}

const reviewGuides = ["reporting-bar", "structural-review", "behavioural-review"];
const guides = {
  refine: ["contract", "framing"],
  build: ["build", ...reviewGuides],
  review: ["build", ...reviewGuides],
  verify: ["build", "framing"],
};
const canonical = text => text.replaceAll("\r\n", "\n");

// The loop checks before minting a run; each drive checks again in its own checkout.
export async function validateNativeAssets(cwd, phase, config, { managedCodexAssets, lens } = {}) {
  const skills = path.join(cwd, ".agents", "skills");
  const procedure = path.join(skills, `aof-${phase}`, "SKILL.md");
  if (promptVersionFromConfig(config) === 2 && Object.hasOwn(guides, phase)) {
    const inventory = await managedCodexAssets(config);
    const check = async file => {
      const target = path.join(cwd, file);
      const installed = await readAsset(target);
      const expected = inventory.get(file);
      if (expected == null || canonical(installed) !== canonical(expected)) throw incompatible(target);
    };
    for (const name of phase === "review" ? ["review", "build"] : [phase]) {
      await check(`.agents/skills/aof-${name}/SKILL.md`);
      await check(`.agents/skills/aof-${name}/procedure.md`);
    }
    await check(".codex/aof/workflows/workflow-contract-v2.md");
    for (const guide of guides[phase]) await check(`.aof/guides/${guide}.md`);
    if (lens === "security") await check(".aof/guides/security.md");
    const reviewGuidance = phase === "review"
      ? "Follow the installed $aof-review procedure and its structural-review, behavioural-review and reporting-bar guide references in this fresh Codex review session."
      : undefined;
    return { procedure, role: null, roleInstructions: "", reviewGuidance };
  }
  const skill = await readAsset(procedure);
  if (!skill.includes("aof-runtime: codex")) throw incompatible(procedure);
  for (const [mention, target] of [["procedure.md", path.join(path.dirname(procedure), "procedure.md")], ["workflow-contract.md", path.join(cwd, ".codex/aof/workflows/workflow-contract.md")]]) {
    if (skill.includes(mention)) try { await access(target); } catch { throw missing(target); }
  }
  const role = phase === "review" ? "aof-qa" : null;
  const roleInstructions = role == null ? "" : await readAsset(path.join(cwd, ".codex", "agents", `${role}.toml`));
  return { procedure, role, roleInstructions };
}
