// The in-process command registry — the single source of truth for every work
// operation, the SPINE both faces couple through (ADR-002). The CLI is a thin
// `argv → invoke → render`/`--json` face; each UI server is a thin
// `transport → invoke → project` face. Both call this SAME core in-process —
// never a per-request subprocess (ADR-001).
//
// A Command is the frozen shape:
//   {
//     id:    string,                       // the registry key, e.g. "work:doc"
//     input: <JSONSchema>,                 // plain serialisable data only
//     run:   async (input, ctx) => result, // the operation; returns basis-NEUTRAL
//                                          //   data (raw absolute paths, or list's
//                                          //   dir as listStream emits it) — NO
//                                          //   displayPath/relativise inside run.
//     cli:   { argv, render, json },       // the CLI face adapter (argv → input,
//                                          //   human render, --json projection).
//   }
//
//   ctx = { workspace } where workspace is the loadWorkspace result
//   { workDir, config, projectRoot, configPath }.
//
// Path-display projection is a FACE adapter, NOT command logic: the board face
// relativises raw paths to projectRoot + forward-slash; the CLI face relativises
// to process.cwd() (path.relative, OS separators). Basis-neutral results let each
// face project losslessly — the keystone that makes byte-for-byte on both faces
// achievable on Windows separators (ADR-002).
import { createServerContribution } from "@aof/server/commands";
import { createResyncContribution } from "@aof/mesh/commands";
import { boardAccessAliasCommand, boardAccessCommand, boardPublishCommand, boardPublishStreamCommand, boardPullCommand, boardPushCommand, boardResyncAliasCommand, boardResyncCommand, createBoardInitCommand, createWorkContribution } from "@aof/work/commands";
import { createWorkLoopContribution, createTriggerContribution, createDispatchContribution } from "@aof/work-loop/commands";
import { createWorkGraphContribution } from "@aof/work-graph/commands";
import { createKnowledgeContribution } from "@aof/knowledge/commands";
import { createCommandRegistry } from "@aof/contracts/commands";
// work:debt — see ./commands/debt.mjs's header.
import { debtCommand } from "@aof/work/commands/debt";
// project:provision — 12/ADR-003 — see ./commands/project-provision.mjs's header.
import { issuesCommands } from "../../commands/issues.mjs";
import { projectProvisionCommand } from "../../commands/project-provision.mjs";
// diagram:* — @aof/diagrams' own contribution, registered as one unit core can leave out.
import { createDiagramsContribution } from "@aof/diagrams/contribution";
// The integrations' verbs — 169/ADR-003: each arrives through its contribution in the one registry,
// built from the same injected services (git, the work validator, the error and JSON helpers).
import { INTEGRATIONS } from "../../integrations.mjs";
// 198/01 Q11 — a practice's contribution may carry verbs too (`@aof/design-system`'s three), assembled
// exactly as an integration's are, from the same injected services.
import { PRACTICES } from "../../practices.mjs";
import { defaultGitExec } from "@aof/execution/worktrees";
import { commandError as integrationCommandError } from "@aof/contracts/error";
import { readJson as integrationReadJson } from "@aof/foundation/fs";
import { useHeadroomCommand, unuseHeadroomCommand } from "../../commands/headroom.mjs";
// work:orchestrator / work:delegation / work:delegation-model — m42 — see ./commands/orchestrator-delegation.mjs's header.
import { workAdviseCommand } from "../../commands/advise.mjs";
import { workOrchestratorCommand, workDelegationCommand, workDelegationModelCommand } from "../../commands/orchestrator-delegation.mjs";
import { planningInitCommand } from "../../commands/planning-init.mjs";
import { assetsCleanCommand } from "../../commands/assets/clean.mjs";
import { packagesAddCommand } from "../../commands/packages-add.mjs";
import { packagesRemoveCommand } from "../../commands/packages-remove.mjs";

// 169/ADR-007 — an integration that writes to the aof home (`~/.aof`, or AOF_GLOBAL_HOME) or reads
// its own package's files is handed both (and, 169/ADR-008, a zip writer), lazily, so a CLI path that never runs such a verb loads
// neither module (FF-16004).
async function integrationAofHome() {
  const { defaultGlobalWorkspaceDir } = await import("../../paths.mjs");
  return defaultGlobalWorkspaceDir();
}

