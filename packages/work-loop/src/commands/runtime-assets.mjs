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

// The loop checks before minting a run; each drive checks again in its own checkout.
export async function validateNativeAssets(cwd, phase, config) {
  const skills = path.join(cwd, ".agents", "skills");
  const procedure = path.join(skills, `aof-${phase}`, "SKILL.md");
  if (phase === "review" && promptVersionFromConfig(config) === 2) {
    for (const command of ["review", "continue"]) {
      for (const file of ["SKILL.md", "procedure.md"]) {
        const target = path.join(skills, `aof-${command}`, file);
        const text = await readAsset(target);
        const nativeEntry = file !== "SKILL.md" || text.includes("aof-runtime: codex");
        if (!nativeEntry || !/^<!-- aof-prompt-version: 2 -->$/mu.test(text)) throw incompatible(target);
      }
    }
    for (const asset of [".codex/aof/workflows/workflow-contract-v2.md", ".aof/guides/reporting-bar.md", ".aof/guides/structural-review.md", ".aof/guides/behavioural-review.md"]) {
      await readAsset(path.join(cwd, asset));
    }
    return { procedure, role: null, roleInstructions: "", reviewGuidance: "Follow the installed $aof-review procedure and its structural-review, behavioural-review and reporting-bar guide references in this fresh Codex review session." };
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
