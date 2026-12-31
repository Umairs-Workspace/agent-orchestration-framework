// Work owns these operations; namespaces are shared with other packages through core's registry.
export const WORK_COMMAND_IDS = Object.freeze([
  "migrate:folder",
  "work:list",
  "work:build",
  "work:refine",
  "work:verify",
  "work:debt",
  "work:doc",
  "work:tasks",
  "work:validate",
  "work:next",
  "work:feedback",
  "work:doctor",
  "work:audit",
  "work:grade",
  "work:ratchet",
  "work:rescope",
  "work:counters",
  "test",
  "guardrail",
  "work:run-start",
  "work:run-complete",
  "work:run-status",
  "work:status",
  "work:regression-gate",
  "work:run-retry",
  "work:answer",
  "work:approve",
  "work:benchmark",
  "work:questions",
  "work:assess",
  "work:find",
  "work:observe",
  "work:insert-milestone",
  "work:insert-uat",
  "work:insert-story",
  "work:insert-chore",
  "work:prototype",
  "work:promote",
  "work:archive",
  "work:auto-approve",
  "work:publish-board",
  "work:board-publish-stream",
  "work:board-init",
  "work:resync-board",
  "work:resync-board-alias",
  "work:board-access",
  "work:board-access-alias",
  "work:board-pull",
  "work:board-push",
  "work:renumber",
  "work:promote-gap",
  "work:promote-finding",
  "work:upgrade"
]);
const owned = new Set(WORK_COMMAND_IDS);

// Ordered groups let core preserve the existing command/help order during migration.
// The shared registry checks duplicate IDs and routes across all contributions.
export function createWorkContribution(commands) {
  if (!Array.isArray(commands) || commands.length === 0) {
    throw new TypeError("Work contribution requires a non-empty command array.");
  }
  for (const command of commands) {
    if (!owned.has(command?.id) || typeof command.run !== "function") {
      throw new TypeError("Command is not owned by work: " + String(command?.id));
    }
  }
  return Object.freeze({ name: "@aof/work", commands: Object.freeze([...commands]) });
}

export const boardPublishCommand = {
  id: "work:publish-board",
  input: {
    type: "object",
    properties: {
      ref: { type: "string", minLength: 1 },
      refinementComplete: { type: "boolean" },
      descendants: { type: "boolean" },
    },
    required: ["ref"],
    additionalProperties: false,
  },
  async run(input, ctx) {
    const { publishAtRefinementClose } = await import("./commands/board-publish.mjs");
    return publishAtRefinementClose(input, ctx);
  },
  cli: {
    route: ["work", "publish-board"],
    spec: {
      usage: "aof work publish-board <ref> --refinement-complete [--descendants] [--json]",
      flags: {
        refinementComplete: { type: "boolean", description: "publish after successful refinement, or retry that publication" },
        descendants: { type: "boolean", description: "include children whose refinement completed in the same cascade" },
      },
    },
    argv: (positionals, options) => ({
      ref: positionals[0] ?? "",
      refinementComplete: options.refinementComplete === true,
      descendants: options.descendants === true,
    }),
    json: result => result,
    render(result) {
      if (result.skipped) return "Publication skipped in local file mode.";
      return result.results.map(row => [
        row.ref, row.outcome, row.id == null ? null : "board ID " + row.id, row.code,
      ].filter(Boolean).join(" ")).join("\n");
    },
    exit: result => result.published || result.skipped ? 0 : 1,
  },
};

function renderStreamRow(row) {
  const relations = [row.parent && `parent ${row.parent}`, row.depends.length && `depends on ${row.depends.join(", ")}`].filter(Boolean);
  const head = [
    "  " + row.ref, row.action, row.id == null ? null : `board ID ${row.id}`,
    row.outcome && row.outcome !== "verified" ? `${row.outcome} (${row.code})` : row.outcome,
    relations.length ? `[${relations.join("; ")}]` : null,
  ].filter(Boolean).join(" ");
  return [head, ...row.leftOff.map(off => `      dependency on ${off.ref} left off: ${off.reason}`)].join("\n");
}

