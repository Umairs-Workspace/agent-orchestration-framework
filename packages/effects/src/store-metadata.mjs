// Facts are authored/durable reports; projections may be rebuilt; meta is storage bookkeeping.
// Writer paths identify SQL implementations. refRemap assigns the permitted rewrite locus.
// 224/ADR-002: the rekey participant (mesh rekey-sqlite-participants.mjs) rewrites an owed event's
// workspaceId and collapse key, so it is a writer of events.
export const TABLE_CLASSIFICATION = Object.freeze({
  aof_schema: Object.freeze({
    class: "meta"
  }),
  events: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/effects/src/journal.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"])
  }),
  effect_steps: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/effects/src/journal.mjs"])
  })
});
