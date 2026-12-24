import { runtimeSessionTests } from "./runtime-session.suite.mjs";
import { codexAppServerTests } from "./codex-app-server.suite.mjs";
import { codexDiscoveryTests } from "./codex-discovery.suite.mjs";
import { conversationSessionTests } from "./conversation-session.suite.mjs";
// milestone 201 / story 01 — the one-shot model ask (ADR-004): its launch, its outcomes and its time limit.
import { modelAskTests } from "./model-ask.suite.mjs";

export const tests = [
  ...runtimeSessionTests,
  ...codexAppServerTests,
  ...codexDiscoveryTests,
  ...conversationSessionTests,
  ...modelAskTests,
];
