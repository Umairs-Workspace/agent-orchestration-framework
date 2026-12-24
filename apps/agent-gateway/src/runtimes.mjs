import { createClaudeTranscripts } from "@aof/agent-gateway/claude-transcripts";
import { createClaudeTrust } from "@aof/agent-gateway/claude-trust";
import { createCodexAppServerAdapter } from "@aof/agent-gateway/codex-app-server";
import { createTerminalProviders } from "@aof/agent-gateway/providers";
import { createNodePtyLoader } from "@aof/agent-gateway/pty";
import { createClaudeSessionAdapter } from "@aof/agent-gateway/runtime-session";
import { createSessionDriver } from "@aof/agent-gateway/session-driver";
import { createScreenModel } from "@aof/agent-gateway/terminal/screen";
import { createSessionScreens } from "@aof/agent-gateway/terminal/session-screen";
import { buildOtelResourceAttributes, OTEL_RESOURCE_ATTRIBUTES_ENV_KEY, OTEL_TELEMETRY_ENV_KEY } from "@aof/execution/otel-attribution";
import { resolveExecution, validateExecutionEnvelope } from "@aof/execution/runtime-selection";

// The runtimes one session uses, composed per session so its diagnostics reach its own caller.
// Composition does no I/O. The service receives finished prompts; a program that loads this module
// in-process passes its own `composePrompt(command, context)`.
const finishedPrompt = (command) => command ?? "";

export function createSessionRuntimes({ reportDegrade, composePrompt = finishedPrompt }) {
  const transcripts = createClaudeTranscripts({ reportDegrade });
  const { claudeProjectsDir, readLastAssistantTurn, readPendingAsk, readAskQuestion, NEEDS_INPUT_SENTINEL, HUMAN_INPUT_TOOL_NAMES } = transcripts;
  const { resolveProvider } = createTerminalProviders({ reportDegrade });
  const { ensureWorktreeTrusted } = createClaudeTrust({ reportDegrade });
  const { createScreen } = createScreenModel({ reportDegrade });
  const { openSessionScreen } = createSessionScreens({ createScreen, reportDegrade });
  const driver = createSessionDriver({
    transcripts: { claudeProjectsDir, readLastAssistantTurn, readPendingAsk, NEEDS_INPUT_SENTINEL, HUMAN_INPUT_TOOL_NAMES },
    launch: { resolveProvider, loadNodePty: createNodePtyLoader({ isPackaged: () => false, reportDegrade }), openSessionScreen, ensureWorktreeTrusted,
      buildOtelResourceAttributes, OTEL_RESOURCE_ATTRIBUTES_ENV_KEY, OTEL_TELEMETRY_ENV_KEY, composePhaseBriefInput: composePrompt, resolveExecution, validateExecutionEnvelope },
    reportDegrade,
  });
  return {
    claude: createClaudeSessionAdapter({ driveInteractiveClaudeSession: driver.driveInteractiveClaudeSession, claudeProjectsDir, readAskQuestion, readPendingAsk }),
    codex: createCodexAppServerAdapter({ composePhaseBriefInput: composePrompt, resolveExecution, validateExecutionEnvelope }),
  };
}