function renderStream(result) {
  if (result.skipped) return "Stream publication skipped in local file mode.";
  const lines = [result.dryRun ? "Dry run: publication would do this, in this order." : "Publication, in this order:"];
  lines.push(...result.rows.map(renderStreamRow));
  if (result.unrepresentable.length) {
    lines.push("The board cannot represent these, so the real run is refused before any write:");
    lines.push(...result.unrepresentable.map(gap => `  ${gap.message}`));
  }
  if (result.dryRun) {
    lines.push(result.unrepresentable.length
      ? "Nothing was written. Map them in the board definition, or change the items, then preview again."
      : 'Nothing was written. Run "aof work board publish" to publish.');
    return lines.join("\n");
  }
  const stop = result.rows.find(row => row.outcome !== "verified");
  if (stop) {
    lines.push(stop.message ?? `Stopped at ${stop.ref}; nothing after it was published. Rerun "aof work board publish" once the board answers.`);
  } else {
    lines.push(`Published ${result.newlyPublished.length} item(s) anew; every item is verified on the board.`);
  }
  return lines.join("\n");
}

// 219/ADR-006 — the board verbs are one group, `aof work board …`. Two shipped names stay as
// aliases: they run the same command and name its replacement on stderr.
function aliasOf(command, id, route, replacement) {
  const { cli } = command;
  return {
    ...command,
    id,
    cli: {
      ...cli,
      route,
      spec: { ...cli.spec, usage: `${cli.spec.usage.replace(cli.route.join(" "), route.join(" "))} (renamed: ${replacement})` },
      argv(positionals, options) {
        process.stderr.write(`renamed: ${replacement}\n`);
        return cli.argv(positionals, options);
      },
    },
  };
}

export const boardPublishStreamCommand = {
  id: "work:board-publish-stream",
  input: {
    type: "object",
    properties: { dryRun: { type: "boolean" } },
    additionalProperties: false,
  },
  async run(input, ctx) {
    const { publishStreamOnRequest } = await import("./commands/board-publish-stream.mjs");
    return publishStreamOnRequest(input, ctx);
  },
  cli: {
    route: ["work", "board", "publish"],
    spec: {
      usage: "aof work board publish [--dry-run] [--json]",
      flags: {
        dryRun: { type: "boolean", description: "list what publication would create, link or verify, and what the board cannot represent; write nothing" },
      },
    },
    argv: (positionals, options) => ({ dryRun: options.dryRun === true }),
    json: result => result,
    render: renderStream,
    exit: result => result.skipped || (result.dryRun ? result.unrepresentable.length === 0 : result.published) ? 0 : 1,
  },
};

export const boardResyncCommand = {
  id: "work:resync-board",
  input: {
    type: "object",
    properties: { ref: { type: "string", minLength: 1 } },
    required: ["ref"],
    additionalProperties: false,
  },
  async run(input, ctx) {
    const { resyncBoardOnRequest } = await import("./commands/board-resync.mjs");
    return resyncBoardOnRequest(input, ctx);
  },
  cli: {
    route: ["work", "board", "resync"],
    spec: {
      usage: "aof work board resync <ref> [--json]",
      flags: {},
    },
    argv: positionals => ({ ref: positionals[0] ?? "" }),
    json: result => result,
    render(result) {
      if (result.skipped) return "Resync skipped in local file mode.";
      if (result.reason === "no-conflict") return `${result.ref} has no recorded board conflict; nothing was written.`;
      if (result.reason === "not-linked") return `${result.ref} is not linked to a board item; nothing was written.`;
      const documents = result.documents?.length ? ` ${result.documents.join(", ")} pushed from wiki/work, and the document conflict cleared.` : "";
      if (result.revision === undefined) return `${result.ref} resynced:${documents}`;
      return `${result.ref} resynced: board ID ${result.id} verified at revision ${result.revision}.${documents}`;
    },
    exit: () => 0,
  },
};

