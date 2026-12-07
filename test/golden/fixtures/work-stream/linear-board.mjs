// 219/03 — a recorded Linear workspace that outlives one process, the counterpart of
// board-adapter.mjs for Azure. Issues, projects, relations and history live in a JSON file in the
// subject project; every request reads and rewrites it. The shipped Linear adapter runs unchanged
// over it: only `fetch` is replaced. A case scripts a teammate's edit (`edits`) or an outage after
// a number of creates (`failAfterCreates`) by writing the file between CLI processes.
import { readFileSync, writeFileSync } from "node:fs";
import { linearRecording } from "./linear-adapter.test-support.mjs";

export function recordedLinear(stateFile, home) {
  return linearRecording({ home, stateFile });
}

export function linearBoardState(stateFile) {
  try {
    return JSON.parse(readFileSync(stateFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { issues: [], projects: [], issueRelations: [], projectRelations: [], requests: [], edits: [] };
  }
}

export function scriptLinearBoard(stateFile, change) {
  const state = linearBoardState(stateFile);
  change(state);
  writeFileSync(stateFile, JSON.stringify(state, null, 1));
}

// Every top-level item and issue on the board, by ref: the view a case asserts against.
export function exportLinearBoard(stateFile) {
  const state = linearBoardState(stateFile);
  const ref = name => /^(\S+) · /.exec(name ?? "")?.[1] ?? null;
  return [
    ...state.projects.map(raw => ({ entity: "project", id: raw.id, ref: ref(raw.name), statusId: raw.statusId, trashed: raw.trashed === true, archived: raw.archivedAt != null })),
    ...state.issues.map(raw => ({ entity: "issue", id: raw.id, ref: ref(raw.title), title: raw.title, stateId: raw.stateId, trashed: raw.trashed === true, archived: raw.archivedAt != null })),
  ];
}
