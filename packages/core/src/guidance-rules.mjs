import path from "node:path";
import { lstat } from "node:fs/promises";
import { listApprovedGuidance, readGuardrailText } from "@aof/work/guardrails";
import { aofDirForConfig } from "./workspace.mjs";
import { matchesGuidanceHash } from "./lock.mjs";
import { workDirFor } from "./aof-gitignore.mjs";

// Keep each directory independent. A single Codex rule with multiple paths
// would put unrelated instructions at the root of the checkout.
export async function projectGuidanceRules(configPath, config) {
  const projectRoot = path.dirname(aofDirForConfig(path.resolve(configPath)));
  const workDir = workDirFor(projectRoot, config);
  const approved = await listApprovedGuidance({ projectRoot, workDir });
  return projectRules(approved, configPath);
}

function projectRules(approved, configPath) {
  return approved.flatMap(({ source, revision, proposal: { guidance } }) => {
    if (!guidance.rule) return [];
    const id = "aof-guidance-" + source.toLowerCase().replaceAll("/", "-");
    return guidance.paths.map((selector, index) => {
      // Approved paths have a literal directory before the first wildcard.
      const glob = selector.includes("*");
      const directory = glob ? selector.slice(0, selector.lastIndexOf("/", selector.indexOf("*"))) : selector;
      return {
        kind: "rule", id: index ? id + "-" + (index + 1) : id,
        runtimes: ["claude", "codex"],
        paths: [glob ? selector : selector + "/**"],
        overrides: { codex: { paths: [directory] } },
        body: [
          "For " + guidance.decisions.join(", ") + " during " + guidance.phases.join(", ") + " in `" + selector + "`.",
          guidance.rule,
        ].join("\n\n"),
        _aofSource: { scope: "local", configPath, guidance: { source, revision, selector } },
      };
    });
  });
}

// A single missing selector is a lapse, even when the other paths still
// deliver the rule. Codex may share a managed block with other rules.
export async function guidanceDelivery(workspace, source) {
  const inspect = await guidanceInspector(workspace);
  return inspect(source);
}

// Share one render plan across a single inventory, never across requests.
export async function guidanceInspector(workspace) {
  const { projectRoot, config, configPath } = workspace;
  const { createRenderPlan } = await import("./render-plan.mjs");
  const { checkCodexTarget, guidanceBlockState } = await import("./codex-settings.mjs");
  const projected = projectRules(await listApprovedGuidance(workspace), configPath);
  const runtimes = ["claude", "codex"];
  const local = (config.resources ?? []).filter(rule => rule.kind === "rule" && !rule._aofSource?.guidance)
    .map(rule => ({ runtimes, ...rule }));
  const plan = await createRenderPlan({ resources: [...local, ...projected] }, { targetDir: projectRoot, runtimes });
  return async source => {
    const ids = new Set(projected.filter(rule => rule._aofSource.guidance.source === source).map(rule => rule.id));
    const delivery = {};
    for (const runtime of runtimes) {
      const remaining = new Set(ids);
      let state = ids.size ? "current" : "absent";
      for (const output of plan) {
        if (output.runtime !== runtime || !output.resource?.guidance) continue;
        const matched = (output.sources ?? [output.resource]).filter(rule => rule.guidance && ids.has(rule.id));
        if (!matched.length) continue;
        for (const rule of matched) remaining.delete(rule.id);
        const found = await inspect(output);
        if (found === "absent") { state = "absent"; break; }
        if (found === "stale") state = "stale";
      }
      delivery[runtime] = remaining.size ? "absent" : state;
    }
    return delivery;
  };

  async function inspect(output) {
    try {
      await checkCodexTarget(output, { targetDir: projectRoot });
      const stat = await lstat(output.absolutePath);
      if (!stat.isFile() || stat.nlink !== 1) return "stale";
      const text = await readGuardrailText(projectRoot, output.path.split(path.sep).join("/"), 1024 * 1024);
      if (text === null) return "absent";
      if (output.runtime === "codex") return guidanceBlockState(output, text);
      return matchesGuidanceHash(text, output.hash) ? "current" : "stale";
    } catch (error) {
      return error.code === "ENOENT" ? "absent" : "stale";
    }
  }
}
