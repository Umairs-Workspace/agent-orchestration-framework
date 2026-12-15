// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createRatchetCommand } from "@aof/work/commands/ratchet";
import { createContractSnapshot } from "@aof/work/contract-snapshot";
import { createTestRecord } from "@aof/work/testing/record";
import { runBounded } from "@aof/execution/bounded-process";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export function assembleCommandsRatchet({ commandsResolveServices }) {
  // Core composition for work-owned commands/ratchet.

  const { requireLocalCheckout } = commandsResolveServices;
  const { resolveItemExact } = commandsResolveServices;
  const execFileAsync = promisify(execFile);

  const { observeRatchet, ratchetCommand, resolveRatchetBase } = createRatchetCommand({ requireLocalCheckout, resolveItemExact, execFileAsync });

  // 228/ADR-001 — the contract snapshot rides the same git port, so the status verb reads and drops the
  // refs the run.started reactor writes through one recipe. Its tree is the one content key (FF-19004).
  const { treeKey, specContent } = createTestRecord({ runBounded });
  const contractSnapshot = createContractSnapshot({ execFileAsync, treeKey, env: process.env });

  return { observeRatchet, ratchetCommand, resolveRatchetBase, contractSnapshot, specContent };
}
