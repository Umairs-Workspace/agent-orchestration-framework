// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createWorkDoctor } from "@aof/work/doctor";
import { projectExecution } from "@aof/work-graph/record";
import { createExamplesStoryProbe, EXAMPLES_BUDGET_ROWS } from "@aof/specification-by-example/story-probe";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { LOCAL_CONFIG_FILE } from "@aof/contracts/local-config";
import { AUTO_APPROVE_OFF, loopAutoApproveFromConfig } from "@aof/contracts/loop-bounds";

// 199 — THE LOCAL-CONFIG LANE. `.aof/aof.config.local.json` is one person's settings; `aof work init`
// and `update` keep it in `.aof/.gitignore`, but a file added before that, or with `git add -f`, is
// tracked anyway, and then every pull imposes one person's settings on everyone. The lane says so,
// once, anchored at the work directory as the operator lane is, and names the fix.
export const CONFIG_LOCAL_TRACKED = "config-local-tracked";
const LOCAL_CONFIG_FACTS = "localConfig";

// The impure edge, read by the doctor command before the engine runs: is this checkout's local file
// tracked? Git is asked only when the file exists; no git, or no repository, reads as untracked.
function readLocalConfigFacts(workspace) {
  const aofDir = workspace?.aofDir;
  if (typeof aofDir !== "string" || aofDir === "") return null;
  const file = path.join(aofDir, LOCAL_CONFIG_FILE);
  if (!existsSync(file)) return { file, tracked: false };
  const asked = spawnSync("git", ["ls-files", "--error-unmatch", "--", LOCAL_CONFIG_FILE], { cwd: aofDir, encoding: "utf8", timeout: 30_000 });
  const shown = path.relative(workspace.projectRoot ?? path.dirname(aofDir), file).replaceAll("\\", "/");
  return { file, shown, tracked: asked.status === 0 };
}

function localConfigGroup(snapshot, ctx = {}) {
  const facts = ctx.extensions?.[LOCAL_CONFIG_FACTS];
  if (facts?.tracked !== true || typeof snapshot?.workDir !== "string") return [];
  return [{
    code: CONFIG_LOCAL_TRACKED,
    severity: "warn",
    path: snapshot.workDir,
    file: facts.file,
    message: `${facts.shown} is tracked by git, so one person's settings reach everyone who pulls. Stop tracking it and keep the file: git rm --cached ${facts.shown} (aof work update keeps it in .aof/.gitignore).`,
  }];
}

// 215 — THE AUTO-APPROVE LANE. A loop lane meets claude's folder-trust prompt when the repository's main
// checkout is not trusted, and its MCP prompt when the project's `.mcp.json` names a server nobody has
// decided; no one is there to answer either, so the lane stops. The opt-in is off by default, so this
// lane is how a workspace finds that out before a loop is started: one warning, anchored at the work
// directory, naming the folder, the undecided servers and the command that answers them. Read through
// claude-trust's own reader, never a second parser of claude's config. A machine with no claude config
// at all has no claude to stop, and an unreadable one is the claude-trust degrade's, so neither warns.
export const AUTO_APPROVE_UNDECLARED = "auto-approve-undeclared";
const AUTO_APPROVE_FACTS = "autoApprove";

function autoApproveGroup(snapshot, ctx = {}) {
  const facts = ctx.extensions?.[AUTO_APPROVE_FACTS];
  if (facts == null || facts.configPresent !== true || facts.fault != null || typeof snapshot?.workDir !== "string") return [];
  const untrusted = facts.trusted !== true && facts.optInTrust !== true;
  if (!untrusted && facts.undecided.length === 0) return [];
  const asks = [
    untrusted ? `claude does not trust ${facts.root}` : null,
    facts.undecided.length > 0 ? `${facts.undecided.join(", ")} ${facts.undecided.length === 1 ? "is" : "are"} undecided MCP server${facts.undecided.length === 1 ? "" : "s"} for it` : null,
  ].filter(Boolean);
  const servers = facts.undecided.length > 0 ? " --enable <server> --decline <server>" : "";
  return [{
    code: AUTO_APPROVE_UNDECLARED,
    severity: "warn",
    path: snapshot.workDir,
    root: facts.root,
    undecided: facts.undecided,
    message: `A loop lane here would stop on a claude prompt no one is there to answer: ${asks.join(", and ")}. Run \`aof work auto-approve${facts.optInTrust ? "" : " --trust"}${servers}\` to let lanes on this machine answer it (it writes .aof/${LOCAL_CONFIG_FILE}), or run \`claude\` once in ${facts.root} and answer it yourself.`,
  }];
}

