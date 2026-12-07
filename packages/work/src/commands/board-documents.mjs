import { resolveWorkItemStore } from "../store/work-item-store.mjs";

// 219/ADR-007: move an item's documents between wiki/work and a board that holds them, by hand, as
// the run reactors do at a phase's start and end. Local file mode has no board to move them to.
export async function syncBoardDocumentsOnRequest(input, { workspace }, direction) {
  const store = resolveWorkItemStore(workspace);
  if (typeof store.syncDocuments !== "function") {
    return { ref: input.ref ?? null, direction, skipped: "local-file-mode" };
  }
  return store.syncDocuments({ ref: input.ref ?? null, direction, check: direction === "pull" && input.check === true });
}
