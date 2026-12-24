import { assembleClaudeTrust } from './bindings/claude-trust.mjs';
import { assembleWorkObserve } from './bindings/work/observe.mjs';
import { assembleTerminalProviders } from './bindings/terminal-providers.mjs';
import { assembleTerminalScreen } from './bindings/terminal/screen.mjs';
import { assembleTerminalSessionScreen } from './bindings/terminal/session-screen.mjs';
import { assembleAgentSessionDriver } from './bindings/agent-session-driver.mjs';
import { createRuntimeSession, createClaudeSessionAdapter } from '@aof/agent-gateway/runtime-session';
import { createCodexAppServerAdapter } from '@aof/agent-gateway/codex-app-server';
import { composePhaseBriefInput } from '@aof/work/phase-brief';
import { resolveExecution, validateExecutionEnvelope } from '@aof/execution/runtime-selection';
import { placeRuntimes } from './agent-gateway.mjs';

export function createSessionDriverServices({ degrade }) {

  const claudeTrust = assembleClaudeTrust({ degradeServices: degrade });
  const workObserve = assembleWorkObserve({ degradeServices: degrade });
  const terminalProviders = assembleTerminalProviders({ degradeServices: degrade });
  const terminalScreen = assembleTerminalScreen({ degradeServices: degrade });
  const terminalSessionScreen = assembleTerminalSessionScreen({ degradeServices: degrade, terminalScreenServices: terminalScreen });
  const agentSessionDriver = assembleAgentSessionDriver({ claudeTrustServices: claudeTrust, workObserveServices: workObserve, terminalProvidersServices: terminalProviders, degradeServices: degrade, terminalSessionScreenServices: terminalSessionScreen });
  const adapters = placeRuntimes({ composePrompt: composePhaseBriefInput, reportDegrade: degrade.reportDegrade, local: {
    codex: createCodexAppServerAdapter({ composePhaseBriefInput, resolveExecution, validateExecutionEnvelope }),
    claude: createClaudeSessionAdapter({
      driveInteractiveClaudeSession: agentSessionDriver.driveInteractiveClaudeSession,
      claudeProjectsDir: workObserve.claudeProjectsDir,
      readAskQuestion: workObserve.readAskQuestion,
      readPendingAsk: workObserve.readPendingAsk,
    }),
  } });
  const runtimeSession = createRuntimeSession({ adapters });
  return { claudeTrust, workObserve, terminalProviders, terminalScreen, terminalSessionScreen, agentSessionDriver, runtimeSession, cleanupThreads: adapters.codex.cleanupThreads };
}
