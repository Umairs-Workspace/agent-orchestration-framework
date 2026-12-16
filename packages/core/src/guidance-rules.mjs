import path from "node:path";
import { listApprovedGuidance } from "@aof/work/guardrails";
import { aofDirForConfig } from "./workspace.mjs";
import { workDirFor } from "./aof-gitignore.mjs";

// Keep each directory independent. A single Codex rule with multiple paths
// would put unrelated instructions at the root of the checkout.
export async function projectGuidanceRules(configPath, config) {
  const projectRoot = path.dirname(aofDirForConfig(path.resolve(configPath)));
  const workDir = workDirFor(projectRoot, config);
  const approved = await listApprovedGuidance({ projectRoot, workDir });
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
