// Explicit first-party construction order. No factory receives the whole application.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPackaged } from '../asset-base.mjs';
import { createBaseServices } from './base.mjs';
import { createApplicationLifetime } from './lifetime.mjs';
import { assembleGlobalWorkStore } from './bindings/global-work-store.mjs';
import { assembleBoardMeshExecution } from './bindings/board-mesh-execution.mjs';
import { assembleDsl } from './bindings/dsl.mjs';
import { assembleConfigInspect } from './bindings/config-inspect.mjs';
import { assembleConfigEditor } from './bindings/config-editor.mjs';
import { assembleBoardUi } from './bindings/board-ui.mjs';
import { assembleTerminalSessions } from './bindings/terminal-sessions.mjs';
import { assembleTerminalWs } from './bindings/terminal-ws.mjs';
import { assembleSetupUi } from './bindings/setup-ui.mjs';
import { assembleBoardServe } from './bindings/board-serve.mjs';
import { assembleCacheRead } from './bindings/cache-read.mjs';
import { assembleWorkLoops } from './bindings/work/loops.mjs';
import { assembleWorkAcceptorCriterion } from './bindings/work-acceptor/criterion.mjs';
import { assembleMeshWorktree } from './bindings/mesh/worktree.mjs';
import { assembleEffectsJournal } from './bindings/effects/journal.mjs';
import { assembleWorkAcceptorObservations } from './bindings/work-acceptor/observations.mjs';
import { assembleEffectsTable } from './bindings/effects/table.mjs';
import { assembleEffectsDispatch } from './bindings/effects/dispatch.mjs';
import { assembleWorkAcceptorStore } from './bindings/work-acceptor/store.mjs';
import { assembleEffectsHarnessTransitions } from './bindings/effects/harness-transitions.mjs';
import { assembleRunStore } from './bindings/run-store.mjs';
import { assembleWorkContentRead } from './bindings/work/content-read.mjs';
import { assembleLoopStopRequest } from './bindings/loop/stop-request.mjs';
import { assembleMeshPresence } from './bindings/mesh/presence.mjs';
import { assembleGlobalNodeRegistry } from './bindings/global-node-registry.mjs';
import { assembleGlobalWorkPublisher } from './bindings/global-work-publisher.mjs';
import { assembleItemLock } from './bindings/item-lock.mjs';
import { assembleEffectsStreamTransitions } from './bindings/effects/stream-transitions.mjs';
import { assembleCommandsRenumber } from './bindings/commands/renumber.mjs';
import { assembleCommandsArchive } from './bindings/commands/archive.mjs';
import { assembleCommandsAutoApprove } from './bindings/commands/auto-approve.mjs';
import { assembleWorkAuditCensus } from './bindings/work-audit/census.mjs';
import { assembleWorkAuditEvidence } from './bindings/work-audit/evidence.mjs';
import { assembleWorkAuditPromptLayer } from './bindings/work-audit/prompt-layer.mjs';
import { assembleWorkAuditSeamLiveness } from './bindings/work-audit/seam-liveness.mjs';
import { assembleWorkAuditDeclaredBounds } from './bindings/work-audit/declared-bounds.mjs';
import { assembleWorkAuditReport } from './bindings/work-audit/report.mjs';
import { assembleCommandsAudit } from './bindings/commands/audit.mjs';
import { assembleWorkRead } from './bindings/work/read.mjs';
import { assembleEffectsOutbox } from './bindings/effects/outbox.mjs';
import { assembleEffectsAssignmentTransitions } from './bindings/effects/assignment-transitions.mjs';
import { assembleMeshAssignment } from './bindings/mesh/assignment.mjs';
import { assembleCommandsResolve } from './bindings/commands/resolve.mjs';
import { assembleEffectsItemTransitions } from './bindings/effects/item-transitions.mjs';
import { assembleCommandsContinue } from './bindings/commands/continue.mjs';
import { assembleRunHeartbeatConsumption } from './bindings/run-heartbeat-consumption.mjs';
import { createSessionCleanup } from './session-cleanup.mjs';
import { createCloudCommands } from '@aof/cloud/commands';
import { assembleEffectsRunTransitions } from './bindings/effects/run-transitions.mjs';
import { assembleCommandsRunRetry } from './bindings/commands/run-retry.mjs';
import { assembleCommandsAssess } from './bindings/commands/assess.mjs';
import { assembleCommandsCounters } from './bindings/commands/counters.mjs';
import { assembleDiagramsRasterize } from './bindings/diagrams/rasterize.mjs';
import { assembleCommandsDiagramExport } from './bindings/commands/diagram/export.mjs';
import { assembleCommandsDiagramFile } from './bindings/commands/diagram/file.mjs';
import { assembleCommandsDiagramPlan } from './bindings/commands/diagram/plan.mjs';
import { assembleMeshLauncherLock } from './bindings/mesh/launcher-lock.mjs';
import { assembleWorkDispatch } from './bindings/work/dispatch.mjs';
import { assembleCommandsDispatch } from './bindings/commands/dispatch.mjs';
import { assembleCommandsDoc } from './bindings/commands/doc.mjs';
import { assembleWorkDoctorDiagrams } from './bindings/work/doctor-diagrams.mjs';
import { assembleWorkDoctor } from './bindings/work/doctor.mjs';
import { assembleWorkDoctorExamples } from './bindings/work/doctor-examples.mjs';
import { assembleWorkDoctorPractices } from './bindings/work/doctor-practices.mjs';
import { assembleEffectsReconcile } from './bindings/effects/reconcile.mjs';
import { assembleCommandsDoctor } from './bindings/commands/doctor.mjs';
import { assembleLoopAskRequest } from './bindings/loop/ask-request.mjs';
import { assembleRunSessionCapture } from './bindings/run-session-capture.mjs';
import { assembleRunSpendIngest } from './bindings/run-spend-ingest.mjs';
import { assembleCommandsDrive } from './bindings/commands/drive.mjs';
import { assembleEffectsDocTransitions } from './bindings/effects/doc-transitions.mjs';
import { assembleCommandsFeedback } from './bindings/commands/feedback.mjs';
import { assembleCommandsFind } from './bindings/commands/find.mjs';
import { assembleCommandsGrade } from './bindings/commands/grade.mjs';
import { assembleGraphify } from './bindings/graphify.mjs';
import { assembleKnowledgeEngine } from './bindings/knowledge-engine.mjs';
import { assembleCodeRelations } from './bindings/code-relations.mjs';
import { assembleCommandsGraphBuild } from './bindings/commands/graph/build.mjs';
import { assembleCommandsGraphImpact } from './bindings/commands/graph/impact.mjs';
import { assembleCommandsGraphQuery } from './bindings/commands/graph/query.mjs';
import { assembleGraphMcpServer } from './bindings/graph-mcp-server.mjs';
import { assembleCommandsGraphServe } from './bindings/commands/graph/serve.mjs';
import { assembleCommandsGraphTriage } from './bindings/commands/graph/triage.mjs';
import { assembleCommandsGraphExport } from './bindings/commands/graph/export.mjs';
import { assembleCommandsGraphImport } from './bindings/commands/graph/import.mjs';
import { assembleCommandsGraphFetch } from './bindings/commands/graph/fetch.mjs';
import { assembleCommandsGraphPublish } from './bindings/commands/graph/publish.mjs';
import { assembleCommandsGraphPrune } from './bindings/commands/graph/prune.mjs';
import { assembleImportStore } from './bindings/import/store.mjs';
import { assembleImportRecovery } from './bindings/import/recovery.mjs';
import { assembleImportMaterialize } from './bindings/import/materialize.mjs';
import { assembleWorkMemory } from './bindings/work/memory.mjs';
import { assembleCommandsImportMilestone } from './bindings/commands/import-milestone.mjs';
import { assembleCommandsInsertShared } from './bindings/commands/insert-shared.mjs';
import { assembleCommandsPromote } from './bindings/commands/promote.mjs';
import { assembleCommandsInsertChore } from './bindings/commands/insert-chore.mjs';
import { assembleCommandsPrototype } from './bindings/commands/prototype.mjs';
import { assembleCommandsInsertMilestone } from './bindings/commands/insert-milestone.mjs';
import { assembleCommandsInsertStory } from './bindings/commands/insert-story.mjs';
import { assembleCommandsInsertUat } from './bindings/commands/insert-uat.mjs';
import { assembleNotifySecret } from './bindings/notify/secret.mjs';
import { assembleNotifyAskMessages } from './bindings/notify/ask-messages.mjs';
import { assembleNotifyNotify } from './bindings/notify/notify.mjs';
import { assembleCommandsItemStatus } from './bindings/commands/item-status.mjs';
import { assembleCommandsList } from './bindings/commands/list.mjs';
import { assembleCommandsControlsDocument } from './bindings/commands/controls-document.mjs';
import { assembleCommandsControlsRecord } from './bindings/commands/controls-record.mjs';
import { assembleLoopProgress } from './bindings/loop-progress.mjs';
import { assembleLoopChildDrive } from './bindings/loop/child-drive.mjs';
import { assembleLoopAsk } from './bindings/loop/ask.mjs';
import { assembleLoopCycle } from './bindings/loop/cycle.mjs';
import { assembleLoopWave } from './bindings/loop/wave.mjs';
import { assembleLoopDiag } from './bindings/loop-diag.mjs';
import { assembleLoopStop } from './bindings/loop/stop.mjs';
import { assembleCommandsLoop } from './bindings/commands/loop.mjs';
import { assembleCommandsStart } from './bindings/commands/start.mjs';
import { assembleCommandsControlsMap } from './bindings/commands/controls-map.mjs';
import { assembleCommandsControlsCheck } from './bindings/commands/controls-check.mjs';
import { assembleCommandsControlsShow } from './bindings/commands/controls-show.mjs';
import { assembleCommandsMeshAssign } from './bindings/commands/mesh/assign.mjs';
import { assembleMeshRegistry } from './bindings/mesh/registry.mjs';
import { assembleCommandsMeshIdentity } from './bindings/commands/mesh/identity.mjs';
import { assembleCommandsMeshHeartbeat } from './bindings/commands/mesh/heartbeat.mjs';
import { assembleMeshRelay } from './bindings/mesh/relay.mjs';
import { assembleCommandsMeshRelay } from './bindings/commands/mesh/relay.mjs';
import { assembleCommandsMeshInvite } from './bindings/commands/mesh/invite.mjs';
import { assembleCommandsMeshJoin } from './bindings/commands/mesh/join.mjs';
import { assembleCommandsMeshRevoke } from './bindings/commands/mesh/revoke.mjs';
import { assembleMeshTerminalRelayBridge } from './bindings/mesh/terminal-relay-bridge.mjs';
import { assembleMeshRecoveryPush } from './bindings/mesh/recovery-push.mjs';
import { assembleMeshResync } from './bindings/mesh/resync.mjs';
import { assembleWorkerStreamClient } from './bindings/worker-stream-client.mjs';
import { assembleMeshRelayClient } from './bindings/mesh/relay-client.mjs';
import { assembleControlStreamServer } from './bindings/control-stream-server.mjs';
import { assembleMeshParkResume } from './bindings/mesh/park-resume.mjs';
import { assembleMeshWorkerLaunch } from './bindings/mesh/worker-launch.mjs';
import { assembleMeshWorkerRepoAdmission } from './bindings/mesh/worker-repo-admission.mjs';
import { assembleMeshWorkerExecution } from './bindings/mesh/worker-execution.mjs';
import { assembleMeshSessionSpawnHandler } from './bindings/mesh/session-spawn-handler.mjs';
import { assembleMeshTerminalMirror } from './bindings/mesh/terminal-mirror.mjs';
import { assembleMeshTerminalInput } from './bindings/mesh/terminal-input.mjs';
import { assembleMeshAssignmentReclaim } from './bindings/mesh/assignment-reclaim.mjs';
import { assembleMeshCloneCredentialProvider } from './bindings/mesh/clone-credential-provider.mjs';
import { assembleMeshLauncher } from './bindings/mesh/launcher.mjs';
import { assembleCommandsMeshServe } from './bindings/commands/mesh/serve.mjs';
import { assembleCommandsMeshGateway } from './bindings/commands/mesh/gateway.mjs';
import { assembleCommandsMeshLogs } from './bindings/commands/mesh/logs.mjs';
import { assembleCommandsMeshTerminalResume } from './bindings/commands/mesh/terminal-resume.mjs';
import { assembleCommandsMeshRecoverPush } from './bindings/commands/mesh/recover-push.mjs';
import { assembleCommandsMeshRekey } from './bindings/commands/mesh/rekey.mjs';
import { assembleCommandsMeshRepo } from './bindings/commands/mesh/repo.mjs';
import { assembleGlobalMeshQuery } from './bindings/global-mesh-query.mjs';
import { assembleMeshUiServe } from './bindings/mesh/ui-serve.mjs';
import { assembleCommandsMeshUi } from './bindings/commands/mesh/ui.mjs';
import { assembleCommandsMeshDesktopPreflight } from './bindings/commands/mesh/desktop-preflight.mjs';
import { assembleCommandsMeshDesktop } from './bindings/commands/mesh/desktop.mjs';
import { assembleCommandsMeshContribution } from './bindings/commands/mesh/contribution.mjs';
import { assembleCommandsMeshSessionVerbs } from './bindings/commands/mesh/session.mjs';
import { assembleCommandsMessagingMessaging } from './bindings/commands/messaging/messaging.mjs';
import { assembleCommandsMigrateFolder } from './bindings/commands/migrate-folder.mjs';
import { assembleCommandsNext } from './bindings/commands/next.mjs';
import { assembleIntegrationsRouting } from './bindings/integrations/routing.mjs';
import { assembleIntegrationsServices } from './bindings/integrations/services.mjs';
import { assembleCommandsObserve } from './bindings/commands/observe.mjs';
import { assembleCommandsPromoteFindingToChore } from './bindings/commands/promote-finding-to-chore.mjs';
import { assembleCommandsPromoteGapToChore } from './bindings/commands/promote-gap-to-chore.mjs';
import { assembleCommandsRatchet } from './bindings/commands/ratchet.mjs';
import { assembleWorkTestChanged } from './bindings/work/test-changed.mjs';
import { assembleWorkToolchain } from './bindings/work/toolchain.mjs';
import { assembleCommandsTest } from './bindings/commands/test.mjs';
import { assembleCommandsRegressionGate } from './bindings/commands/regression-gate.mjs';
import { assembleCommandsResume } from './bindings/commands/resume.mjs';
import { assembleCommandsResync } from './bindings/commands/resync.mjs';
import { assembleCommandsRunComplete } from './bindings/commands/run-complete.mjs';
import { assembleCommandsRunStart } from './bindings/commands/run-start.mjs';
import { assembleCommandsRunStatus } from './bindings/commands/run-status.mjs';
import { assembleCommandsTasks } from './bindings/commands/tasks.mjs';
import { assembleWorkTriggerDeclaration } from './bindings/work-trigger/declaration.mjs';
import { assembleCommandsTrigger } from './bindings/commands/trigger.mjs';
import { assembleMemoryLocalIndexing } from './bindings/memory/local-indexing.mjs';
import { assembleWorkUpgrade } from './bindings/work/upgrade.mjs';
import { assembleCommandsUpgrade } from './bindings/commands/upgrade.mjs';
import { assembleCommandsValidate } from './bindings/commands/validate.mjs';
import { assembleCommandsWorkMemory } from './bindings/commands/work/memory.mjs';
import { assembleCommandsWorkUi } from './bindings/commands/work-ui.mjs';
import { assembleDiscordCommands } from './bindings/discord/commands.mjs';
import { assembleDiscordGateway } from './bindings/discord/gateway.mjs';
import { assembleDiscordReplies } from './bindings/discord/replies.mjs';
import { assembleDiscordBot } from './bindings/discord/bot.mjs';
import { assembleMemoryGraphifyBackend } from './bindings/memory/graphify-backend.mjs';
import { assembleMemoryLocalBackend } from './bindings/memory/local-backend.mjs';
import { assembleMeshDeclarations } from './bindings/mesh/declarations.mjs';
import { assembleStoryContractDerive } from './bindings/story-contract-derive.mjs';
import { assembleWorkExamplesAnswers } from './bindings/work-examples/answers.mjs';
import { assembleWorkInit } from './bindings/work/init.mjs';
import { assembleCommandsInitUpdate } from './bindings/commands/init-update.mjs';
import { assembleCommandsAssetsUi } from './bindings/commands/assets/ui.mjs';
import { assembleSpineFace } from './bindings/spine/face.mjs';
import { assembleScaffold } from './bindings/scaffold.mjs';
import { assembleCommandsAssetsShow } from './bindings/commands/assets/show.mjs';
import { assembleCommandsAssetsRemove } from './bindings/commands/assets/remove.mjs';
import { assembleCommandsAssetsAdd } from './bindings/commands/assets/add.mjs';
import { assembleCommandsValidateShared } from './bindings/commands/validate-shared.mjs';
import { assembleCommandsAssetsApply } from './bindings/commands/assets/apply.mjs';
import { assembleCommandsAssetsList } from './bindings/commands/assets/list.mjs';
import { assembleCommandsAssetsRefs } from './bindings/commands/assets/refs.mjs';
import { assembleCommandsPackagesInstall } from './bindings/commands/packages-install.mjs';
import { assembleCommandsPackagesList } from './bindings/commands/packages-list.mjs';
import { assembleCommandsPackagesShow } from './bindings/commands/packages-show.mjs';
import { assembleCommandsProjectDoctor } from './bindings/commands/project-doctor.mjs';
import { assembleWorkspaceWriter } from './bindings/workspace-writer.mjs';
import { assembleCommandsProjectMigrate } from './bindings/commands/project-migrate.mjs';
import { assembleCommandsProjectShow } from './bindings/commands/project-show.mjs';
import { assembleSync } from './bindings/sync.mjs';
import { assembleCommandsAssetsValidate } from './bindings/commands/assets/validate.mjs';
import { assembleCommandsPackagesValidate } from './bindings/commands/packages-validate.mjs';
import { assembleCommandsProjectInit } from './bindings/commands/project-init.mjs';
import { assembleCommandsProjectValidate } from './bindings/commands/project-validate.mjs';
import { assembleCommandCore } from './bindings/command-core.mjs';

