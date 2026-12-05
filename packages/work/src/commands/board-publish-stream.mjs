import { resolveWorkItemStore } from "../store/work-item-store.mjs";

// 219/ADR-005: publish an existing stream to the selected board. The dry run is the preview; the
// real run asks for no confirmation. Local file mode has no board to publish to.
export async function publishStreamOnRequest(input, { workspace }) {
  const store = resolveWorkItemStore(workspace);
  if (typeof store.boardCapabilities !== "function") {
    return { dryRun: input.dryRun === true, published: false, skipped: "local-file-mode", rows: [], unrepresentable: [] };
  }
  return store.mutate({ operation: "publish-stream", input: { dryRun: input.dryRun === true } });
}
