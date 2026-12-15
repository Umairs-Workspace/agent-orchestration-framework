import path from "node:path";
import { commandError } from "@aof/contracts/error";

// Core supplies cache, execution and mesh collaborators explicitly.
export function createFindCommand({ findWorkCacheFirst }) {
// work:find — resolve a milestone (04), story (04/02), or slug (auth) to its
// work-stream rows (m42 wave (d) leg d1, wave-3 tail; formerly cli.mjs's
// CLI-only workFindCommand). A READ over the ONE resolver (work.mjs findWork),
// routed through the registry-derived route table + the generic face.
//
// Carried contracts (the retired face's bytes): the --json document is the BARE
// ARRAY of rows with cwd-relativised dirs (not an object envelope — pinned
// consumer shape); a no-match run prints `No work item matches "<q>".` on
// STDOUT and exits 1 (a read-miss, not an error) — but --json stays exit 0 with
// `[]` (the machine face reports the empty set, the caller branches).
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   m42 wave (d) leg d1 (wave-3 tail, the CLI-only batch) — the low-priority
//   CLI-only work verbs join the registry as routed Commands: work:find (the
//   resolver read), work:observe (the transcript miner), the headroom toggle
//   pair. Their cli.mjs faces are deleted; project:provision (below, m12) gained
//   its route in the same change (class B — its face copy is deleted too).
// m43 / story 06 (ADR-005) — a STAGE-2 LEAF, migrated onto the cache-first seam. `find` is
// one of the three surfaces the milestone's headline names: an item a worker authored and
// whose worktree is gone used to be invisible here, because this node's disk had never held
// it. Every returned row now says which side answered it.

const findCommand = {
  id: "work:find",
  input: {
    type: "object",
    properties: {
      query: { type: "string" },
    },
    required: ["query"],
    additionalProperties: false,
  },

  async run(input, ctx) {
    const rows = await findWorkCacheFirst(ctx.workspace, input.query, {
      globalWorkStoreOptions: ctx.globalWorkStoreOptions ?? {},
      includeDelivery: true,
    });
    return { query: input.query, rows };
  },

  cli: {
    route: ["work", "find"],
    spec: {
      usage: "aof work find <ref | path | query> [--json]",
      flags: {},
    },

    argv: (positionals) => {
      if (!positionals[0]) {
        throw commandError(
          "Usage: aof work find <ref | path | query>   (e.g. aof work find 04, aof work find 04/02, aof work find wiki/work/backlog/story_auth, aof work find auth)",
          "invalid-input",
          400,
        );
      }
      return { query: positionals[0] };
    },

    render(result) {
      if (result.rows.length === 0) return `No work item matches "${result.query}".`;
      const lines = [];
      for (const row of result.rows) {
        const title = row.title ? `  — ${row.title}` : "";
        lines.push(`${row.ref.padEnd(7)} ${row.type.padEnd(9)} ${(row.status ?? "-").padEnd(12)} ${row.slug}${title}`);
        if (Object.hasOwn(row, "delivery")) {
          const summary = row.decisionSummary;
          const ids = summary?.assumptionIds;
          const decisions = summary == null ? "decisions unavailable"
            : `${summary.count} decision${summary.count === 1 ? "" : "s"} · ${ids.length} outstanding assumption${ids.length === 1 ? "" : "s"}`
              + (ids.length ? ` (${ids.join(", ")})` : "");
          lines.push(`        delivery: ${row.delivery ?? "unavailable"} · ${decisions}`);
        }
        // A cache-answered row for a ref this node does not hold has NO folder here
        // (ADR-010/R6.4). The human line says where the answer came from instead of printing
        // a relative path to nothing — `path.relative(cwd, null)` would throw, and a plausible
        // path would be worse than a throw.
        lines.push(`        ${displayDir(row)}`);
      }
      return lines.join("\n");
    },

    json: (result) => result.rows.map((row) => ({ ...row, dir: row.dir == null ? null : path.relative(process.cwd(), row.dir) })),

    // A no-match READ exits 1 on the human face only (--json reports [] at 0).
    exit: (result, faceCtx) => (faceCtx.options.json !== true && result.rows.length === 0 ? 1 : 0),
  },
};

// The human render's second line: this node's own path where there is one, else an honest
// statement of whose copy answered. Never a fabricated path (m43 / ADR-010/R6.4).
function displayDir(row) {
  if (typeof row.dir === "string" && row.dir.length > 0) return path.relative(process.cwd(), row.dir);
  return `(no local checkout — answered from the cache${row.reportedBy ? `, reported by ${row.reportedBy}` : ""})`;
}

return { findCommand };
}