async function integrationReadPackageAsset(packageName, relativePath) {
  const { packageAssetClass, readAssetText } = await import("../../asset-base.mjs");
  return readAssetText(packageAssetClass(packageName), relativePath);
}

// 219/ADR-006 — the board templates @aof/work ships, through its package asset class.
async function boardTemplatesDir() {
  const { assetPath, packageAssetClass } = await import("../../asset-base.mjs");
  return assetPath(packageAssetClass("@aof/work"), "boards");
}

// 169/ADR-008 — core's deterministic stored-zip writer (165/ADR-005), for an integration that ships one.
async function integrationZipFiles(fileMap) {
  const { zipStored } = await import("../../planning/stored-zip.mjs");
  return zipStored(fileMap);
}

// One command contribution per registered integration — or practice (198/01 Q11) — that ships verbs,
// named by its package. Each is handed the shared services and, when it composes its own (chore 175),
// what its `services` built.
export function integrationContributions(services, integrations = INTEGRATIONS, built = {}) {
  return integrations
    .filter((integration) => typeof integration.commands === "function")
    .map((integration) => Object.freeze({ name: integration.name, commands: Object.freeze(integration.commands(services, built[integration.id])) }));
}

export function assembleCommandCore({ cloudCommands, sessionsCleanupCommand, commandsGraphImpactServices, commandsMeshContributionServices, workServices, commandsListServices, commandsControlsShowServices, commandsControlsMapServices, commandsControlsCheckServices, commandsControlsDocumentServices, commandsControlsRecordServices, commandsContinueServices, commandsDriveServices, commandsLoopServices, commandsStartServices, commandsResyncServices, commandsDocServices, commandsTasksServices, commandsValidateServices, commandsNextServices, commandsDispatchServices, commandsFeedbackServices, commandsDoctorServices, commandsAuditServices, commandsTriggerServices, commandsGradeServices, commandsRatchetServices, commandsCountersServices, commandsGraphBuildServices, commandsGraphQueryServices, commandsGraphTriageServices, commandsGraphExportServices, commandsGraphImportServices, commandsGraphFetchServices, commandsGraphPublishServices, commandsGraphPruneServices, commandsTestServices, commandsImportMilestoneServices, commandsMigrateFolderServices, integrationsServicesServices, diagramsRasterizeServices, commandsRunStartServices, commandsRunCompleteServices, commandsRunStatusServices, commandsItemStatusServices, commandsRegressionGateServices, commandsRunRetryServices, commandsResumeServices, commandsAssessServices, commandsGraphServeServices, commandsDiagramPlanServices, commandsDiagramExportServices, commandsDiagramFileServices, commandsMessagingMessagingServices, commandsWorkUiServices, commandsAssetsUiServices, commandsFindServices, commandsObserveServices, commandsWorkMemoryServices, commandsInitUpdateServices, commandsProjectInitServices, commandsInsertMilestoneServices, commandsInsertUatServices, commandsInsertStoryServices, commandsInsertChoreServices, commandsPrototypeServices, commandsPromoteServices, commandsArchiveServices, commandsAutoApproveServices, commandsRenumberServices, commandsPromoteGapToChoreServices, commandsPromoteFindingToChoreServices, commandsUpgradeServices, commandsAssetsListServices, commandsPackagesListServices, commandsProjectShowServices, commandsAssetsShowServices, commandsAssetsAddServices, commandsAssetsRemoveServices, commandsAssetsRefsServices, commandsAssetsValidateServices, commandsAssetsApplyServices, commandsPackagesShowServices, commandsPackagesValidateServices, commandsPackagesInstallServices, commandsProjectValidateServices, commandsProjectDoctorServices, commandsProjectMigrateServices }) {

  const { meshContribution } = commandsMeshContributionServices;
  const { loadWorkspace } = workServices;
  const { listCommand } = commandsListServices;
  const { controlsShowCommand } = commandsControlsShowServices;
  const { controlsMapCommand } = commandsControlsMapServices;
  const { createControlsCheckCommand } = commandsControlsCheckServices;
  // work:controls-document — 78/ADR-002, 52/FF-5201, chore 64, 52/FF-5202, 228/ADR-006 — see ./commands/controls-document.mjs's header.
  const { controlsDocumentCommand } = commandsControlsDocumentServices;
  // work:controls-record — 52/FF-5201, 78/ADR-008, 52/FF-5202, 228/ADR-006 — see ./commands/controls-record.mjs's header.
  const { controlsRecordCommand } = commandsControlsRecordServices;
  const { buildDoorCommand } = commandsContinueServices;
  const { refineDoorCommand } = commandsContinueServices;
  const { verifyDoorCommand } = commandsContinueServices;
  // work:drive-refine / work:drive-continue / work:drive-verify — see ./commands/drive.mjs's header.
  const { refineDriverCommand } = commandsDriveServices;
  const { buildDriverCommand } = commandsDriveServices;
  const { verifyDriverCommand } = commandsDriveServices;
  // work:drive-repair — see ./commands/drive.mjs's header.
  const { repairDriverCommand } = commandsDriveServices;
  const { loopCommand } = commandsLoopServices;
  // work:resync — m43 — see ./commands/resync.mjs's header.
  const { resyncCommand } = commandsResyncServices;

  const { docCommand } = commandsDocServices;
  const { tasksCommand } = commandsTasksServices;
  const { validateCommand } = commandsValidateServices;
  const { nextCommand } = commandsNextServices;
  // work:dispatch — see ./commands/dispatch.mjs's header.
  const { dispatchCommand } = commandsDispatchServices;
  const { feedbackCommand } = commandsFeedbackServices;
  // work:doctor — 15/ADR-001 — see ./commands/doctor.mjs's header.
  const { doctorCommand } = commandsDoctorServices;
  // work:audit — 66/ADR-004 §2, 54/ADR-003 §4, 59/ADR-008 §1 — see ./commands/audit.mjs's header.
  const { auditCommand } = commandsAuditServices;
  // work:trigger — 63/ADR-001, 62/ADR-005 §1, 53/ADR-005, 63/ADR-008 §7, 59/ADR-008 §1 — see ./commands/trigger.mjs's header.
  const { triggerCommand } = commandsTriggerServices;
  // work:grade — 54/ADR-003 §2, 54/ADR-003 §4 — see ./commands/grade.mjs's header.
  const { gradeCommand } = commandsGradeServices;
  // work:ratchet — see ./commands/ratchet.mjs's header.
  const { ratchetCommand } = commandsRatchetServices;
  // work:counters — see ./commands/counters.mjs's header.
  const { countersCommand } = commandsCountersServices;
  // graph:build — see ./commands/graph/build.mjs's header.
  const { graphBuildCommand } = commandsGraphBuildServices;
  const { graphQueryCommand } = commandsGraphQueryServices;
  const { graphTriageCommand } = commandsGraphTriageServices;
  // graph:impact — 179/ADR-002 — see ./commands/graph/impact.mjs.
  const { graphImpactCommand } = commandsGraphImpactServices;
  // graph:export / graph:import — 166 — see ./commands/graph/export.mjs and ./commands/graph/import.mjs.
  const { graphExportCommand } = commandsGraphExportServices;
  const { graphImportCommand } = commandsGraphImportServices;
  // graph:fetch / graph:publish / graph:prune — 174 — see ./commands/graph/fetch.mjs, publish.mjs and prune.mjs.
  const { graphFetchCommand } = commandsGraphFetchServices;
  const { graphPublishCommand } = commandsGraphPublishServices;
  const { graphPruneCommand } = commandsGraphPruneServices;
  // graph:impact — see ./commands/graph/impact.mjs's header.

  // test — 72/ADR-008 §5, TECH_DEBT item 78, 72/ADR-002 §4, FF-7204 — see ./commands/test.mjs's header.
  const { testCommand, guardrailCommand } = commandsTestServices;

  // import:milestone — 13/ADR-002 — see ./commands/import-milestone.mjs's header.
  const { importMilestoneCommand } = commandsImportMilestoneServices;
  // migrate:folder — see ./commands/migrate-folder.mjs's header.
  const { migrateFolderCommand } = commandsMigrateFolderServices;
  // The integrations' collaborators and what each composed from them — see ./integrations/services.mjs.
  const { collaborators: integrationCollaborators, built: integrationsBuilt } = integrationsServicesServices;
  // 198/02 Q7 — `aof design-system mocks capture` reaches a browser only through these: the
  // rasterizer's page entry and its browser ladder. The package spawns nothing (FF-19804).
  const { rasterizePage, findBrowser } = diagramsRasterizeServices;
  // work:run-start — see ./commands/run-start.mjs's header.
  const { runStartCommand } = commandsRunStartServices;
  const { runCompleteCommand } = commandsRunCompleteServices;
  const { runStatusCommand } = commandsRunStatusServices;
  // work:status — see ./commands/item-status.mjs's header.
  const { itemStatusCommand } = commandsItemStatusServices;
  // work:regression-gate — see ./commands/regression-gate.mjs's header.
  const { regressionGateCommand } = commandsRegressionGateServices;
  // work:run-retry — m09, m19, m21, 08/ADR-004; 229/05 folds the run sweep in — see ./commands/resume.mjs's header.
  const { runRetryCommand } = commandsResumeServices;
  const { answerCommand } = commandsResumeServices;
  // work:approve / work:benchmark — 2026-12-21, plan steps an operator runs by hand — see @aof/work/commands/plan-steps.
  const { approveCommand, benchmarkCommand } = commandsResumeServices;
  // work:rescope — story 257, the story owner's approval that tasks left it — see @aof/work/commands/rescope.
  const { rescopeCommand } = commandsResumeServices;
  // work:questions — 163, the read side of work:answer — see ./commands/questions.mjs's header.
  const { questionsCommand } = commandsResumeServices;
  // work:assess — 229/ADR-002 — see ./commands/assess.mjs's header.
  const { assessCommand } = commandsAssessServices;
  // graph:serve — m42 — see ./commands/graph/serve.mjs's header.
  const { graphServeCommand } = commandsGraphServeServices;
  // diagram:plan — milestone 133 — see ./commands/diagram/plan.mjs's header.
  const { diagramPlanCommand } = commandsDiagramPlanServices;
  // diagram:export — milestone 133 — see ./commands/diagram/export.mjs's header.
  const { diagramExportCommand } = commandsDiagramExportServices;
  // diagram:file — milestone 133 — see ./commands/diagram/file.mjs's header.
  const { diagramFileCommand, diagramSceneCommand, diagramCapabilityCommand } = commandsDiagramFileServices;
  // messaging:init / messaging:enable / messaging:disable / messaging:status / messaging:test — 131/08 — see ./commands/messaging/messaging.mjs's header.
  const { messagingContribution } = commandsMessagingMessagingServices;
  const { workUiCommand } = commandsWorkUiServices;
  const { assetsUiCommand } = commandsAssetsUiServices;
  // work:find — m42, m12 — see ./commands/find.mjs's header.
  const { findCommand } = commandsFindServices;
  const { observeCommand } = commandsObserveServices;
  // memory and its alias work:memory — story 128, 178/ADR-001 — see ./commands/work/memory.mjs's header.
  const { memoryCommand } = commandsWorkMemoryServices;
  const { memoryAliasCommand } = commandsWorkMemoryServices;

  // work:init / work:init-config / work:update — chore 51 — see ./commands/init-update.mjs's header.
  const { harnessCommand } = commandsInitUpdateServices;
  const { workInitCommand } = commandsInitUpdateServices;
  const { workInitConfigCommand } = commandsInitUpdateServices;
  const { workUpdateCommand } = commandsInitUpdateServices;

  const { projectInitCommand } = commandsProjectInitServices;
  // work:insert-milestone — 08/ADR-004 — see ./commands/insert-milestone.mjs's header.
  const { insertMilestoneCommand } = commandsInsertMilestoneServices;
  const { insertUatCommand } = commandsInsertUatServices;
  // work:insert-story — see ./commands/insert-story.mjs's header.
  const { insertStoryCommand } = commandsInsertStoryServices;
  // work:insert-chore — see ./commands/insert-chore.mjs's header.
  const { insertChoreCommand } = commandsInsertChoreServices;
  // work:prototype — 168/ADR-004 — see ./commands/prototype.mjs's header.
  const { prototypeCommand } = commandsPrototypeServices;
  // work:promote — milestone 127 / ADR-003 — see ./commands/promote.mjs's header.
  const { promoteCommand } = commandsPromoteServices;
  // work:archive — milestone 127 / ADR-004 — see ./commands/archive.mjs's header.
  const { renumberCommand } = commandsRenumberServices;
  const { archiveCommand } = commandsArchiveServices;
  // work:auto-approve — 215 — see ./commands/auto-approve.mjs's header.
  const { autoApproveCommand } = commandsAutoApproveServices;
  const { promoteGapToChoreCommand } = commandsPromoteGapToChoreServices;
  // work:promote-finding — see ./commands/promote-finding-to-chore.mjs's header.
  const { promoteFindingToChoreCommand } = commandsPromoteFindingToChoreServices;
  // work:upgrade — see ./commands/upgrade.mjs's header.
  const { upgradeCommand } = commandsUpgradeServices;
  // assets:list — m42 — see ./commands/assets/list.mjs's header.
  const { assetsListCommand } = commandsAssetsListServices;
  const { packagesListCommand } = commandsPackagesListServices;
  const { projectShowCommand } = commandsProjectShowServices;
  // assets:show — m42 — see ./commands/assets/show.mjs's header.
  const { assetsShowCommand } = commandsAssetsShowServices;
  const { assetsAddCommand } = commandsAssetsAddServices;
  const { assetsRemoveCommand } = commandsAssetsRemoveServices;
  const { assetsUseCommand } = commandsAssetsRefsServices;
  const { assetsUnuseCommand } = commandsAssetsRefsServices;

  const { assetsValidateCommand } = commandsAssetsValidateServices;
  const { assetsApplyCommand } = commandsAssetsApplyServices;
  const { packagesShowCommand } = commandsPackagesShowServices;

  const { packagesValidateCommand } = commandsPackagesValidateServices;
  const { packagesInstallCommand } = commandsPackagesInstallServices;
  const { projectValidateCommand } = commandsProjectValidateServices;
  const { projectDoctorCommand } = commandsProjectDoctorServices;
  const { projectMigrateCommand } = commandsProjectMigrateServices;

  // The registry is the ONLY door (ADR-004 inv. 3): the faces obtain the
  // `ctx.workspace` they pass to `invoke` THROUGH the registry, never by importing
  // `work.mjs` directly. Re-exporting `loadWorkspace` here keeps board-ui.mjs's
  // (and the CLI's) sole operation-bearing import the command core.

  const controlsCheckCommand = createControlsCheckCommand({
    hasCommand: (id) => REGISTRY.hasCommand(id),
  });

  // Core assembles feature-owned contributions. Ordered groups retain the existing
  // command/help order while the remaining domains are extracted incrementally.
  const CONTRIBUTIONS = [
    createWorkContribution([
      listCommand,
    ]),
    createWorkGraphContribution({ show: controlsShowCommand, map: controlsMapCommand, check: controlsCheckCommand, document: controlsDocumentCommand, record: controlsRecordCommand }),
    createWorkContribution([
      debtCommand,
      docCommand,
      tasksCommand,
      validateCommand,
      nextCommand,
    ]),
    createDispatchContribution(dispatchCommand),
    createWorkContribution([
      feedbackCommand,
      doctorCommand,
      auditCommand,
    ]),
    createTriggerContribution(triggerCommand),
    createWorkContribution([
      gradeCommand,
      ratchetCommand,
      rescopeCommand,
      countersCommand,
    ]),
    createKnowledgeContribution([
      graphBuildCommand,
      graphQueryCommand,
      graphTriageCommand,
      graphImpactCommand,
      graphExportCommand,
      graphImportCommand,
      graphFetchCommand,
      graphPublishCommand,
      graphPruneCommand,
    ]),
    createWorkContribution([
      testCommand,
      guardrailCommand,
    ]),
    { name: "aof", commands: [
      projectProvisionCommand,
      ...issuesCommands,
    ] },
    createKnowledgeContribution([
      importMilestoneCommand,
    ]),
    createWorkContribution([migrateFolderCommand]),
    ...integrationContributions({ ...integrationCollaborators, commandError: integrationCommandError, gitExec: defaultGitExec, validateWork: commandsValidateServices.validateWork, readJson: integrationReadJson, aofHome: integrationAofHome, readPackageAsset: integrationReadPackageAsset, zipFiles: integrationZipFiles, rasterizePage, findBrowser }, [...INTEGRATIONS, ...PRACTICES], integrationsBuilt),
    createWorkContribution([
      runStartCommand,
      runCompleteCommand,
      boardPublishCommand,
      boardPublishStreamCommand,
      createBoardInitCommand({ templatesDir: boardTemplatesDir }),
      boardResyncCommand,
      boardResyncAliasCommand,
      boardAccessCommand,
      boardAccessAliasCommand,
      boardPullCommand,
      boardPushCommand,
      runStatusCommand,
      itemStatusCommand,
      regressionGateCommand,
      runRetryCommand,
      answerCommand,
      approveCommand,
      benchmarkCommand,
      questionsCommand,
      assessCommand,
    ]),
    meshContribution,
    createKnowledgeContribution([
      graphServeCommand,
    ]),
    createDiagramsContribution([diagramPlanCommand, diagramExportCommand, diagramFileCommand, diagramSceneCommand, diagramCapabilityCommand]),
    messagingContribution,
    { name: "@aof/cloud", commands: cloudCommands },
    createServerContribution(workUiCommand),
    { name: "aof", commands: [assetsUiCommand] },
    createWorkContribution([
      findCommand,
      observeCommand,
    ]),
    createKnowledgeContribution([
      memoryAliasCommand,
      memoryCommand,
    ]),
    { name: "aof", commands: [
      useHeadroomCommand,
      unuseHeadroomCommand,
      harnessCommand,
      sessionsCleanupCommand,
      workInitCommand,
      workInitConfigCommand,
      workUpdateCommand,
      workOrchestratorCommand,
      workDelegationCommand,
      workDelegationModelCommand,
      workAdviseCommand,
      planningInitCommand,
      projectInitCommand,
    ] },
    createWorkContribution([
      insertMilestoneCommand,
      insertUatCommand,
      insertStoryCommand,
      insertChoreCommand,
      prototypeCommand,
      promoteCommand,
      archiveCommand,
      autoApproveCommand,
      renumberCommand,
      promoteGapToChoreCommand,
      promoteFindingToChoreCommand,
      upgradeCommand,
      // work:build — see ./commands/continue.mjs's header.
      buildDoorCommand,
      // work:refine — m42 — see ./commands/continue.mjs's header.
      refineDoorCommand,
      verifyDoorCommand,
    ]),
    createWorkLoopContribution({ loop: loopCommand, refine: refineDriverCommand, build: buildDriverCommand, verify: verifyDriverCommand, repair: repairDriverCommand, review: commandsDriveServices.reviewDriverCommand, decisionReview: commandsDriveServices.decisionReviewCommand, assess: commandsDriveServices.assessDriverCommand, start: commandsStartServices.startCommand, stop: commandsStartServices.stopCommand, resume: commandsStartServices.resumeCommand }),
    createResyncContribution(resyncCommand),
    { name: "aof", commands: [
      assetsListCommand,
      packagesListCommand,
      projectShowCommand,
      assetsShowCommand,
      assetsAddCommand,
      assetsRemoveCommand,
      assetsUseCommand,
      assetsUnuseCommand,
      assetsCleanCommand,
      assetsValidateCommand,
      assetsApplyCommand,
      packagesShowCommand,
      packagesAddCommand,
      packagesRemoveCommand,
      packagesValidateCommand,
      packagesInstallCommand,
      projectValidateCommand,
      projectDoctorCommand,
      projectMigrateCommand,
    ] },
  ];

  // Keyed by id for O(1) lookup; insertion order preserved for listCommands().
  const REGISTRY = createCommandRegistry(CONTRIBUTIONS);

  // The registry lookup both faces and the arch-tests use. A known id resolves to
  // its command object; an unknown id resolves to undefined.
  function getCommand(id) {
    return REGISTRY.getCommand(id);
  }

  // Every registered command (the full objects). The ADR-004 bijection arch-test
  // asserts each carries a `cli` adapter and a reachable CLI dispatch branch.
  function listCommands() {
    return REGISTRY.listCommands();
  }

  // The in-process call both faces make: look up the command, await its run with
  // the supplied input + ctx, and return the result VERBATIM (no projection — that
  // is the caller/face's job). An unknown id is a programmer error: throw an Error
  // naming the unknown id rather than silently returning undefined.
  async function invoke(id, input, ctx) {
    return await REGISTRY.invoke(id, input, ctx);
  }

  return { loadWorkspace, getCommand, listCommands, invoke };
}
