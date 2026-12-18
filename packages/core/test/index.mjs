import { buildInfoTests } from "./build-info.suite.mjs";
import { bundleModelMapTests } from "./bundle-model-map.suite.mjs";
import { promptVersionTests } from "./prompt-version.suite.mjs";
import { bundleSpikeChoreMembershipTests } from "./bundle-spike-chore-membership.suite.mjs";
import { bundleTests } from "./bundle.suite.mjs";
import { bundleComposeTests } from "./bundle-compose.suite.mjs";
import { cleanTests } from "./clean.suite.mjs";
import { harnessHistoryTests } from "./harness-history.suite.mjs";
import { frozenSetCompiledTests } from "./frozen-set-compiled.suite.mjs";
import { opencodeHookTests } from "./opencode-hooks.suite.mjs";
import { packageTests } from "./packages.suite.mjs";
import { toolProviderRegistryTests } from "./tool-provider-registry.suite.mjs";
import { promptTests } from "./prompt.suite.mjs";
import { notionDescriptorTests } from "./notion-descriptor.suite.mjs";
import { headroomStoreFirstTests } from "./headroom-store-first.suite.mjs";
import { planningInitTests } from "./planning-init.suite.mjs";
import { planningCoworkPluginTests } from "./planning-cowork-plugin.suite.mjs";
import { planningCoworkPlannerTests } from "./planning-cowork-planner.suite.mjs";
import { identitySidecarPersistTests } from "./identity-sidecar-persist.suite.mjs";
import { modelTests } from "./model.suite.mjs";
import { codexNativeAssetTests } from "./codex-native-assets.suite.mjs";
import { codexOwnershipTests } from "./codex-ownership.suite.mjs";
import { hyperagentRuntimeTests } from "./hyperagent-runtime.suite.mjs";
import { bundleRuntimeVariantTests } from "./bundle-runtime-variants.suite.mjs";
import { assetReferenceTests } from "./asset-references.suite.mjs";
import { toolStorePathResolutionTests } from "./tool-store-path-resolution.suite.mjs";
import { catalogTests } from "./catalog.suite.mjs";
import { frameworkTests } from "./frameworks.suite.mjs";
import { workOrchestratorTests } from "./work-orchestrator.suite.mjs";
import { pathTests } from "./paths.suite.mjs";
import { recordsFollowTheStoryTests } from "./records-follow-the-story.suite.mjs";
import { workUpdateTests } from "./work-update.suite.mjs";
import { workspaceTests } from "./workspace.suite.mjs";
import { adapterWarningTests } from "./adapter-warnings.suite.mjs";
import { configEditorTests } from "./config-editor.suite.mjs";
import { dslPrimitiveTests } from "./dsl-primitives.suite.mjs";
import { graphRenderedFacesTests } from "./graph-rendered-faces.suite.mjs";
import { headroomProvisionPlatformTests } from "./headroom-provision-platform.suite.mjs";
import { notionDoctorTests } from "./notion-doctor.suite.mjs";
import { renderPlanTests } from "./render-plan.suite.mjs";
import { toolDoctorChecksTests } from "./tool-doctor-checks.suite.mjs";
import { workDelegationTests } from "./work-delegation.suite.mjs";
import { agentModelSoloInertTests } from "./agent-model-solo-inert.suite.mjs";
import { headroomToggleCliTests } from "./headroom-toggle-cli.suite.mjs";
import { workInitTests } from "./work-init.suite.mjs";
import { practiceRenderLaneTests } from "./practice-render-lane.suite.mjs";

export const tests = [
  ...buildInfoTests,
  ...bundleModelMapTests,
  ...promptVersionTests,
  ...bundleSpikeChoreMembershipTests,
  ...bundleTests,
  ...bundleComposeTests,
  ...cleanTests,
  ...harnessHistoryTests,
  ...frozenSetCompiledTests,
  ...opencodeHookTests,
  ...packageTests,
  ...toolProviderRegistryTests,
  ...promptTests,
  ...notionDescriptorTests,
  ...headroomStoreFirstTests,
  ...planningInitTests,
  ...planningCoworkPluginTests,
  ...planningCoworkPlannerTests,
  ...identitySidecarPersistTests,
  ...modelTests,
  ...codexNativeAssetTests,
  ...codexOwnershipTests,
  ...hyperagentRuntimeTests,
  ...bundleRuntimeVariantTests,
  ...assetReferenceTests,
  ...toolStorePathResolutionTests,
  ...catalogTests,
  ...frameworkTests,
  ...workOrchestratorTests,
  ...pathTests,
  ...recordsFollowTheStoryTests,
  ...workUpdateTests,
  ...workspaceTests,
  ...adapterWarningTests,
  ...configEditorTests,
  ...dslPrimitiveTests,
  ...graphRenderedFacesTests,
  ...headroomProvisionPlatformTests,
  ...notionDoctorTests,
  ...renderPlanTests,
  ...toolDoctorChecksTests,
  ...workDelegationTests,
  ...agentModelSoloInertTests,
  ...headroomToggleCliTests,
  ...workInitTests,
  ...practiceRenderLaneTests,
];