export function assembleWorkDoctor({ claudeTrustServices, runStoreServices, workDoctorDiagramsServices, workDoctorExamplesServices, workDoctorPracticesServices = null, configInspectServices, provideWorkExamplesAnswers }) {
  // Core composition for work-owned doctor services.

  const { readRuns } = runStoreServices;
  const { diagramsGroup, diagramListing } = workDoctorDiagramsServices;
  const { examplesGroup } = workDoctorExamplesServices;
  // 193/ADR-006 §5 — the operator lane, its own check group, right after the examples lane.
  const { operatorGroup } = workDoctorExamplesServices;
  // 192/ADR-006 §2 — the practice-render lane, appended beside the examples lane; silent without its facts.
  const practiceRenderGroup = workDoctorPracticesServices?.practiceRenderGroup ?? null;
  const { examplesEnabledFromConfig } = configInspectServices;
  // Deferred: the answers collector is assembled after the doctor; the probe calls it only at run time.
  const collectAnswers = async (...args) => (await provideWorkExamplesAnswers()).collectAnswers(...args);
  // 135/ADR-001 §3 — specification by example composed into the engine's three neutral seams.
  const { storyProbe } = createExamplesStoryProbe({ examplesEnabledFromConfig, collectAnswers });

  const {
    CHECK_GROUPS,
    CONVENTION_DOCS,
    budgetsFromConfig,
    buildSnapshot,
    doctorWork,
    duplicateDriverNumberGroup,
    inScope,
    isDependTarget,
    isDriver,
    orphanFolderGroup,
    siblingDependencyNumber,
    staleWindowFromConfig,
  } = createWorkDoctor({ projectExecution, readRuns, diagramsGroup, diagramListing, storyProbe, budgetRows: EXAMPLES_BUDGET_ROWS, extensionGroups: [examplesGroup, operatorGroup, ...(practiceRenderGroup ? [practiceRenderGroup] : []), localConfigGroup, autoApproveGroup] });

  // 215 — the auto-approve lane's facts: the repository's approvals as claude has them, less what the
  // opt-in already answers. A malformed opt-in is config validation's to report, and reads as off here.
  async function readAutoApproveFacts(workspace) {
    if (typeof workspace?.projectRoot !== "string" || claudeTrustServices?.readRepositoryApprovals == null) return null;
    const autoApprove = loopAutoApproveFromConfig(workspace) ?? AUTO_APPROVE_OFF;
    const approvals = await claudeTrustServices.readRepositoryApprovals(workspace.projectRoot, { autoApprove });
    return { ...approvals, optInTrust: autoApprove.trust === true };
  }

  // What the doctor command hands the engine as `extensions`: every core lane's facts, each under its own key.
  const readPracticeFacts = workDoctorPracticesServices?.readExtensionFacts ?? null;
  async function readExtensionFacts(workspace) {
    return { ...(readPracticeFacts ? await readPracticeFacts(workspace) : {}), [LOCAL_CONFIG_FACTS]: readLocalConfigFacts(workspace), [AUTO_APPROVE_FACTS]: await readAutoApproveFacts(workspace) };
  }

  return { readExtensionFacts, CHECK_GROUPS, CONVENTION_DOCS, budgetsFromConfig, buildSnapshot, doctorWork, duplicateDriverNumberGroup, inScope, isDependTarget, isDriver, orphanFolderGroup, siblingDependencyNumber, staleWindowFromConfig };
}
