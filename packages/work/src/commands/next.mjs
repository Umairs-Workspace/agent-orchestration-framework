import path from "node:path";
import { parseStorySpan } from "../identity.mjs";

// Core supplies cache, execution and mesh collaborators explicitly.
export function createNextCommand({ nextWorkCacheFirst, listItemsCacheFirst, readHeldScopes, executionScopeRef, partitionReadySetByDeclaredFiles }) {
// work:next — the next actionable item, respecting `depends` (ADR-002).
//
// `run` returns the core `nextWork` result with its `path` left a RAW ABSOLUTE in
// its on-disk OS form. Mesh git-bus lease/issuance overlays are retired; global
// visibility is handled by the mesh projection/WebSocket path, not by filtering
// next-work candidacy from repo-local mesh files.
//
// m43 / ADR-003 — THE SKIP-AND-REPORT HALF OF THE ITEM LOCK. `next` consults the SAME
// predicate the mint door does and renders it the other way round: it returns the next
// UNHELD item and REPORTS the ones it stepped over, each naming its holder. The two
// failure modes the criterion names are both closed here — silently omitting a held
// item (the item becomes invisible, and an operator cannot tell "nothing left" from
// "everything is being worked"), and handing one out to be refused a step later (a bad
// seam). One rule, two renderings.
// m43 / story 06 (ADR-005) — a STAGE-2 LEAF, and the one whose migration changes a DECISION
// rather than a display. SPEC names `next` as pure disk; on a mesh that means a driver a
// worker finished still reads `not-started` here, so its dependants stay `blocked` and the
// operator is told to wait on work that is done. Both reads move: the candidacy walk and
// the item enumeration the held-scope view is built from.
// The lock's read side. The command never decides the scope lock itself and never
// queries `global_assignments` — it asks the predicate (acd-item-lock-single-door).
// The scope rule from its OWN home, the pure leaf — never through
// board-mesh-execution.mjs's compatibility re-export, which exists for that face's
// three pre-existing consumers and would drag a FACE plus its six dependencies into a
// command that otherwise imports only work.mjs (m43/ADR-003's layering).
// The span's own predicate, from the module that owns it (story 86). A span always names
// exactly ONE driver and it is already parsed — sharing the parser is what keeps this face's
// notion of a story-grained scope the same as the walk's, rather than a fifth vocabulary.
// `parseStorySpan` is not one of the four DISK READER symbols
// `acd-cache-read-surface-boundary` keeps off the control side, so the edge is admitted.

// `lanes` (248) partitions only what the loop's lanes can build, and names the rest in `primary`: a
// story, chore or spike with no milestone above it builds in the main checkout. The ready set is whole
// either way. Built work awaiting its verify satisfies no `depends:` yet, and only the main checkout can
// verify it: so where the lanes are blocked and a standalone item waits, or is what is waited on,
// `primary` names what the walk to `done` still offers.
const STANDALONE_TYPES = new Set(["story", "chore", "spike"]);
const isStandalone = (member) => STANDALONE_TYPES.has(member.type) && !member.ref.includes("/");

async function withReadyWave(result, workspace, { lanes = false } = {}) {
  const readySet = Array.isArray(result.readySet) ? result.readySet : [];
  const forLanes = lanes ? readySet.filter((member) => !isStandalone(member)) : readySet;
  const { wave, heldSet } = await partitionReadySetByDeclaredFiles(forLanes, {
    projectRoot: workspace.projectRoot,
  });
  // Dispatch needs identities, not a second copy of the checkout location. Keeping path
  // solely on readySet also preserves the board's frozen path-projection seam.
  const withoutPath = (member) => {
    if (member == null || typeof member !== "object") return member;
    const { path: _path, ...projected } = member;
    return projected;
  };
  return {
    ...result, readySet, wave: wave.map(withoutPath), heldSet: heldSet.map(withoutPath),
    ...(lanes ? { primary: readySet.filter(isStandalone).map((member) => member.ref) } : {}),
  };
}

async function walk(input, ctx) {
  const scope = scopeOf(input);
  const ws = ctx.workspace;
  const lanes = input.lanes === true;

  // Every execution scope an active assignment holds in THIS workspace. Empty for a
  // workspace mesh was never configured for — in which case everything below is a
  // no-op and the envelope is byte-identical to the pre-lock one, plus an empty
  // `skipped`.
  const seamOptions = { globalWorkStoreOptions: ctx.globalWorkStoreOptions ?? {} };
  const held = await readHeldScopes(ws, seamOptions);
  const items = held.size === 0 ? [] : await listItemsCacheFirst(ws, seamOptions);

  // The candidacy view is the EXISTING injected seam (m26/ADR-005, m27/ADR-004) —
  // "being worked, just not here" is precisely what a held scope means, so the walk
  // needs no new concept and `work.mjs` gains nothing. A ref whose execution scope is
  // held is passed over exactly as not-actionable, and a milestone whose every
  // remaining story is passed over is not offered for acceptance either.
  const candidacyView = new Map();
  for (const item of items) {
    const holder = held.get(executionScopeRef(item.ref));
    if (holder) candidacyView.set(item.ref, { state: "leased-live", holder: holder.holderNode });
  }

  // The raw nextWork result — its `path` (when present) is the OS-native
  // absolute item directory; the command does not relativise or slash it.
  const result = await nextWorkCacheFirst(ws, scope, {
    ...seamOptions,
    ...(candidacyView.size > 0 ? { candidacyView } : {}),
    ...(input.throughReview ? { throughReview: true } : {}),
  });
  // m65 / story 01 — the set is normalised onto EVERY state this face emits, so
  // `blocked`/`held`/`done` all say "nothing to act on" with an empty array rather than
  // an absent key. The core leaves `done` bare (m27's candidacy contract deep-equals it);
  // the face is where the shape is made uniform for a caller reading JSON.
  const readySet = Array.isArray(result.readySet) ? result.readySet : [];
  const skipped = mergeSkipped(skippedEntries(items, held, scope), result.skipped, held);
  if (skipped.length === 0) return await withReadyWave({ ...result, readySet, skipped }, ws, { lanes });

  // THE SEAM PROPERTY: whatever next hands out, the mint door accepts. The
  // milestone-ACCEPT fallthrough inside `nextWork` is deliberately candidacy-blind
  // (a genuinely-done milestone is not a claimable work ref), so a held milestone
  // whose stories are all done could still arrive here — it is reported as held
  // rather than offered, because offering it would hand out an item `run-start`
  // would refuse a step later.
  if (result.state === "ready" && held.has(executionScopeRef(result.ref))) {
    return await withReadyWave({ state: "held", readySet: [], skipped }, ws, { lanes });
  }
  // "everything actionable is held elsewhere" is NOT "done" (ADR-010/R1.5) —
  // reporting done over work someone else is doing is the invisible-item failure
  // with a friendly face. `blocked` stands: a held item and a blocked item are
  // different answers.
  if (result.state === "done") return await withReadyWave({ state: "held", readySet: [], skipped }, ws, { lanes });
  return await withReadyWave({ ...result, readySet, skipped }, ws, { lanes });
}

const nextCommand = {
  id: "work:next",
  input: {
    type: "object",
    // `now` remains accepted as a white-box no-op for older callers.
    properties: {
      scope: { type: "string" },
      now: { type: "string" },
      throughReview: { type: "boolean" },
      lanes: { type: "boolean" },
    },
    additionalProperties: false,
  },

  async run(input, ctx) {
    const answer = await walk(input, ctx);
    if (input.lanes !== true || answer.state !== "blocked") return answer;
    const { readySet } = await walk({ scope: input.scope }, ctx);
    return isStandalone(answer) || readySet.some(isStandalone)
      ? { ...answer, primary: readySet.map((member) => member.ref) }
      : answer;
  },
  cli: {
    // m42 wave (d) leg d1 (wave 2) — routed through the registry-derived table +
    // the ONE generic face; the cli.mjs face copy is deleted.
    route: ["work", "next"],
    spec: {
      usage: "aof work next [range] [--through-review] [--json]",
      flags: {
        throughReview: { type: "boolean", description: "treat in-review stories as complete for a build-to-review walk" },
      },
    },

    // `aof work next [scope]` — an optional positional maps onto the input.
    argv: (positionals, options = {}) => ({
      ...(positionals[0] ? { scope: positionals[0] } : {}),
      ...(options.throughReview ? { throughReview: true } : {}),
    }),

    // Reproduces today's `aof work next` human render byte-for-byte: a scope-aware
    // done line, the blocked line naming the unmet drivers, or the
    // ready item's two-line `ref … / cwd-relative path` form.
    render(result, faceCtx = {}) {
      const scope = faceCtx.positionals?.[0];
      if (result.state === "held") {
        // Deliberately NOT the done line: "everything is being worked" and
        // "everything is done" are different facts and an operator acts on them
        // differently. Each holder is named, because the next move is to ask them.
        const holders = result.skipped
          .map((entry) => `  ${entry.ref.padEnd(7)} held by ${entry.holderNode ?? "another node"} (${entry.state ?? "active"}, assignment ${entry.assignmentId ?? "?"})`)
          .join("\n");
        return `Nothing free${scope ? ` in ${scope}` : ""} — everything actionable is being worked elsewhere:\n${holders}`;
      }
      const skippedNote = Array.isArray(result.skipped) && result.skipped.length > 0
        ? `\n        (skipped ${result.skipped.map((entry) => `${entry.ref} — held by ${entry.holderNode ?? "another node"}`).join("; ")})`
        : "";
      if (result.state === "done") {
        return `Nothing actionable${scope ? ` in ${scope}` : ""} — everything is done.`;
      }
      if (result.state === "blocked") {
        // m65/00 — the same line, told honestly for the grain that is waiting. A driver
        // waits on milestones; a story waits on SIBLINGS, and calling those "milestone(s)"
        // would misname the thing the operator has to go and finish. The driver wording is
        // byte-unchanged (a driver's depends behaviour is untouched by that task).
        const kind = result.type === "story" ? "sibling(s)" : "milestone(s)";
        return `Blocked: ${result.ref} (${result.slug}) waits on ${kind} ${result.waitingOn.join(", ")} — not done.${skippedNote}`;
      }
      const head = `${result.ref.padEnd(7)} ${result.type.padEnd(9)} ${(result.status ?? "-").padEnd(12)} ${result.slug}`;
      // m43 / ADR-010/R6.4 — an item offered from the cache alone has no folder on this
      // node, so the second line says so rather than printing a path that resolves nowhere.
      const where = typeof result.path === "string"
        ? path.relative(process.cwd(), result.path)
        : `(no local checkout — answered from the cache${result.reportedBy ? `, reported by ${result.reportedBy}` : ""})`;
      // m65 / story 01 — the operator's question is still answered FIRST, in the same
      // two-line ready form; the rest of the ready set is reported BENEATH it, never in
      // place of it. Silent when the set holds only the head (the overwhelmingly common
      // single-lane case), so an ordinary `aof work next` reads exactly as it did.
      const alsoReady = Array.isArray(result.readySet) ? result.readySet.slice(1) : [];
      const alsoNote = alsoReady.length === 0
        ? ""
        : `\n        also ready (${alsoReady.length}): ${alsoReady.map((member) => member.ref).join(", ")}`;
      return `${head}\n        ${where}${skippedNote}${alsoNote}`;
    },

    // `aof work next --json` relativises `path` to cwd (cli.mjs:611), passing the
    // rest of the result through; a path-less (done/held, or cache-only) result passes
    // through whole. m65 / story 01 — the SAME projection is applied per ready-set member:
    // one rule, applied to every row it can apply to, so a dispatcher reading the set gets
    // paths in the same basis as the head rather than a mix of two.
    json: (result) => {
      const projected = typeof result.path === "string"
        ? { ...result, path: path.relative(process.cwd(), result.path) }
        : { ...result };
      const projectMembers = (members) => members.map((member) =>
        typeof member?.path === "string" ? { ...member, path: path.relative(process.cwd(), member.path) } : member);
      if (Array.isArray(result.readySet)) projected.readySet = projectMembers(result.readySet);
      if (Array.isArray(result.wave)) projected.wave = projectMembers(result.wave);
      if (Array.isArray(result.heldSet)) projected.heldSet = projectMembers(result.heldSet);
      return projected;
    },
  },
};

// mergeSkipped(heldEntries, walkEntries, held) — ONE `skipped` list from the TWO readers
// that produce one (m65 / story 01).
//
// The command knows WHICH EXECUTION SCOPES ARE HELD and can name each holder's node,
// assignment and state; the walk knows WHICH MEMBERS IT STEPPED OVER and why. They overlap
// exactly where a candidacy entry came from a held scope — which, in production, is every
// candidacy entry, because `candidacyView` above is built from `held` and nothing else. So
// a walk entry whose execution scope is already held is DROPPED in favour of the command's
// richer five-key entry, and the merged list is byte-identical to the pre-m65 one for every
// held-scope case (test/work/item-lock-next-skips-held.test.mjs deep-equals it). A walk entry
// that is NOT covered by a held scope — an injected routing verdict, a peer lease from some
// future producer — is APPENDED, because silently omitting a stepped-over item is the
// invisible-item failure this whole report exists to prevent.
//
// EXPORTED so the merge is testable on its own. `candidacyView` is built here from `held`
// alone, so a walk entry that is NOT held-covered cannot be produced through this command
// in production at all — which makes the rule "append it rather than drop it" exactly the
// kind of claim that is either proven directly or not proven.
function mergeSkipped(heldEntries, walkEntries, held) {
  if (!Array.isArray(walkEntries) || walkEntries.length === 0) return heldEntries;
  const seen = new Set(heldEntries.map((entry) => entry.ref));
  const extra = walkEntries.filter((entry) =>
    !seen.has(entry.ref) && !held.has(executionScopeRef(entry.ref)));
  return extra.length === 0 ? heldEntries : [...heldEntries, ...extra];
}

// skippedEntries(items, held, scope) — what next stepped over, in the SAME five-key
// vocabulary the refusal payload carries (ADR-010/R1.5), so one rule reads identically
// as an error and as a list.
//
// THE GRAIN. Held-ness is a SCOPE property — the predicate is symmetric, so a story is
// never held independently of its milestone — which makes the top-level driver the
// natural unit: one entry per held driver, `ref === scopeRef`. When the caller NAMED a
// scope, though, the question was "what inside <scope> should I pick up?", and the
// honest answer enumerates the items INSIDE it that are held, each carrying the scope
// that holds them (`ref` the item, `scopeRef` the holder's scope) — which is why the
// entry shape carries both keys.
function skippedEntries(items, held, scope) {
  if (held.size === 0) return [];
  const named = typeof scope === "string" ? scope.trim() : "";
  // Did the caller name ONE driver? A range ("01-03") or a free-text scope does not,
  // and falls back to the driver grain across the stream — over-reporting a held driver
  // outside the range is a nuisance, silently omitting one is the failure this whole
  // criterion exists to prevent.
  //
  // A STORY-GRAINED SCOPE DOES NAME ONE (story 86). `NN/MM-PP` and `NN/SS` were falling to
  // that driver-grained fallback, because the exact top-level ref match below is one no span
  // satisfies — so a FINISHED `44/01-03` with milestone 12 held on another node rendered
  // `Nothing free in 44/01-03 — everything actionable is being worked elsewhere: 12 …`,
  // naming a driver the operator never asked about and reading as blocked rather than done.
  // For a range the fallback is honest ("we cannot tell which driver you meant"); for a span
  // it is not, because the driver is sitting in the parsed scope. Compared NUMERICALLY: a
  // span carries `driver` as a number, and a driver's ref may be zero-padded ("04").
  const span = named === "" ? null : parseStorySpan(named);
  const namesDriver = span
    ? (scopeRef) => Number.parseInt(scopeRef, 10) === span.driver
    : (named !== "" && items.some((item) => item.parent == null && item.ref === named)
      ? (scopeRef) => scopeRef === named
      : null);
  const entries = [];
  for (const item of items) {
    const scopeRef = executionScopeRef(item.ref);
    const holder = held.get(scopeRef);
    if (!holder) continue;
    if (namesDriver) {
      if (!namesDriver(scopeRef)) continue;
    } else if (item.parent != null) {
      continue;
    }
    entries.push({
      ref: item.ref,
      scopeRef,
      holderNode: holder.holderNode,
      assignmentId: holder.assignmentId,
      state: holder.state,
    });
  }
  return entries;
}

function scopeOf(input) {
  const scope = typeof input?.scope === "string" ? input.scope.trim() : "";
  return scope === "" ? undefined : scope;
}

return { mergeSkipped, nextCommand };
}