export function assembleApplication({ env = process.env, base = createBaseServices({ env }) } = {}) {
  const lifetime = createApplicationLifetime();
  const { workspace, diagnosticsLog, degrade, claudeTrust, workObserve, terminalProviders, terminalScreen, terminalSessionScreen, agentSessionDriver, runtimeSession, fs, workDigestTemplate, work, meshStore, meshSession, commandsMeshSession } = base;
  // Transports and recursive work operations may invoke the registry after registration.
  const commandPort = {
    invoke: (...args) => { lifetime.assertReady(); return commandCore.invoke(...args); },
    getCommand: (...args) => { lifetime.assertReady(); return commandCore.getCommand(...args); },
    listCommands: (...args) => { lifetime.assertReady(); return commandCore.listCommands(...args); },
    loadWorkspace: (...args) => { lifetime.assertReady(); return work.loadWorkspace(...args); },
  };
  const globalWorkStore = assembleGlobalWorkStore({ workspaceServices: workspace, workServices: work, degradeServices: degrade });
  globalWorkStore.openGlobalWorkProjectionStore = lifetime.open(globalWorkStore.openGlobalWorkProjectionStore);
  const boardMeshExecution = assembleBoardMeshExecution({ globalWorkStoreServices: globalWorkStore, workspaceServices: workspace, degradeServices: degrade });
  const dsl = assembleDsl({ fsServices: fs, workspaceServices: workspace });
  const workToolchain = assembleWorkToolchain({  });
  const configInspect = assembleConfigInspect({ dslServices: dsl, fsServices: fs, workspaceServices: workspace, degradeServices: degrade, workToolchainServices: workToolchain });
  const configEditor = assembleConfigEditor({ configInspectServices: configInspect, dslServices: dsl, fsServices: fs, workspaceServices: workspace });
  const boardUi = assembleBoardUi({ commandCoreServices: commandPort, degradeServices: degrade, terminalProvidersServices: terminalProviders });
  const terminalSessions = assembleTerminalSessions({ degradeServices: degrade });
  const terminalWs = assembleTerminalWs({ workServices: work, claudeTrustServices: claudeTrust, terminalProvidersServices: terminalProviders, terminalSessionsServices: terminalSessions, degradeServices: degrade });
  const setupUi = assembleSetupUi({ configEditorServices: configEditor, boardUiServices: boardUi, terminalWsServices: terminalWs });
  setupUi.serveSetupUi = lifetime.server(setupUi.serveSetupUi);
  const boardServe = assembleBoardServe({ setupUiServices: setupUi, claudeTrustServices: claudeTrust });
  const cacheRead = assembleCacheRead({ globalWorkStoreServices: globalWorkStore, workspaceServices: workspace, degradeServices: degrade });
  const workLoops = assembleWorkLoops({  });
  const workAcceptorCriterion = assembleWorkAcceptorCriterion({  });
  const meshWorktree = assembleMeshWorktree({ degradeServices: degrade, workServices: work, provideWorkToolchain: async () => { lifetime.assertReady(); return workToolchain; } });
  const effectsJournal = assembleEffectsJournal({ workspaceServices: workspace, degradeServices: degrade });
  effectsJournal.openEffectsJournal = lifetime.open(effectsJournal.openEffectsJournal);
  const workAcceptorObservations = assembleWorkAcceptorObservations({ meshWorktreeServices: meshWorktree });
  const effectsTable = assembleEffectsTable({ degradeServices: degrade, provideWork: async () => { lifetime.assertReady(); return work; }, provideRunStore: async () => { lifetime.assertReady(); return runStore; }, provideWorkAcceptorStore: async () => { lifetime.assertReady(); return workAcceptorStore; }, provideGlobalWorkPublisher: async () => { lifetime.assertReady(); return globalWorkPublisher; }, provideGlobalWorkStore: async () => { lifetime.assertReady(); return globalWorkStore; }, provideEffectsAssignmentTransitions: async () => { lifetime.assertReady(); return effectsAssignmentTransitions; }, provideMeshParkResume: async () => { lifetime.assertReady(); return meshParkResume; }, provideIntegrations: async () => { lifetime.assertReady(); return integrationsServices; }, provideCommandsRatchet: async () => { lifetime.assertReady(); return commandsRatchet; } });
  const effectsDispatch = assembleEffectsDispatch({ effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, degradeServices: degrade });
  const workAcceptorStore = assembleWorkAcceptorStore({ workAcceptorCriterionServices: workAcceptorCriterion });
  const effectsHarnessTransitions = assembleEffectsHarnessTransitions({ effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade, workAcceptorStoreServices: workAcceptorStore });
  const runStore = assembleRunStore({ degradeServices: degrade, provideWorkExamplesAnswers: async () => { lifetime.assertReady(); return workExamplesAnswers; } });
  const workContentRead = assembleWorkContentRead({ runStoreServices: runStore });
  const loopStopRequest = assembleLoopStopRequest({ workspaceServices: workspace, degradeServices: degrade });
  const meshPresence = assembleMeshPresence({ meshStoreServices: meshStore, runStoreServices: runStore, loopStopRequestServices: loopStopRequest, meshSessionServices: meshSession, globalWorkStoreServices: globalWorkStore, workspaceServices: workspace });
  const globalNodeRegistry = assembleGlobalNodeRegistry({ workspaceServices: workspace, meshStoreServices: meshStore, meshPresenceServices: meshPresence, degradeServices: degrade });
  const globalWorkPublisher = assembleGlobalWorkPublisher({ workspaceServices: workspace, globalWorkStoreServices: globalWorkStore, workContentReadServices: workContentRead, globalNodeRegistryServices: globalNodeRegistry, degradeServices: degrade, effectsJournalServices: effectsJournal, effectsTableServices: effectsTable, effectsDispatchServices: effectsDispatch });
  const itemLock = assembleItemLock({ workspaceServices: workspace, globalWorkStoreServices: globalWorkStore, globalWorkPublisherServices: globalWorkPublisher });
  const effectsStreamTransitions = assembleEffectsStreamTransitions({ itemLockServices: itemLock, effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade });
  const commandsRenumber = assembleCommandsRenumber({ effectsStreamTransitionsServices: effectsStreamTransitions, commandCoreServices: commandPort });
  const commandsArchive = assembleCommandsArchive({ effectsStreamTransitionsServices: effectsStreamTransitions });
  const commandsAutoApprove = assembleCommandsAutoApprove({ claudeTrustServices: claudeTrust });
  const workAuditCensus = assembleWorkAuditCensus({  });
  const workAuditEvidence = assembleWorkAuditEvidence({  });
  const workAuditPromptLayer = assembleWorkAuditPromptLayer({  });
  const codeRelations = assembleCodeRelations({  });
  const workAuditSeamLiveness = assembleWorkAuditSeamLiveness({ workAuditCensusServices: workAuditCensus, codeRelationsServices: codeRelations });
  const workAuditDeclaredBounds = assembleWorkAuditDeclaredBounds({  });
  const workAuditReport = assembleWorkAuditReport({ workAuditCensusServices: workAuditCensus, workAuditEvidenceServices: workAuditEvidence, workAuditPromptLayerServices: workAuditPromptLayer, workAuditSeamLivenessServices: workAuditSeamLiveness, workAuditDeclaredBoundsServices: workAuditDeclaredBounds });
  const commandsAudit = assembleCommandsAudit({ workLoopsServices: workLoops, workToolchainServices: workToolchain, workAuditCensusServices: workAuditCensus, workAuditEvidenceServices: workAuditEvidence, workAuditReportServices: workAuditReport, workAuditPromptLayerServices: workAuditPromptLayer, workAuditDeclaredBoundsServices: workAuditDeclaredBounds });
  const workRead = assembleWorkRead({ cacheReadServices: cacheRead, degradeServices: degrade, meshWorktreeServices: meshWorktree });
  const effectsOutbox = assembleEffectsOutbox({ effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade });
  const effectsAssignmentTransitions = assembleEffectsAssignmentTransitions({ effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, effectsOutboxServices: effectsOutbox, degradeServices: degrade });
  const meshAssignment = assembleMeshAssignment({ globalWorkStoreServices: globalWorkStore, workReadServices: workRead, effectsAssignmentTransitionsServices: effectsAssignmentTransitions, itemLockServices: itemLock });
  const commandsResolve = assembleCommandsResolve({ workReadServices: workRead, runStoreServices: runStore });
  const effectsItemTransitions = assembleEffectsItemTransitions({ workServices: work, effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade });
  const workDoctorExamples = assembleWorkDoctorExamples({ configInspectServices: configInspect });
  const checkDecisions = (...args) => commandsAssess.checkDecisions(...args);
  const commandsContinue = assembleCommandsContinue({ checkDecisions, meshAssignmentServices: meshAssignment, commandsResolveServices: commandsResolve, effectsItemTransitionsServices: effectsItemTransitions, boardMeshExecutionServices: boardMeshExecution, cacheReadServices: cacheRead, configInspectServices: configInspect, workDoctorExamplesServices: workDoctorExamples, provideWorkExamplesAnswers: async () => { lifetime.assertReady(); return workExamplesAnswers; } });
  const runHeartbeatConsumption = assembleRunHeartbeatConsumption({ degradeServices: degrade, runStoreServices: runStore });
  const sessionCleanup = createSessionCleanup({ readRuns: runStore.readRuns, cleanupThreads: base.cleanupThreads, reportDegrade: degrade.reportDegrade, env });
  const effectsRunTransitions = assembleEffectsRunTransitions({ afterCompletion: sessionCleanup.afterCompletion, runStoreServices: runStore, runHeartbeatConsumptionServices: runHeartbeatConsumption, effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade, itemLockServices: itemLock, workObserveServices: workObserve });
  const commandsRunRetry = assembleCommandsRunRetry({ commandsResolveServices: commandsResolve, effectsRunTransitionsServices: effectsRunTransitions, itemLockServices: itemLock });
  const commandsCounters = assembleCommandsCounters({ runStoreServices: runStore, commandsResolveServices: commandsResolve, commandsRunRetryServices: commandsRunRetry });
  const diagramsRasterize = assembleDiagramsRasterize({ degradeServices: degrade });
  const commandsDiagramExport = assembleCommandsDiagramExport({ configInspectServices: configInspect, commandsResolveServices: commandsResolve, diagramsRasterizeServices: diagramsRasterize });
  const commandsDiagramFile = assembleCommandsDiagramFile({ commandsResolveServices: commandsResolve, configInspectServices: configInspect });
  const meshLauncherLock = assembleMeshLauncherLock({ workspaceServices: workspace, degradeServices: degrade });
  const workDispatch = assembleWorkDispatch({ meshWorktreeServices: meshWorktree, workServices: work, degradeServices: degrade, meshLauncherLockServices: meshLauncherLock });
  const commandsDiagramPlan = assembleCommandsDiagramPlan({ configInspectServices: configInspect, commandsResolveServices: commandsResolve, workDispatchServices: workDispatch });
  const commandsDispatch = assembleCommandsDispatch({ checkDecisions, workReadServices: workRead, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, workDispatchServices: workDispatch });
  const commandsDoc = assembleCommandsDoc({ commandsResolveServices: commandsResolve, cacheReadServices: cacheRead, workReadServices: workRead });
  const workDoctorDiagrams = assembleWorkDoctorDiagrams({ configInspectServices: configInspect });
  const workDoctorPractices = assembleWorkDoctorPractices();
  const workDoctor = assembleWorkDoctor({ claudeTrustServices: claudeTrust, runStoreServices: runStore, workDoctorDiagramsServices: workDoctorDiagrams, workDoctorExamplesServices: workDoctorExamples, workDoctorPracticesServices: workDoctorPractices, configInspectServices: configInspect, provideWorkExamplesAnswers: async () => { lifetime.assertReady(); return workExamplesAnswers; } });
  const effectsReconcile = assembleEffectsReconcile({ workServices: work, runStoreServices: runStore, effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, degradeServices: degrade });
  const commandsDoctor = assembleCommandsDoctor({ workDoctorServices: workDoctor, workDoctorPracticesServices: workDoctorPractices, globalWorkPublisherServices: globalWorkPublisher, cacheReadServices: cacheRead, workReadServices: workRead, effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, effectsReconcileServices: effectsReconcile, workObserveServices: workObserve, meshPresenceServices: meshPresence, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const loopAskRequest = assembleLoopAskRequest({ workspaceServices: workspace, degradeServices: degrade, meshLauncherLockServices: meshLauncherLock });
  const runSessionCapture = assembleRunSessionCapture({ runStoreServices: runStore, degradeServices: degrade });
  const runSpendIngest = assembleRunSpendIngest({ runStoreServices: runStore });
  const effectsDocTransitions = assembleEffectsDocTransitions({ effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade });
  const commandsFeedback = assembleCommandsFeedback({ commandsResolveServices: commandsResolve, effectsDocTransitionsServices: effectsDocTransitions, globalWorkPublisherServices: globalWorkPublisher });
  const commandsFind = assembleCommandsFind({ workReadServices: workRead });
  const commandsGrade = assembleCommandsGrade({ commandsResolveServices: commandsResolve, runStoreServices: runStore, meshWorktreeServices: meshWorktree });
  const graphify = assembleGraphify({  });
  const knowledgeEngine = assembleKnowledgeEngine({ graphifyServices: graphify });
  // 229/04 — the assessment asks graph impact through the code engine's port, so it follows the engine.
  const commandsAssess = assembleCommandsAssess({ runStoreServices: runStore, commandsResolveServices: commandsResolve, commandsRunRetryServices: commandsRunRetry, knowledgeEngineServices: knowledgeEngine });
  const commandsGraphBuild = assembleCommandsGraphBuild({ graphifyServices: graphify, knowledgeEngineServices: knowledgeEngine });
  const commandsGraphImpact = assembleCommandsGraphImpact({ knowledgeEngineServices: knowledgeEngine });
  const commandsGraphQuery = assembleCommandsGraphQuery({ graphifyServices: graphify });
  const graphMcpServer = assembleGraphMcpServer({ commandCoreServices: commandPort });
  const commandsGraphServe = assembleCommandsGraphServe({ graphMcpServerServices: graphMcpServer, workServices: work });
  const commandsGraphTriage = assembleCommandsGraphTriage({ graphifyServices: graphify });
  const commandsGraphExport = assembleCommandsGraphExport();
  const commandsGraphImport = assembleCommandsGraphImport({ graphifyServices: graphify });
  const commandsGraphFetch = assembleCommandsGraphFetch({ graphifyServices: graphify });
  const commandsGraphPublish = assembleCommandsGraphPublish({ graphifyServices: graphify });
  const commandsGraphPrune = assembleCommandsGraphPrune();
  const importStore = assembleImportStore({ workspaceServices: workspace });
  const importRecovery = assembleImportRecovery({ importStoreServices: importStore });
  const importMaterialize = assembleImportMaterialize({ importStoreServices: importStore, workDigestTemplateServices: workDigestTemplate, workServices: work });
  const workMemory = assembleWorkMemory({ provideMemoryLocalBackend: async () => { lifetime.assertReady(); return memoryLocalBackend; }, provideMemoryGraphifyBackend: async () => { lifetime.assertReady(); return memoryGraphifyBackend; } });
  const commandsImportMilestone = assembleCommandsImportMilestone({ importRecoveryServices: importRecovery, importMaterializeServices: importMaterialize, importStoreServices: importStore, workMemoryServices: workMemory });
  const commandsInsertShared = assembleCommandsInsertShared({ effectsStreamTransitionsServices: effectsStreamTransitions });
  const commandsPromote = assembleCommandsPromote({ effectsStreamTransitionsServices: effectsStreamTransitions, commandsInsertSharedServices: commandsInsertShared });
  const commandsInsertChore = assembleCommandsInsertChore({ commandsInsertSharedServices: commandsInsertShared, commandsPromoteServices: commandsPromote });
  const commandsPrototype = assembleCommandsPrototype({ commandsPromoteServices: commandsPromote, commandsResolveServices: commandsResolve, effectsItemTransitionsServices: effectsItemTransitions });
  const commandsInsertMilestone = assembleCommandsInsertMilestone({ commandsInsertSharedServices: commandsInsertShared, commandsPromoteServices: commandsPromote });
  const commandsInsertStory = assembleCommandsInsertStory({ commandsInsertSharedServices: commandsInsertShared });
  const commandsInsertUat = assembleCommandsInsertUat({ commandsInsertSharedServices: commandsInsertShared, commandsPromoteServices: commandsPromote });
  const notifySecret = assembleNotifySecret({  });
  const notifyAskMessages = assembleNotifyAskMessages({ notifySecretServices: notifySecret });
  const notifyNotify = assembleNotifyNotify({ degradeServices: degrade, notifyAskMessagesServices: notifyAskMessages, notifySecretServices: notifySecret });
  const commandsRatchet = assembleCommandsRatchet({ commandsResolveServices: commandsResolve });
  const commandsItemStatus = assembleCommandsItemStatus({ askEnvFor: (ctx) => loopAsk.askEnvFor(ctx), gateChanges: (...args) => commandsTest.testRecord.gateChanges(...args), checkTargeted: (item, workspace) => commandsRegressionGate.checkTargeted(item, workspace), checkDecisions, commandsResolveServices: commandsResolve, effectsItemTransitionsServices: effectsItemTransitions, globalWorkPublisherServices: globalWorkPublisher, workDoctorServices: workDoctor, meshWorktreeServices: meshWorktree, notifyNotifyServices: notifyNotify, runStoreServices: runStore, commandsRatchetServices: commandsRatchet, commandsAuditServices: commandsAudit });
  const commandsList = assembleCommandsList({ workReadServices: workRead, boardMeshExecutionServices: boardMeshExecution, cacheReadServices: cacheRead, loopAskRequestServices: loopAskRequest, degradeServices: degrade });
  const commandsControlsDocument = assembleCommandsControlsDocument({ provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const commandsControlsRecord = assembleCommandsControlsRecord({ workLoopsServices: workLoops, runStoreServices: runStore, commandsResolveServices: commandsResolve });
  const loopProgress = assembleLoopProgress({ degradeServices: degrade, workDispatchServices: workDispatch });
  const loopChildDrive = assembleLoopChildDrive({ workspaceServices: workspace, runStoreServices: runStore, workObserveServices: workObserve, degradeServices: degrade });
  const loopAsk = assembleLoopAsk({ loopAskRequestServices: loopAskRequest, runStoreServices: runStore, runHeartbeatConsumptionServices: runHeartbeatConsumption, workObserveServices: workObserve, notifyNotifyServices: notifyNotify, degradeServices: degrade, commandsResolveServices: commandsResolve, workDispatchServices: workDispatch, meshWorktreeServices: meshWorktree });
  const meshRegistry = assembleMeshRegistry({ meshStoreServices: meshStore });
  const meshTerminalRelayBridge = assembleMeshTerminalRelayBridge({ degradeServices: degrade, meshRegistryServices: meshRegistry });
  const commandsDrive = assembleCommandsDrive({ checkDecisions, commandsAssess, meshLauncherLockServices: meshLauncherLock, commandsRunRetryServices: commandsRunRetry, runtimeSessionServices: runtimeSession, loopAskServices: loopAsk, agentSessionDriverServices: agentSessionDriver, claudeTrustServices: claudeTrust, degradeServices: degrade, runStoreServices: runStore, loopAskRequestServices: loopAskRequest, runHeartbeatConsumptionServices: runHeartbeatConsumption, effectsRunTransitionsServices: effectsRunTransitions, runSessionCaptureServices: runSessionCapture, commandsResolveServices: commandsResolve, workObserveServices: workObserve, runSpendIngestServices: runSpendIngest, meshStoreServices: meshStore, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, meshSessionServices: meshSession, commandsMeshSessionServices: commandsMeshSession });
  const loopCycle = assembleLoopCycle({ commandsResolveServices: commandsResolve, loopChildDriveServices: loopChildDrive, loopAskServices: loopAsk, loopAskRequestServices: loopAskRequest, loopProgressServices: loopProgress, commandsGradeServices: commandsGrade, itemLockServices: itemLock, runStoreServices: runStore, effectsRunTransitionsServices: effectsRunTransitions, degradeServices: degrade, runSpendIngestServices: runSpendIngest, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const loopWave = assembleLoopWave({ checkDecisions, workServices: work, runStoreServices: runStore, runHeartbeatConsumptionServices: runHeartbeatConsumption, effectsRunTransitionsServices: effectsRunTransitions, degradeServices: degrade, workDispatchServices: workDispatch, meshWorktreeServices: meshWorktree, loopChildDriveServices: loopChildDrive, loopAskServices: loopAsk, loopCycleServices: loopCycle, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const loopDiag = assembleLoopDiag({ workspaceServices: workspace, degradeServices: degrade });
  const loopStop = assembleLoopStop({ workServices: work, runStoreServices: runStore, loopStopRequestServices: loopStopRequest });
  const commandsLoop = assembleCommandsLoop({ checkDecisions, coordinateDecision: commandsDrive.coordinateDecision, claudeTrustServices: claudeTrust, runtimeSessionServices: runtimeSession, workServices: work, loopProgressServices: loopProgress, loopCycleServices: loopCycle, commandsResolveServices: commandsResolve, commandsGradeServices: commandsGrade, runStoreServices: runStore, effectsRunTransitionsServices: effectsRunTransitions, degradeServices: degrade, meshWorktreeServices: meshWorktree, loopWaveServices: loopWave, loopChildDriveServices: loopChildDrive, loopAskServices: loopAsk, loopDiagServices: loopDiag, notifyNotifyServices: notifyNotify, loopStopServices: loopStop, loopStopRequestServices: loopStopRequest, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  // 229/04 — `aof work start`: the loop's body and launch, the range runner and the start's children.
  const commandsStart = assembleCommandsStart({ commandsDriveServices: commandsDrive, loopStopServices: loopStop, commandsLoopServices: commandsLoop, commandsResolveServices: commandsResolve, loopChildDriveServices: loopChildDrive, loopAskServices: loopAsk, loopAskRequestServices: loopAskRequest, workDispatchServices: workDispatch, workServices: work, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const commandsControlsMap = assembleCommandsControlsMap({ workLoopsServices: workLoops });
  const commandsControlsCheck = assembleCommandsControlsCheck({ workLoopsServices: workLoops });
  const commandsControlsShow = assembleCommandsControlsShow({ workLoopsServices: workLoops });
  const commandsMeshAssign = assembleCommandsMeshAssign({ meshAssignmentServices: meshAssignment });
  const commandsMeshIdentity = assembleCommandsMeshIdentity({ meshStoreServices: meshStore, meshPresenceServices: meshPresence, meshRegistryServices: meshRegistry, provideMeshDeclarations: async () => { lifetime.assertReady(); return meshDeclarations; } });
  const commandsMeshHeartbeat = assembleCommandsMeshHeartbeat({ workReadServices: workRead, cacheReadServices: cacheRead, commandsMeshIdentityServices: commandsMeshIdentity, meshPresenceServices: meshPresence });
  const meshRelay = assembleMeshRelay({ meshRegistryServices: meshRegistry, meshStoreServices: meshStore, degradeServices: degrade });
  const commandsMeshRelay = assembleCommandsMeshRelay({ meshRelayServices: meshRelay });
  const commandsMeshInvite = assembleCommandsMeshInvite({ meshRegistryServices: meshRegistry, meshRelayServices: meshRelay });
  const commandsMeshJoin = assembleCommandsMeshJoin({ workspaceServices: workspace, meshStoreServices: meshStore, degradeServices: degrade });
  const commandsMeshRevoke = assembleCommandsMeshRevoke({ meshRegistryServices: meshRegistry });
  const meshRecoveryPush = assembleMeshRecoveryPush({ meshWorktreeServices: meshWorktree, provideGlobalWorkStore: async () => { lifetime.assertReady(); return globalWorkStore; } });
  const meshResync = assembleMeshResync({ provideGlobalWorkStore: async () => { lifetime.assertReady(); return globalWorkStore; } });
  const workerStreamClient = assembleWorkerStreamClient({ meshTerminalRelayBridgeServices: meshTerminalRelayBridge, meshRecoveryPushServices: meshRecoveryPush, meshResyncServices: meshResync, degradeServices: degrade });
  const meshRelayClient = assembleMeshRelayClient({ degradeServices: degrade });
  const controlStreamServer = assembleControlStreamServer({ globalWorkStoreServices: globalWorkStore, globalNodeRegistryServices: globalNodeRegistry, meshPresenceServices: meshPresence, effectsAssignmentTransitionsServices: effectsAssignmentTransitions, effectsTableServices: effectsTable, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, meshRelayClientServices: meshRelayClient, meshRecoveryPushServices: meshRecoveryPush, meshResyncServices: meshResync, degradeServices: degrade });
  const meshParkResume = assembleMeshParkResume({ runStoreServices: runStore, workObserveServices: workObserve, effectsAssignmentTransitionsServices: effectsAssignmentTransitions, effectsRunTransitionsServices: effectsRunTransitions, degradeServices: degrade, provideMeshPresence: async () => { lifetime.assertReady(); return meshPresence; }, provideWork: async () => { lifetime.assertReady(); return work; }, provideNotifyNotify: async () => { lifetime.assertReady(); return notifyNotify; } });
  const meshWorkerLaunch = assembleMeshWorkerLaunch({  });
  const meshWorkerRepoAdmission = assembleMeshWorkerRepoAdmission({ workServices: work, workspaceServices: workspace, globalWorkStoreServices: globalWorkStore });
  const meshWorkerExecution = assembleMeshWorkerExecution({ effectsItemTransitionsServices: effectsItemTransitions, runtimeSessionServices: runtimeSession, commandsDriveServices: commandsDrive, loopAskServices: loopAsk, loopAskRequestServices: loopAskRequest, workServices: work, runStoreServices: runStore, runSessionCaptureServices: runSessionCapture, effectsRunTransitionsServices: effectsRunTransitions, effectsAssignmentTransitionsServices: effectsAssignmentTransitions, meshParkResumeServices: meshParkResume, meshWorktreeServices: meshWorktree, workDispatchServices: workDispatch, meshPresenceServices: meshPresence, agentSessionDriverServices: agentSessionDriver, degradeServices: degrade, runHeartbeatConsumptionServices: runHeartbeatConsumption, meshWorkerLaunchServices: meshWorkerLaunch, meshWorkerRepoAdmissionServices: meshWorkerRepoAdmission });
  const meshSessionSpawnHandler = assembleMeshSessionSpawnHandler({ terminalWsServices: terminalWs, meshWorktreeServices: meshWorktree, meshSessionServices: meshSession, workServices: work, degradeServices: degrade });
  const meshTerminalMirror = assembleMeshTerminalMirror({ meshRelayServices: meshRelay, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, workerStreamClientServices: workerStreamClient, degradeServices: degrade });
  const meshTerminalInput = assembleMeshTerminalInput({ meshTerminalRelayBridgeServices: meshTerminalRelayBridge, degradeServices: degrade });
  const meshAssignmentReclaim = assembleMeshAssignmentReclaim({ runtimeSessionServices: runtimeSession, workServices: work, meshPresenceServices: meshPresence, runStoreServices: runStore, runHeartbeatConsumptionServices: runHeartbeatConsumption, workReadServices: workRead, effectsAssignmentTransitionsServices: effectsAssignmentTransitions, effectsRunTransitionsServices: effectsRunTransitions, globalWorkStoreServices: globalWorkStore, meshWorktreeServices: meshWorktree, degradeServices: degrade, workDispatchServices: workDispatch });
  const meshCloneCredentialProvider = assembleMeshCloneCredentialProvider({ controlStreamServerServices: controlStreamServer });
  const meshLauncher = assembleMeshLauncher({ workspaceServices: workspace, globalNodeRegistryServices: globalNodeRegistry, meshStoreServices: meshStore, meshPresenceServices: meshPresence, workServices: work, workReadServices: workRead, cacheReadServices: cacheRead, globalWorkPublisherServices: globalWorkPublisher, workerStreamClientServices: workerStreamClient, controlStreamServerServices: controlStreamServer, meshWorkerExecutionServices: meshWorkerExecution, meshSessionSpawnHandlerServices: meshSessionSpawnHandler, meshRecoveryPushServices: meshRecoveryPush, meshResyncServices: meshResync, meshRelayServices: meshRelay, meshRegistryServices: meshRegistry, meshLauncherLockServices: meshLauncherLock, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, meshTerminalMirrorServices: meshTerminalMirror, meshTerminalInputServices: meshTerminalInput, meshAssignmentReclaimServices: meshAssignmentReclaim, meshCloneCredentialProviderServices: meshCloneCredentialProvider, degradeServices: degrade, effectsJournalServices: effectsJournal, effectsOutboxServices: effectsOutbox, effectsAssignmentTransitionsServices: effectsAssignmentTransitions, provideNotifyNotify: async () => { lifetime.assertReady(); return notifyNotify; }, provideDiscordBot: async () => { lifetime.assertReady(); return discordBot; } });
  meshLauncher.startLauncher = lifetime.start(meshLauncher.startLauncher);
  const commandsMeshServe = assembleCommandsMeshServe({ meshLauncherServices: meshLauncher, meshLauncherLockServices: meshLauncherLock, diagnosticsLogServices: diagnosticsLog, workspaceServices: workspace, workServices: work, fsServices: fs });
  const commandsMeshGateway = assembleCommandsMeshGateway({ diagnosticsLogServices: diagnosticsLog });
  const commandsMeshLogs = assembleCommandsMeshLogs({ diagnosticsLogServices: diagnosticsLog, globalWorkStoreServices: globalWorkStore, workspaceServices: workspace });
  const commandsMeshTerminalResume = assembleCommandsMeshTerminalResume({ globalWorkStoreServices: globalWorkStore, meshAssignmentReclaimServices: meshAssignmentReclaim, workDispatchServices: workDispatch, workspaceServices: workspace, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, effectsJournalServices: effectsJournal, degradeServices: degrade });
  const commandsMeshRecoverPush = assembleCommandsMeshRecoverPush({ globalWorkStoreServices: globalWorkStore, workspaceServices: workspace, meshRecoveryPushServices: meshRecoveryPush });
  const commandsMeshRekey = assembleCommandsMeshRekey({ globalWorkStoreServices: globalWorkStore, workspaceServices: workspace, workServices: work, effectsJournalServices: effectsJournal, loopAskRequestServices: loopAskRequest, loopStopRequestServices: loopStopRequest, notifyAskMessagesServices: notifyAskMessages, meshWorkerRepoAdmissionServices: meshWorkerRepoAdmission, meshLauncherLockServices: meshLauncherLock });
  const commandsMeshRepo = assembleCommandsMeshRepo({ globalWorkPublisherServices: globalWorkPublisher });
  const globalMeshQuery = assembleGlobalMeshQuery({ workspaceServices: workspace, globalWorkStoreServices: globalWorkStore, globalNodeRegistryServices: globalNodeRegistry, globalWorkPublisherServices: globalWorkPublisher });
  const meshUiServe = assembleMeshUiServe({ boardServeServices: boardServe, globalMeshQueryServices: globalMeshQuery, workServices: work, meshAssignmentServices: meshAssignment, loopStopServices: loopStop, meshTerminalMirrorServices: meshTerminalMirror, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, terminalProvidersServices: terminalProviders, degradeServices: degrade });
  meshUiServe.serveMeshUi = lifetime.server(meshUiServe.serveMeshUi);
  const commandsMeshUi = assembleCommandsMeshUi({ meshUiServeServices: meshUiServe, meshTerminalMirrorServices: meshTerminalMirror, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, diagnosticsLogServices: diagnosticsLog, workServices: work, meshLauncherServices: meshLauncher, meshPresenceServices: meshPresence, degradeServices: degrade, commandsMeshIdentityServices: commandsMeshIdentity, runStoreServices: runStore, provideMeshDeclarations: async () => { lifetime.assertReady(); return meshDeclarations; } });
  const commandsMeshDesktopPreflight = assembleCommandsMeshDesktopPreflight({ meshPresenceServices: meshPresence, workspaceServices: workspace, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, meshRegistryServices: meshRegistry });
  const commandsMeshDesktop = assembleCommandsMeshDesktop({ commandsMeshDesktopPreflightServices: commandsMeshDesktopPreflight });
  const commandsMeshSessionVerbs = assembleCommandsMeshSessionVerbs({ globalMeshQueryServices: globalMeshQuery, workServices: work, meshTerminalRelayBridgeServices: meshTerminalRelayBridge, meshTerminalMirrorServices: meshTerminalMirror, meshSessionServices: meshSession, degradeServices: degrade, commandPort });
  const commandsMeshContribution = assembleCommandsMeshContribution({ commandsMeshIdentityServices: commandsMeshIdentity, commandsMeshHeartbeatServices: commandsMeshHeartbeat, commandsMeshRelayServices: commandsMeshRelay, commandsMeshInviteServices: commandsMeshInvite, commandsMeshJoinServices: commandsMeshJoin, commandsMeshRevokeServices: commandsMeshRevoke, commandsMeshServeServices: commandsMeshServe, commandsMeshGatewayServices: commandsMeshGateway, commandsMeshLogsServices: commandsMeshLogs, commandsMeshTerminalResumeServices: commandsMeshTerminalResume, commandsMeshSessionVerbsServices: commandsMeshSessionVerbs, commandsMeshAssignServices: commandsMeshAssign, commandsMeshRecoverPushServices: commandsMeshRecoverPush, commandsMeshRekeyServices: commandsMeshRekey, commandsMeshRepoServices: commandsMeshRepo, commandsMeshUiServices: commandsMeshUi, commandsMeshDesktopServices: commandsMeshDesktop });
  const commandsMessagingMessaging = assembleCommandsMessagingMessaging({ notifyNotifyServices: notifyNotify, notifySecretServices: notifySecret, provideWork: async () => { lifetime.assertReady(); return work; } });
  const commandsMigrateFolder = assembleCommandsMigrateFolder({ importRecoveryServices: importRecovery, importStoreServices: importStore });
  const commandsNext = assembleCommandsNext({ workReadServices: workRead, itemLockServices: itemLock });
  const integrationsRouting = assembleIntegrationsRouting({ degradeServices: degrade });
  const integrationsServices = assembleIntegrationsServices({ workspaceServices: workspace, workServices: work, workReadServices: workRead, commandsResolveServices: commandsResolve, integrationsRoutingServices: integrationsRouting, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade });
  const commandsObserve = assembleCommandsObserve({ workObserveServices: workObserve, workServices: work });
  const commandsPromoteFindingToChore = assembleCommandsPromoteFindingToChore({ commandsPromoteServices: commandsPromote, workReadServices: workRead });
  const commandsPromoteGapToChore = assembleCommandsPromoteGapToChore({ commandsInsertSharedServices: commandsInsertShared, commandsPromoteServices: commandsPromote });
  const workTestChanged = assembleWorkTestChanged();
  const commandsTest = assembleCommandsTest({ workAuditCensusServices: workAuditCensus, workTestChangedServices: workTestChanged, workReadServices: workRead, workToolchainServices: workToolchain, degradeServices: degrade, runStoreServices: runStore });
  const commandsRegressionGate = assembleCommandsRegressionGate({ provideWorkExamplesAnswers: async () => { lifetime.assertReady(); return workExamplesAnswers; }, meshWorktreeServices: meshWorktree, commandsResolveServices: commandsResolve, commandsTestServices: commandsTest, workToolchainServices: workToolchain, degradeServices: degrade, runStoreServices: runStore });
  const commandsResume = assembleCommandsResume({ commandsResolveServices: commandsResolve, commandsRatchetServices: commandsRatchet, runStoreServices: runStore, effectsRunTransitionsServices: effectsRunTransitions, workReadServices: workRead, itemLockServices: itemLock, loopAskRequestServices: loopAskRequest, loopAskServices: loopAsk, boardMeshExecutionServices: boardMeshExecution, notifyNotifyServices: notifyNotify, workServices: work, workspaceServices: workspace, degradeServices: degrade, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const commandsResync = assembleCommandsResync({ globalWorkStoreServices: globalWorkStore, workspaceServices: workspace, meshResyncServices: meshResync });
  const commandsRunComplete = assembleCommandsRunComplete({ commandsResolveServices: commandsResolve, effectsRunTransitionsServices: effectsRunTransitions, runStoreServices: runStore, globalWorkPublisherServices: globalWorkPublisher });
  const commandsRunStart = assembleCommandsRunStart({ checkDecisions, commandsResolveServices: commandsResolve, workReadServices: workRead, runStoreServices: runStore, meshPresenceServices: meshPresence, effectsRunTransitionsServices: effectsRunTransitions, globalWorkPublisherServices: globalWorkPublisher, itemLockServices: itemLock, meshSessionServices: meshSession });
  const commandsRunStatus = assembleCommandsRunStatus({ commandsResolveServices: commandsResolve, runStoreServices: runStore, cacheReadServices: cacheRead, boardMeshExecutionServices: boardMeshExecution });
  const commandsTasks = assembleCommandsTasks({ commandsResolveServices: commandsResolve, cacheReadServices: cacheRead, workReadServices: workRead });
  const workTriggerDeclaration = assembleWorkTriggerDeclaration({ workLoopsServices: workLoops });
  const commandsTrigger = assembleCommandsTrigger({ workTriggerDeclarationServices: workTriggerDeclaration, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const memoryLocalIndexing = assembleMemoryLocalIndexing({ workReadServices: workRead, importStoreServices: importStore, importMaterializeServices: importMaterialize, runStoreServices: runStore, workObserveServices: workObserve, degradeServices: degrade });
  const workUpgrade = assembleWorkUpgrade({  });
  const commandsUpgrade = assembleCommandsUpgrade({ workUpgradeServices: workUpgrade });
  const commandsValidate = assembleCommandsValidate({ commandsDoctorServices: commandsDoctor, workServices: work });
  const commandsWorkMemory = assembleCommandsWorkMemory({ workMemoryServices: workMemory, commandsResolveServices: commandsResolve, effectsDocTransitionsServices: effectsDocTransitions, globalWorkPublisherServices: globalWorkPublisher, terminalProvidersServices: terminalProviders, degradeServices: degrade });
  const commandsWorkUi = assembleCommandsWorkUi({ boardServeServices: boardServe, meshUiServeServices: meshUiServe });
  const discordCommands = assembleDiscordCommands({ degradeServices: degrade, notifyAskMessagesServices: notifyAskMessages, loopStopRequestServices: loopStopRequest, provideLoopStop: async () => { lifetime.assertReady(); return loopStop; } });
  const discordGateway = assembleDiscordGateway({ degradeServices: degrade });
  const discordReplies = assembleDiscordReplies({ loopAskRequestServices: loopAskRequest, notifyAskMessagesServices: notifyAskMessages });
  const discordBot = assembleDiscordBot({ degradeServices: degrade, discordCommandsServices: discordCommands, discordGatewayServices: discordGateway, discordRepliesServices: discordReplies, loopAskRequestServices: loopAskRequest, notifyAskMessagesServices: notifyAskMessages, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; }, provideWork: async () => { lifetime.assertReady(); return work; }, provideMeshPresence: async () => { lifetime.assertReady(); return meshPresence; }, provideWorkAcceptorObservations: async () => { lifetime.assertReady(); return workAcceptorObservations; } });
  const memoryGraphifyBackend = assembleMemoryGraphifyBackend({ commandCoreServices: commandPort, memoryLocalIndexingServices: memoryLocalIndexing });
  const memoryLocalBackend = assembleMemoryLocalBackend({ memoryLocalIndexingServices: memoryLocalIndexing });
  const meshDeclarations = assembleMeshDeclarations({ meshPresenceServices: meshPresence, runStoreServices: runStore, commandsRunRetryServices: commandsRunRetry, workServices: work, loopStopRequestServices: loopStopRequest, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const storyContractDerive = assembleStoryContractDerive({ codeRelationsServices: codeRelations });
  const workExamplesAnswers = assembleWorkExamplesAnswers({ agentSessionDriverServices: agentSessionDriver, degradeServices: degrade, runStoreServices: runStore, runSpendIngestServices: runSpendIngest, workObserveServices: workObserve });
  const workInit = assembleWorkInit({ workspaceServices: workspace, workMemoryServices: workMemory, configInspectServices: configInspect });
  const commandsInitUpdate = assembleCommandsInitUpdate({ env, workObserve, workInitServices: workInit, workMemoryServices: workMemory, configInspectServices: configInspect, workDoctorExamplesServices: workDoctorExamples, workServices: work, provideCommandCore: async () => { lifetime.assertReady(); return commandCore; } });
  const commandsAssetsUi = assembleCommandsAssetsUi({ provideSetupUi: async () => { lifetime.assertReady(); return setupUi; } });
  const spineFace = assembleSpineFace({ commandCoreServices: commandPort, effectsJournalServices: effectsJournal, effectsDispatchServices: effectsDispatch, degradeServices: degrade, provideGlobalWorkStore: async () => { lifetime.assertReady(); return globalWorkStore; }, provideGlobalWorkPublisher: async () => { lifetime.assertReady(); return globalWorkPublisher; }, applicationEnv: env });
  const scaffold = assembleScaffold({ fsServices: fs, workspaceServices: workspace });
  const commandsAssetsShow = assembleCommandsAssetsShow({ fsServices: fs, workspaceServices: workspace });
  const commandsAssetsRemove = assembleCommandsAssetsRemove({ fsServices: fs, workspaceServices: workspace });
  const commandsAssetsAdd = assembleCommandsAssetsAdd({ provideScaffold: async () => { lifetime.assertReady(); return scaffold; } });
  const commandsValidateShared = assembleCommandsValidateShared({ configInspectServices: configInspect });
  const commandsAssetsApply = assembleCommandsAssetsApply({ fsServices: fs, dslServices: dsl, workspaceServices: workspace, configInspectServices: configInspect, commandsValidateSharedServices: commandsValidateShared });
  const commandsAssetsList = assembleCommandsAssetsList({ configInspectServices: configInspect });
  const commandsAssetsRefs = assembleCommandsAssetsRefs({ configEditorServices: configEditor, workspaceServices: workspace });
  const commandsPackagesInstall = assembleCommandsPackagesInstall({ dslServices: dsl, workspaceServices: workspace });
  const commandsPackagesList = assembleCommandsPackagesList({ dslServices: dsl, workspaceServices: workspace });
  const commandsPackagesShow = assembleCommandsPackagesShow({ dslServices: dsl, workspaceServices: workspace });
  const commandsProjectDoctor = assembleCommandsProjectDoctor({ configInspectServices: configInspect, commandsValidateSharedServices: commandsValidateShared });
  const workspaceWriter = assembleWorkspaceWriter({ fsServices: fs, configEditorServices: configEditor, workspaceServices: workspace });
  const commandsProjectMigrate = assembleCommandsProjectMigrate({ dslServices: dsl, fsServices: fs, workspaceServices: workspace, workspaceWriterServices: workspaceWriter });
  const commandsProjectShow = assembleCommandsProjectShow({ configInspectServices: configInspect });
  const sync = assembleSync({ dslServices: dsl, workspaceServices: workspace });
  const commandsAssetsValidate = assembleCommandsAssetsValidate({ commandsValidateSharedServices: commandsValidateShared });
  const commandsPackagesValidate = assembleCommandsPackagesValidate({ fsServices: fs, workspaceServices: workspace, commandsValidateSharedServices: commandsValidateShared });
  const commandsProjectInit = assembleCommandsProjectInit({ fsServices: fs, workspaceWriterServices: workspaceWriter, workspaceServices: workspace });
  const commandsProjectValidate = assembleCommandsProjectValidate({ commandsValidateSharedServices: commandsValidateShared });
  // A cloud run sends this machine's own aof to the VM, so it needs the checkout aof runs from; a packaged aof has none.
  const cloudHome = workspace.globalWorkspacePaths({ env });
  const cloudCommands = createCloudCommands({
    configPath: cloudHome.configPath,
    cloudRoot: path.join(cloudHome.workspaceDir, 'cloud'),
    aofSource: isPackaged() ? null : fileURLToPath(new URL('../../../../', import.meta.url)),
  });
  const commandCore = assembleCommandCore({ cloudCommands, sessionsCleanupCommand: sessionCleanup.command, commandsGraphImpactServices: commandsGraphImpact, commandsMeshContributionServices: commandsMeshContribution, workServices: work, commandsListServices: commandsList, commandsControlsShowServices: commandsControlsShow, commandsControlsMapServices: commandsControlsMap, commandsControlsCheckServices: commandsControlsCheck, commandsControlsDocumentServices: commandsControlsDocument, commandsControlsRecordServices: commandsControlsRecord, commandsContinueServices: commandsContinue, commandsDriveServices: commandsDrive, commandsLoopServices: commandsLoop, commandsStartServices: commandsStart, commandsResyncServices: commandsResync, commandsDocServices: commandsDoc, commandsTasksServices: commandsTasks, commandsValidateServices: commandsValidate, commandsNextServices: commandsNext, commandsDispatchServices: commandsDispatch, commandsFeedbackServices: commandsFeedback, commandsDoctorServices: commandsDoctor, commandsAuditServices: commandsAudit, commandsTriggerServices: commandsTrigger, commandsGradeServices: commandsGrade, commandsRatchetServices: commandsRatchet, commandsCountersServices: commandsCounters, commandsGraphBuildServices: commandsGraphBuild, commandsGraphQueryServices: commandsGraphQuery, commandsGraphTriageServices: commandsGraphTriage, commandsGraphExportServices: commandsGraphExport, commandsGraphImportServices: commandsGraphImport, commandsGraphFetchServices: commandsGraphFetch, commandsGraphPublishServices: commandsGraphPublish, commandsGraphPruneServices: commandsGraphPrune, commandsTestServices: commandsTest, commandsImportMilestoneServices: commandsImportMilestone, commandsMigrateFolderServices: commandsMigrateFolder, integrationsServicesServices: integrationsServices, diagramsRasterizeServices: diagramsRasterize, commandsRunStartServices: commandsRunStart, commandsRunCompleteServices: commandsRunComplete, commandsRunStatusServices: commandsRunStatus, commandsItemStatusServices: commandsItemStatus, commandsRegressionGateServices: commandsRegressionGate, commandsRunRetryServices: commandsRunRetry, commandsResumeServices: commandsResume, commandsAssessServices: commandsAssess, commandsGraphServeServices: commandsGraphServe, commandsDiagramPlanServices: commandsDiagramPlan, commandsDiagramExportServices: commandsDiagramExport, commandsDiagramFileServices: commandsDiagramFile, commandsMessagingMessagingServices: commandsMessagingMessaging, commandsWorkUiServices: commandsWorkUi, commandsAssetsUiServices: commandsAssetsUi, commandsFindServices: commandsFind, commandsObserveServices: commandsObserve, commandsWorkMemoryServices: commandsWorkMemory, commandsInitUpdateServices: commandsInitUpdate, commandsProjectInitServices: commandsProjectInit, commandsInsertMilestoneServices: commandsInsertMilestone, commandsInsertUatServices: commandsInsertUat, commandsInsertStoryServices: commandsInsertStory, commandsInsertChoreServices: commandsInsertChore, commandsPrototypeServices: commandsPrototype, commandsPromoteServices: commandsPromote, commandsArchiveServices: commandsArchive, commandsAutoApproveServices: commandsAutoApprove, commandsRenumberServices: commandsRenumber, commandsPromoteGapToChoreServices: commandsPromoteGapToChore, commandsPromoteFindingToChoreServices: commandsPromoteFindingToChore, commandsUpgradeServices: commandsUpgrade, commandsAssetsListServices: commandsAssetsList, commandsPackagesListServices: commandsPackagesList, commandsProjectShowServices: commandsProjectShow, commandsAssetsShowServices: commandsAssetsShow, commandsAssetsAddServices: commandsAssetsAdd, commandsAssetsRemoveServices: commandsAssetsRemove, commandsAssetsRefsServices: commandsAssetsRefs, commandsAssetsValidateServices: commandsAssetsValidate, commandsAssetsApplyServices: commandsAssetsApply, commandsPackagesShowServices: commandsPackagesShow, commandsPackagesValidateServices: commandsPackagesValidate, commandsPackagesInstallServices: commandsPackagesInstall, commandsProjectValidateServices: commandsProjectValidate, commandsProjectDoctorServices: commandsProjectDoctor, commandsProjectMigrateServices: commandsProjectMigrate });
  lifetime.ready();
  const application = Object.freeze({
    ...commandPort,
    cli: spineFace,
    paths: workspace,
    work: Object.freeze({
      records: work,
      items: effectsItemTransitions,
      documents: effectsDocTransitions,
      streams: effectsStreamTransitions,
      harness: effectsHarnessTransitions,
      digestTemplate: workDigestTemplate,
      observe: workObserve,
      acceptor: Object.freeze({
        criterion: workAcceptorCriterion,
        observations: workAcceptorObservations,
        store: workAcceptorStore,
      }),
      commandTools: Object.freeze({
        archive: Object.freeze({
          ARCHIVE_FLAGS: commandsArchive.ARCHIVE_FLAGS,
          renderArchive: commandsArchive.renderArchive,
          runArchive: commandsArchive.runArchive,
        }),
        audit: Object.freeze({
          DEFAULT_ANCHOR_STALE_DAYS: commandsAudit.DEFAULT_ANCHOR_STALE_DAYS,
          anchorWindowFromConfig: commandsAudit.anchorWindowFromConfig,
          readAuditedSettings: commandsAudit.readAuditedSettings,
          registerItems: commandsAudit.registerItems,
          resolveRoleRouting: commandsAudit.resolveRoleRouting,
        }),
        resolve: Object.freeze({
          requireLocalCheckout: commandsResolve.requireLocalCheckout,
          resolveDrivenRun: commandsResolve.resolveDrivenRun,
          resolveItem: commandsResolve.resolveItem,
          resolveItemExact: commandsResolve.resolveItemExact,
        }),
        continue: Object.freeze({
          createPhaseDoorCommand: commandsContinue.createPhaseDoorCommand,
          resolveContinueDecision: commandsContinue.resolveContinueDecision,
          resolveDirectivePhase: commandsContinue.resolveDirectivePhase,
        }),
        runRetry: Object.freeze({
          resolveAttemptCeiling: commandsRunRetry.resolveAttemptCeiling,
        }),
        counters: Object.freeze({
          observeCounters: commandsCounters.observeCounters,
        }),
        doctor: Object.freeze({
          readRenameMap: commandsDoctor.readRenameMap,
        }),
        grade: Object.freeze({
          spawnRubricAsync: commandsGrade.spawnRubricAsync,
          GRADE_REENTRANCY_ENV: commandsGrade.GRADE_REENTRANCY_ENV,
          RUBRIC_CONFIG_KEY: commandsGrade.RUBRIC_CONFIG_KEY,
          declaredRubric: commandsGrade.declaredRubric,
          gatherClaimProvenance: commandsGrade.gatherClaimProvenance,
          planRubric: commandsGrade.planRubric,
          reportObservation: commandsGrade.reportObservation,
          rubricChildEnv: commandsGrade.rubricChildEnv,
          rubricSpawnOptions: commandsGrade.rubricSpawnOptions,
          usableCommand: commandsGrade.usableCommand,
        }),
        insertShared: Object.freeze({
          INSERT_FLAGS: commandsInsertShared.INSERT_FLAGS,
          guardSlotOpenCount: commandsInsertShared.guardSlotOpenCount,
          normalizeSlug: commandsInsertShared.normalizeSlug,
          parseDependsInput: commandsInsertShared.parseDependsInput,
          parsePosition: commandsInsertShared.parsePosition,
          renderBlankTemplate: commandsInsertShared.renderBlankTemplate,
          runInsertStory: commandsInsertShared.runInsertStory,
          scaffoldBacklogDriver: commandsInsertShared.scaffoldBacklogDriver,
          stripBundleMarker: commandsInsertShared.stripBundleMarker,
        }),
        promote: Object.freeze({
          archivedCollisions: commandsPromote.archivedCollisions,
          classifyDepends: commandsPromote.classifyDepends,
          numbersWritten: commandsPromote.numbersWritten,
          prefixFirstHeading: commandsPromote.prefixFirstHeading,
          runInsertTopLevel: commandsPromote.runInsertTopLevel,
          runPromote: commandsPromote.runPromote,
          stampNumber: commandsPromote.stampNumber,
        }),
        itemStatus: Object.freeze({
          GATE_MISSING: commandsItemStatus.GATE_MISSING,
          GATE_RED: commandsItemStatus.GATE_RED,
          OVERRIDE_REASON_REQUIRED: commandsItemStatus.OVERRIDE_REASON_REQUIRED,
          CODE_REVIEW_MISSING: commandsItemStatus.CODE_REVIEW_MISSING,
          SKIP_REASON_REQUIRED: commandsItemStatus.SKIP_REASON_REQUIRED,
          SKIP_SCOPE: commandsItemStatus.SKIP_SCOPE,
        }),
        list: Object.freeze({
          applyAskOverlay: commandsList.applyAskOverlay,
        }),
        next: Object.freeze({
          mergeSkipped: commandsNext.mergeSkipped,
        }),
        promoteFindingToChore: Object.freeze({
          runPromoteFindingToChore: commandsPromoteFindingToChore.runPromoteFindingToChore,
        }),
        promoteGapToChore: Object.freeze({
          runPromoteGapToChore: commandsPromoteGapToChore.runPromoteGapToChore,
        }),
        ratchet: Object.freeze({
          observeRatchet: commandsRatchet.observeRatchet,
          resolveRatchetBase: commandsRatchet.resolveRatchetBase,
        }),
        test: Object.freeze({
          ALL_IN_STORY_WORK: commandsTest.ALL_IN_STORY_WORK,
          FAILED_NO_RED: commandsTest.FAILED_NO_RED,
          FAILED_UNATTRIBUTED: commandsTest.FAILED_UNATTRIBUTED,
          FIX_ROUND_LINE: commandsTest.FIX_ROUND_LINE,
          FIX_STOPPED: commandsTest.FIX_STOPPED,
          FORM_CONFLICT: commandsTest.FORM_CONFLICT,
          FORM_MISSING: commandsTest.FORM_MISSING,
          NO_FORM: commandsTest.NO_FORM,
          NOT_A_SUITE: commandsTest.NOT_A_SUITE,
          REASON_MISSING: commandsTest.REASON_MISSING,
          TEST_FORMS: commandsTest.TEST_FORMS,
          baselineServices: commandsTest.baselineServices,
          chainStop: commandsTest.chainStop,
          runTest: commandsTest.runTest,
          storyWorkOf: commandsTest.storyWorkOf,
        }),
        regressionGate: Object.freeze({
          DIRTY_TREE: commandsRegressionGate.DIRTY_TREE,
          JOBS_INVALID: commandsRegressionGate.JOBS_INVALID,
          JOBS_UNDECLARED: commandsRegressionGate.JOBS_UNDECLARED,
          SETTINGS_CONFLICT: commandsRegressionGate.SETTINGS_CONFLICT,
          STOPPED: commandsRegressionGate.STOPPED,
          cleanLaunchEnv: commandsRegressionGate.cleanLaunchEnv,
          regressionGateCommand: commandsRegressionGate.regressionGateCommand,
          runRegressionGate: commandsRegressionGate.runRegressionGate,
        }),
        validate: Object.freeze({
          validateWork: commandsValidate.validateWork,
        }),
      }),
      contentRead: workContentRead,
      audit: Object.freeze({
        census: workAuditCensus,
        evidence: workAuditEvidence,
        promptLayer: workAuditPromptLayer,
        seamLiveness: workAuditSeamLiveness,
        declaredBounds: workAuditDeclaredBounds,
        report: workAuditReport,
      }),
      read: workRead,
      doctorDiagrams: workDoctorDiagrams,
      doctorExamples: workDoctorExamples,
      doctor: workDoctor,
      integrations: Object.freeze({
        routing: integrationsRouting,
      }),
      testChanged: workTestChanged,
      toolchain: workToolchain,
      upgrade: workUpgrade,
      storyContractDerive: storyContractDerive,
      examples: Object.freeze({
        answers: workExamplesAnswers,
      }),
    }),
    execution: Object.freeze({
      runs: runStore,
      sessions: agentSessionDriver,
      runtimeSessions: runtimeSession,
      transitions: effectsRunTransitions,
      terminal: Object.freeze({
        screen: terminalScreen,
        sessionScreen: terminalSessionScreen,
        providers: terminalProviders,
      }),
      claudeTrust: claudeTrust,
      terminalSessions: terminalSessions,
      runHeartbeatConsumption: runHeartbeatConsumption,
      diagrams: Object.freeze({
        rasterize: diagramsRasterize,
      }),
      runSessionCapture: runSessionCapture,
      runSpendIngest: runSpendIngest,
    }),
    effects: Object.freeze({
      journal: effectsJournal,
      reactors: effectsTable,
      dispatcher: effectsDispatch,
      outbox: effectsOutbox,
      reconcile: effectsReconcile,
    }),
    mesh: Object.freeze({
      store: globalWorkStore,
      worker: meshWorkerExecution,
      assignments: meshAssignment,
      transitions: effectsAssignmentTransitions,
      launcher: meshLauncher,
      locks: itemLock,
      nodes: meshStore,
      sessions: meshSession,
      sessionHooks: commandsMeshSession,
      boardMeshExecution: boardMeshExecution,
      cacheRead: cacheRead,
      worktree: meshWorktree,
      presence: meshPresence,
      globalNodeRegistry: globalNodeRegistry,
      globalWorkPublisher: globalWorkPublisher,
      launcherLock: meshLauncherLock,
      registry: meshRegistry,
      commandTools: Object.freeze({
        mesh: Object.freeze({
          identity: Object.freeze({
            resolveInstallSalt: commandsMeshIdentity.resolveInstallSalt,
            keyedByOldId: commandsMeshIdentity.keyedByOldId,
          }),
          recoverPush: Object.freeze({
            recoverPush: commandsMeshRecoverPush.recoverPush,
          }),
          rekey: Object.freeze({
            previewRekey: commandsMeshRekey.previewRekey,
            applyRekey: commandsMeshRekey.applyRekey,
          }),
          repo: Object.freeze({
            publishRepoToMesh: commandsMeshRepo.publishRepoToMesh,
          }),
          desktopPreflight: Object.freeze({
            PREFLIGHT_CHECKS: commandsMeshDesktopPreflight.PREFLIGHT_CHECKS,
            HEARTBEAT_HOOK_ID: commandsMeshDesktopPreflight.HEARTBEAT_HOOK_ID,
            defaultRunner: commandsMeshDesktopPreflight.defaultRunner,
            PREFLIGHT_SEAMS: commandsMeshDesktopPreflight.PREFLIGHT_SEAMS,
            preflightSeams: commandsMeshDesktopPreflight.preflightSeams,
            runPreflight: commandsMeshDesktopPreflight.runPreflight,
            renderPreflight: commandsMeshDesktopPreflight.renderPreflight,
          }),
          desktop: Object.freeze({
            DESKTOP_APP_EXE: commandsMeshDesktop.DESKTOP_APP_EXE,
            WEBVIEW2_BOOTSTRAPPER: commandsMeshDesktop.WEBVIEW2_BOOTSTRAPPER,
            resolveDesktopInstallDir: commandsMeshDesktop.resolveDesktopInstallDir,
            installDesktopApp: commandsMeshDesktop.installDesktopApp,
            discoverDesktopApp: commandsMeshDesktop.discoverDesktopApp,
            launchDesktopApp: commandsMeshDesktop.launchDesktopApp,
            desktopProcessName: commandsMeshDesktop.desktopProcessName,
            parseTasklistPids: commandsMeshDesktop.parseTasklistPids,
            parsePgrepPids: commandsMeshDesktop.parsePgrepPids,
            findDesktopProcesses: commandsMeshDesktop.findDesktopProcesses,
            stopDesktopApp: commandsMeshDesktop.stopDesktopApp,
            AUTOSTART_RUN_KEY: commandsMeshDesktop.AUTOSTART_RUN_KEY,
            AUTOSTART_VALUE_NAME: commandsMeshDesktop.AUTOSTART_VALUE_NAME,
            resolveAutostartAction: commandsMeshDesktop.resolveAutostartAction,
            applyAutostart: commandsMeshDesktop.applyAutostart,
            renderAutostart: commandsMeshDesktop.renderAutostart,
          }),
          contribution: Object.freeze({
            meshContribution: commandsMeshContribution.meshContribution,
          }),
        }),
      }),
      relay: meshRelay,
      terminalRelayBridge: meshTerminalRelayBridge,
      recoveryPush: meshRecoveryPush,
      resync: meshResync,
      workerStreamClient: workerStreamClient,
      relayClient: meshRelayClient,
      controlStreamServer: controlStreamServer,
      parkResume: meshParkResume,
      workerLaunch: meshWorkerLaunch,
      workerRepoAdmission: meshWorkerRepoAdmission,
      sessionSpawnHandler: meshSessionSpawnHandler,
      terminalMirror: meshTerminalMirror,
      terminalInput: meshTerminalInput,
      assignmentReclaim: meshAssignmentReclaim,
      cloneCredentialProvider: meshCloneCredentialProvider,
      globalMeshQuery: globalMeshQuery,
      uiServe: meshUiServe,
      declarations: meshDeclarations,
    }),
    server: Object.freeze({
      board: boardUi,
      mcp: graphMcpServer,
      serve: boardServe,
      terminalWs: terminalWs,
      setupUi: setupUi,
      commandTools: Object.freeze({
        workUi: Object.freeze({
          resolveStandaloneFleetOrigin: commandsWorkUi.resolveStandaloneFleetOrigin,
        }),
      }),
    }),
    foundation: Object.freeze({
      files: fs,
      degrade: degrade,
      diagnostics: diagnosticsLog,
    }),
    assets: Object.freeze({
      dsl: dsl,
      configInspect: configInspect,
      configEditor: configEditor,
      work: Object.freeze({
        init: workInit,
      }),
      scaffold: scaffold,
      commandTools: Object.freeze({
        validateShared: Object.freeze({
          buildProjectValidationReport: commandsValidateShared.buildProjectValidationReport,
          buildGlobalValidationReport: commandsValidateShared.buildGlobalValidationReport,
          adapterWarningLines: commandsValidateShared.adapterWarningLines,
          renderValidationReport: commandsValidateShared.renderValidationReport,
          VALIDATE_FLAGS: commandsValidateShared.VALIDATE_FLAGS,
        }),
      }),
      workspaceWriter: workspaceWriter,
      sync: sync,
    }),
    graph: Object.freeze({
      work: Object.freeze({
        loops: workLoops,
      }),
      commandTools: Object.freeze({
        controlsDocument: Object.freeze({
          createControlsDocumentCommand: commandsControlsDocument.createControlsDocumentCommand,
        }),
        controlsRecord: Object.freeze({
          EXECUTION_RECORD_BASENAME: commandsControlsRecord.EXECUTION_RECORD_BASENAME,
          SIGNOFF_DIVIDER: commandsControlsRecord.SIGNOFF_DIVIDER,
          SIGNOFF_HEADER: commandsControlsRecord.SIGNOFF_HEADER,
          SIGNOFF_HEADING: commandsControlsRecord.SIGNOFF_HEADING,
          SIGNOFF_PLACEHOLDER: commandsControlsRecord.SIGNOFF_PLACEHOLDER,
          SIGNOFF_VERDICTS: commandsControlsRecord.SIGNOFF_VERDICTS,
          composeSignoffBlock: commandsControlsRecord.composeSignoffBlock,
          createControlsRecordCommand: commandsControlsRecord.createControlsRecordCommand,
          parseSignoffRows: commandsControlsRecord.parseSignoffRows,
        }),
        controlsMap: Object.freeze({
          KIND_SHAPES: commandsControlsMap.KIND_SHAPES,
          createControlsMapCommand: commandsControlsMap.createControlsMapCommand,
          renderLoopGraph: commandsControlsMap.renderLoopGraph,
        }),
        controlsCheck: Object.freeze({
          createControlsCheckCommand: commandsControlsCheck.createControlsCheckCommand,
          resolveAnchorAuthorities: commandsControlsCheck.resolveAnchorAuthorities,
          validateControls: commandsControlsCheck.validateControls,
        }),
        controlsShow: Object.freeze({
          createControlsShowCommand: commandsControlsShow.createControlsShowCommand,
        }),
      }),
    }),
    loop: Object.freeze({
      stopRequest: loopStopRequest,
      work: Object.freeze({
        dispatch: workDispatch,
      }),
      commandTools: Object.freeze({
        dispatch: Object.freeze({
          settleLaneProjectionEffects: commandsDispatch.settleLaneProjectionEffects,
        }),
        drive: Object.freeze({
          PHASE_MODE_FLAGS: commandsDrive.PHASE_MODE_FLAGS,
          composeFixInput: commandsDrive.composeFixInput,
          createPhaseDriverCommand: commandsDrive.createPhaseDriverCommand,
          phaseCommand: commandsDrive.phaseCommand,
          resolvePhaseResumeTarget: commandsDrive.resolvePhaseResumeTarget,
        }),
        loop: Object.freeze({
          DOCTOR_GATE_CODES: commandsLoop.DOCTOR_GATE_CODES,
          LOOP_FIX_TRANSPORT_KEYS: commandsLoop.LOOP_FIX_TRANSPORT_KEYS,
          PHASE_LOOPS: commandsLoop.PHASE_LOOPS,
          SHELL_LOOP_ID: commandsLoop.SHELL_LOOP_ID,
          admitResumeBuildRun: commandsLoop.admitResumeBuildRun,
          admittedDoctorFindings: commandsLoop.admittedDoctorFindings,
          applyGradeBaseline: commandsLoop.applyGradeBaseline,
          failingCountFromGrade: commandsLoop.failingCountFromGrade,
          fixTransport: commandsLoop.fixTransport,
          gradeFindings: commandsLoop.gradeFindings,
          gradeRoute: commandsLoop.gradeRoute,
          gradeStopCode: commandsLoop.gradeStopCode,
          gradeStopProducer: commandsLoop.gradeStopProducer,
          gradeSummary: commandsLoop.gradeSummary,
          mergeGateFindings: commandsLoop.mergeGateFindings,
          readGradeBaseline: commandsLoop.readGradeBaseline,
          recordBuildProgress: commandsLoop.recordBuildProgress,
          renderLoopState: commandsLoop.renderLoopState,
          runLoopBody: commandsLoop.runLoopBody,
          runLoopLaunch: commandsLoop.runLoopLaunch,
        }),
        trigger: Object.freeze({
          LEVEL_FLAG: commandsTrigger.LEVEL_FLAG,
          LOOP_INPUT_KEYS: commandsTrigger.LOOP_INPUT_KEYS,
          RESOLVED_TRIGGER_KEYS: commandsTrigger.RESOLVED_TRIGGER_KEYS,
          TRIGGER_GATE_READING_FAILED: commandsTrigger.TRIGGER_GATE_READING_FAILED,
          TRIGGER_GATE_READING_UNOBTAINED: commandsTrigger.TRIGGER_GATE_READING_UNOBTAINED,
          TRIGGER_GATE_READING_UNREACHABLE: commandsTrigger.TRIGGER_GATE_READING_UNREACHABLE,
          TRIGGER_LOOP_UNREGISTERED: commandsTrigger.TRIGGER_LOOP_UNREGISTERED,
          TRIGGER_SIGNAL_UNMATCHED: commandsTrigger.TRIGGER_SIGNAL_UNMATCHED,
          TRIGGER_SIGNAL_UNREADABLE: commandsTrigger.TRIGGER_SIGNAL_UNREADABLE,
          TRIGGER_SOURCE_UNDECLARED_GAP: commandsTrigger.TRIGGER_SOURCE_UNDECLARED_GAP,
          TRIGGER_SOURCE_UNKNOWN: commandsTrigger.TRIGGER_SOURCE_UNKNOWN,
          TRIGGER_SOURCE_UNRESOLVABLE_HERE: commandsTrigger.TRIGGER_SOURCE_UNRESOLVABLE_HERE,
          TRIGGER_SOURCE_UNRESOLVED_GAP: commandsTrigger.TRIGGER_SOURCE_UNRESOLVED_GAP,
          TRIGGER_UNKNOWN: commandsTrigger.TRIGGER_UNKNOWN,
          buildTriggerReport: commandsTrigger.buildTriggerReport,
        }),
      }),
      askRequest: loopAskRequest,
      loopProgress: loopProgress,
      childDrive: loopChildDrive,
      ask: loopAsk,
      cycle: loopCycle,
      wave: loopWave,
      loopDiag: loopDiag,
      stop: loopStop,
      workTrigger: Object.freeze({
        declaration: workTriggerDeclaration,
      }),
    }),
    knowledge: Object.freeze({
      graphify: graphify,
      engine: knowledgeEngine,
      commandTools: Object.freeze({
        graph: Object.freeze({
          build: Object.freeze({
            isNetworkBackend: knowledgeEngine.isNetworkBackend,
            isKnownNetworkBackend: knowledgeEngine.isKnownNetworkBackend,
            classifyEgress: knowledgeEngine.classifyEgress,
            readBuiltGraph: knowledgeEngine.readBuiltGraph,
          }),
        }),
      }),
      import: Object.freeze({
        store: importStore,
        recovery: importRecovery,
        materialize: importMaterialize,
      }),
      work: Object.freeze({
        memory: workMemory,
      }),
      memory: Object.freeze({
        localIndexing: memoryLocalIndexing,
        graphifyBackend: memoryGraphifyBackend,
        localBackend: memoryLocalBackend,
      }),
    }),
    messaging: Object.freeze({
      secret: notifySecret,
      askMessages: notifyAskMessages,
      notify: notifyNotify,
      commandTools: Object.freeze({
        messaging: Object.freeze({
          messaging: Object.freeze({
            messagingContribution: commandsMessagingMessaging.messagingContribution,
          }),
        }),
      }),
      discord: Object.freeze({
        commands: discordCommands,
        gateway: discordGateway,
        replies: discordReplies,
        buttons: Object.freeze({ handleButton: discordBot.handleButton }),
        bot: discordBot,
      }),
    }),
    integrations: Object.freeze({
      notion: Object.freeze({
        commandTools: Object.freeze({
          notionAssociate: Object.freeze({
            CLEAR_SENTINEL: integrationsServices.built.notion.associate.CLEAR_SENTINEL,
          }),
          notionSyncWork: Object.freeze({
            NOTION_SETUP_HINT: integrationsServices.built.notion.syncWork.NOTION_SETUP_HINT,
            defaultNotionSpawnFor: integrationsServices.built.notion.syncWork.defaultNotionSpawnFor,
          }),
        }),
        mapping: integrationsServices.built.notion.mapping,
        sync: integrationsServices.built.notion.sync,
        cli: integrationsServices.built.notion.cli,
        syncWork: integrationsServices.built.notion.syncWork,
      }),
    }),
    async close() {
      try { await lifetime.close(); }
      finally { for (const entry of meshWorkerExecution.listActiveWorktrees()) meshWorkerExecution.clearActiveWorktree(entry.assignmentId); }
    },
  });
  return { application };
}

export function createApplication(options) {
  return assembleApplication(options).application;
}