export const boardAccessCommand = {
  id: "work:board-access",
  input: { type: "object", properties: {}, additionalProperties: false },
  async run(input, ctx) {
    const { probeBoardAccess } = await import("./commands/board-access.mjs");
    return probeBoardAccess(input, ctx);
  },
  cli: {
    route: ["work", "board", "access"],
    spec: {
      usage: "aof work board access [--json]",
      flags: {},
    },
    argv: () => ({}),
    json: result => result,
    render(result) {
      if (result.skipped === "local-file-mode") return "Board access not checked: this workspace keeps its tracking in files.";
      if (result.skipped === "no-access-probe") return `Board access not checked: ${result.manifest} declares no access probe.`;
      if (result.ok) return `Board access verified for ${result.manifest}.`;
      return `Board access failed at ${result.stage} for ${result.manifest ?? "the selected board"}${result.code ? ` (${result.code})` : ""}: ${result.message}`;
    },
    exit: result => result.ok ? 0 : 1,
  },
};

// 219/ADR-007 — the documents of a board that holds them: pulled into wiki/work, or pushed from it.
function renderDocuments(result) {
  if (result.skipped === "local-file-mode") return "Nothing to move: this workspace keeps its tracking in files.";
  if (result.skipped === "repository-documents") return "Nothing to move: the selected board keeps the documents in the repository.";
  const scope = result.ref ?? "every linked item";
  if (result.linked === false) return `${scope} is not linked to a board item; nothing was moved.`;
  if (result.check) {
    if (!result.differences.length) return `The board and wiki/work hold the same documents for ${scope}.`;
    return [`These documents differ between the board and wiki/work (nothing was written):`, ...result.differences.map(row => `  ${row.ref} ${row.document}`)].join("\n");
  }
  const lines = result.written.length
    ? result.written.map(row => `  ${row.ref} ${row.document} → ${row.to}`)
    : [`  Nothing to ${result.direction}: ${scope} is in step with the board.`];
  for (const row of result.conflicts) lines.push(`  ${row.ref} ${row.document} conflicts: both sides changed the same lines. The board's text is in ${row.board}; settle the file, then run "aof work board resync ${row.item}".`);
  for (const row of result.stopped ?? []) lines.push(`  ${row.ref} stays stopped on a document conflict in ${row.documents.join(", ")}; those documents were left alone. Settle them, then run "${row.resync}".`);
  for (const row of result.pending) lines.push(`  ${row.ref} ${row.documents?.join(", ") ?? ""} not written (${row.code}). Run "aof work board ${result.direction}${result.ref ? ` ${result.ref}` : ""}" again.`);
  return [`Board documents ${result.direction === "pull" ? "pulled" : "pushed"} for ${scope}:`, ...lines].join("\n");
}

const documentsExit = result => result.skipped || result.linked === false ? 0
  : result.check ? (result.differences.length ? 1 : 0)
    : result.conflicts.length || result.pending.length || result.stopped?.length ? 1 : 0;

export const boardPullCommand = {
  id: "work:board-pull",
  input: {
    type: "object",
    properties: { ref: { type: "string", minLength: 1 }, check: { type: "boolean" } },
    additionalProperties: false,
  },
  async run(input, ctx) {
    const { syncBoardDocumentsOnRequest } = await import("./commands/board-documents.mjs");
    return syncBoardDocumentsOnRequest(input, ctx, "pull");
  },
  cli: {
    route: ["work", "board", "pull"],
    spec: {
      usage: "aof work board pull [<ref>] [--check] [--json]",
      flags: {
        check: { type: "boolean", description: "name each board-held document whose board text differs from wiki/work; write nothing" },
      },
    },
    argv: (positionals, options) => ({ ...(positionals[0] && { ref: positionals[0] }), ...(options.check === true && { check: true }) }),
    json: result => result,
    render: renderDocuments,
    exit: documentsExit,
  },
};

export const boardPushCommand = {
  id: "work:board-push",
  input: {
    type: "object",
    properties: { ref: { type: "string", minLength: 1 } },
    additionalProperties: false,
  },
  async run(input, ctx) {
    const { syncBoardDocumentsOnRequest } = await import("./commands/board-documents.mjs");
    return syncBoardDocumentsOnRequest(input, ctx, "push");
  },
  cli: {
    route: ["work", "board", "push"],
    spec: {
      usage: "aof work board push [<ref>] [--json]",
      flags: {},
    },
    argv: positionals => (positionals[0] ? { ref: positionals[0] } : {}),
    json: result => result,
    render: renderDocuments,
    exit: documentsExit,
  },
};

