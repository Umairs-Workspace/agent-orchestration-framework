import { commandError } from "@aof/contracts/error";

// Core supplies configured services; constructing command definitions performs no I/O.
export function createMeshRekeyCommands({ previewRekey, applyRekey }) {
// `aof mesh rekey --from <duplicate> --to <canonical> [--apply]` (milestone 224 / story 03) — moves
// a duplicate workspace id onto the canonical one on THIS node: the projection store, the journal,
// the mesh-root files and the identity, in that order. It previews by default and writes nothing;
// `--apply` takes the launcher lock, so it refuses while the desktop app's daemons run (ADR-005).
// The verb runs on one node and sends nothing: the operator rekeys every worker, then the control.
//
// The recover-push shape: the run RETURNS coded outcomes, the `--json` face prints the outcome
// document as it is, and the human face turns ok:false into the coded refusal.

const LABEL = Object.freeze({ move: "move", collision: "collision", blocker: "BLOCKER", history: "history" });

function describe(entry) {
  const key = entry.key == null ? "" : ` ${entry.key}`;
  if (entry.kind === "collision") return `${entry.place}${key}: held under both ids, the ${entry.winner} record stays and the other is kept in the rekey record`;
  if (entry.kind === "blocker") return `${entry.place}${key}: ${entry.message}`;
  if (entry.kind === "move" && entry.detail?.follows) return `${entry.place}${key}: follows its assignment, nothing rewritten`;
  if (entry.kind === "history") return `${entry.place}${key}${entry.detail?.note ? `: ${entry.detail.note}` : ""}`;
  return `${entry.place}${key}`;
}

function historyOf(result) {
  return [...(result.stores ?? []).flatMap((section) => section.entries.filter((entry) => entry.kind === "history")), ...(result.history ?? [])];
}

function renderHistory(result) {
  const history = historyOf(result);
  return history.length === 0 ? [] : ["", `History left naming ${result.from} (ADR-007):`, ...history.map((entry) => `  ${describe(entry)}`)];
}

function renderStores(result) {
  const lines = [];
  for (const section of result.stores ?? []) {
    const deciding = section.entries.filter((entry) => entry.kind !== "history");
    lines.push("", `${section.store} — ${deciding.length === 0 ? "nothing to move" : `${deciding.length} entr${deciding.length === 1 ? "y" : "ies"}`}`);
    for (const entry of deciding) lines.push(`  ${LABEL[entry.kind].padEnd(9)} ${describe(entry)}`);
  }
  return [...lines, ...renderHistory(result)];
}

const ORDER = (from) => `Rekey every worker before the control node: a worker that still pins ${from} re-creates it on the control.`;

function render(result) {
  if (!result.ok) {
    throw commandError(result.error ?? `The rekey refused: ${result.code}.`, result.code);
  }
  if (result.nothing) {
    const keyed = historyOf(result).some((entry) => entry.key != null);
    return keyed
      ? [`Nothing names ${result.from} on this node outside the history the rekey leaves.`, ...renderHistory(result)].join("\n")
      : `Nothing names ${result.from} on this node.`;
  }
  const lines = [`Rekey ${result.from} → ${result.to} on this node — ${result.applied ? "applied" : "preview, nothing written"}.`];
  if (result.toKnownOnNode === false) lines.push(`${result.to} is new to this node: nothing here holds it yet. Check --to before applying.`);
  lines.push(...renderStores(result), "");
  if (result.applied) {
    lines.push(`Recorded the plan and every losing record in ${result.record}.`);
    lines.push("Restart this node: quit the desktop app, then run `aof mesh desktop run`.");
  } else {
    lines.push("Nothing was written. Quit the desktop app, then add --apply to move it, and restart this node with `aof mesh desktop run`.");
  }
  lines.push(ORDER(result.from));
  return lines.join("\n");
}

const meshRekeyCommand = {
  id: "mesh:rekey",
  input: {
    type: "object",
    properties: {
      from: { type: "string" },
      to: { type: "string" },
      apply: { type: "boolean" },
    },
    required: ["from", "to"],
    additionalProperties: false,
  },

  async run(input) {
    return input.apply ? await applyRekey({ from: input.from, to: input.to }) : await previewRekey({ from: input.from, to: input.to });
  },

  cli: {
    route: ["mesh", "rekey"],
    spec: {
      usage: "aof mesh rekey --from <duplicate> --to <canonical> [--apply] [--json]",
      workspace: false,
      flags: {
        from: { type: "string", description: "the duplicate workspace id to move away from" },
        to: { type: "string", description: "the canonical workspace id to move onto" },
        apply: { type: "boolean", description: "carry out the preview's plan (quit the desktop app first)" },
      },
    },

    argv: (positionals, options = {}) => {
      if (positionals.length > 0) {
        throw commandError(`"mesh rekey" takes no positional arguments (got "${positionals[0]}").`, "invalid-input", 400);
      }
      for (const name of ["from", "to"]) {
        if (typeof options[name] !== "string" || options[name].length === 0) {
          throw commandError(
            `\`aof mesh rekey\` needs --${name} <workspaceId>.\n\nUsage:\n  aof mesh rekey --from <duplicate> --to <canonical>           preview the move\n  aof mesh rekey --from <duplicate> --to <canonical> --apply   carry it out`,
            "invalid-input",
            400,
          );
        }
      }
      return { from: options.from, to: options.to, ...(options.apply ? { apply: true } : {}) };
    },

    render,

    json: (result) => result,
  },
};

return { meshRekeyCommand };
}
