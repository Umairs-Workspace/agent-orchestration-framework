// Facts are authored/durable reports; projections may be rebuilt; meta is storage bookkeeping.
// Writer paths identify SQL implementations. refRemap assigns the permitted rewrite locus.
// 224/ADR-002: the rekey participant (rekey-sqlite-participants.mjs) is a writer of every fact
// table the workspace-keyed register moves: it rewrites workspace_id and deletes a collision loser.
export const TABLE_CLASSIFICATION = Object.freeze({
  aof_schema: Object.freeze({
    class: "meta"
  }),
  projection_metadata: Object.freeze({
    class: "meta"
  }),
  workspaces: Object.freeze({
    class: "projection",
    rebuiltBy: "publishWorkspaceSnapshot"
  }),
  work_items: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/projection-store.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"])
  }),
  projection_errors: Object.freeze({
    class: "projection",
    rebuiltBy: "publishWorkspaceSnapshot"
  }),
  global_nodes: Object.freeze({
    class: "projection",
    rebuiltBy: "node descriptor publish"
  }),
  global_workspace_descriptors: Object.freeze({
    class: "projection",
    rebuiltBy: "workspace descriptor publish"
  }),
  global_node_workspaces: Object.freeze({
    class: "projection",
    rebuiltBy: "membership publish"
  }),
  global_assignments: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/assignment-record.mjs", "packages/mesh/src/projection-store.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"]),
    refRemap: Object.freeze({
      column: "item_ref",
      locus: "control-store"
    })
  }),
  global_assignment_directives: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/assignment-directive.mjs"])
  }),
  global_item_branches: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/assignment-directive.mjs", "packages/mesh/src/projection-store.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"]),
    refRemap: Object.freeze({
      column: "item_ref",
      locus: "control-store"
    })
  }),
  global_recovery_pushes: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/recovery-push.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"])
  }),
  global_resync_requests: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/resync.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"])
  }),
  work_item_docs: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/projection-store.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"]),
    refRemap: Object.freeze({
      column: "ref",
      locus: "local"
    })
  }),
  work_item_runs: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/projection-store.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"]),
    refRemap: Object.freeze({
      column: "ref",
      locus: "local"
    })
  }),
  node_logs: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/projection-store.mjs"])
  }),
  // 164/ADR-002: this node's per-ref observation baseline. Bookkeeping, not truth — only a
  // successful write advances it — but never swept: a sweep would read as "never observed".
  work_item_observations: Object.freeze({
    class: "fact",
    writers: Object.freeze(["packages/mesh/src/projection-store.mjs", "packages/mesh/src/rekey-sqlite-participants.mjs"])
  })
});