export const boardResyncAliasCommand = aliasOf(boardResyncCommand, "work:resync-board-alias", ["work", "resync-board"], "aof work board resync");
export const boardAccessAliasCommand = aliasOf(boardAccessCommand, "work:board-access-alias", ["work", "board-access"], "aof work board access");

function renderBoardInit(result) {
  if (result.listed) {
    if (!result.listed.length) return "No board templates are installed.";
    return ["Board templates (aof work board init <template>):", ...result.listed.map(entry => `  ${entry.name.padEnd(14)} ${entry.description}`)].join("\n");
  }
  const lines = [result.dryRun ? `Dry run: board init ${result.template} would do this, and wrote nothing.` : `Board ${result.template}:`];
  const copy = result.install.copied.length ? `${result.dryRun ? "copy" : "copied"} ${result.install.copied.join(", ")} into .aof/boards/${result.template}/` : `.aof/boards/${result.template}/ is installed; its files were kept`;
  lines.push(`  ${copy}`);
  if (result.selected) lines.push(`  ${result.dryRun ? "select" : "selected"} it: work.store.manifest = ${result.manifest}`);
  if (result.signIn === "signed-in") lines.push("  signed this node in");
  for (const [key, value] of Object.entries(result.values)) lines.push(`  ${result.dryRun ? "set" : "set"} ${key} = ${value}`);
  if (result.adopted.length) lines.push(`  kept ${result.adopted.length} existing status(es) and label(s)`);
  for (const name of result.created) lines.push(`  created ${name}`);
  for (const name of result.described) lines.push(`  described ${name}`);
  for (const step of result.planned) lines.push(`  would ${step}`);
  if (result.note) lines.push(`  note: ${result.note}`);
  if (result.missing.length) {
    lines.push(result.permission ?? "These are still missing:");
    lines.push(...result.missing.map(step => `  - ${step}`));
    lines.push(`Then run "aof work board init ${result.template}" again.`);
    return lines.join("\n");
  }
  if (result.access && !result.access.ok) {
    lines.push(`Board access failed${result.access.code ? ` (${result.access.code})` : ""}: ${result.access.message}`);
    return lines.join("\n");
  }
  if (!result.dryRun) lines.push(result.created.length || result.described.length || result.install.copied.length ? "Board ready." : "Board ready; nothing needed changing.");
  lines.push(`Next: ${result.dryRun ? `aof work board init ${result.template}` : result.next}`);
  return lines.join("\n");
}

// Built by core with a resolver for the folder its templates ship in (@aof/work's assets/boards,
// 219/ADR-006), asked only when the verb runs.
export function createBoardInitCommand({ templatesDir }) {
  return {
    id: "work:board-init",
    input: {
      type: "object",
      properties: {
        template: { type: "string", minLength: 1 },
        dryRun: { type: "boolean" },
        set: { type: "object", additionalProperties: { type: "string" } },
      },
      additionalProperties: false,
    },
    async run(input, ctx) {
      const { createTerminalIo, initBoard } = await import("./commands/board-init.mjs");
      return initBoard(input, { workspace: ctx.workspace, templatesDir: await templatesDir(), io: ctx.io ?? createTerminalIo({ template: input.template }) });
    },
    cli: {
      route: ["work", "board", "init"],
      spec: {
        usage: "aof work board init [<template>] [--dry-run] [--set <key>=<value>]... [--json]",
        flags: {
          dryRun: { type: "boolean", description: "list what init would install, select, sign in to and create; write nothing anywhere" },
          set: { type: "string", repeatable: true, description: "answer a board value without a prompt, such as board.team=VOI" },
        },
      },
      argv(positionals, options) {
        const set = {};
        for (const pair of [options.set ?? []].flat()) {
          const at = String(pair).indexOf("=");
          if (at < 1) throw Object.assign(new Error(`--set takes <key>=<value>, got ${JSON.stringify(pair)}.`), { code: "board-init-value" });
          set[pair.slice(0, at)] = pair.slice(at + 1);
        }
        return { ...(positionals[0] && { template: positionals[0] }), ...(options.dryRun === true && { dryRun: true }), ...(Object.keys(set).length && { set }) };
      },
      json: result => result,
      render: renderBoardInit,
      exit: result => result.listed || (!result.missing?.length && result.access?.ok !== false) ? 0 : 1,
    },
  };
}
