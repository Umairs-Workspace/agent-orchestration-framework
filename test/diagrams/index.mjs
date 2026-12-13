// THE DIAGRAM SUITES — this directory's index, and the ONE place its membership is written down
// (119/03, ADR-010). A new suite here is one import and one spread IN THIS FILE, and
// `scripts/test.mjs` is unchanged by its arrival. Membership is IMPORTED AND SPREAD, never derived.

// milestone 133 / story 01 — the seam: the layout module (task 01), the generator registry and its
// adapter (task 02), and `aof diagram plan` through the real CLI (task 03).

import { diagramPlanCommandTests } from "./diagram-plan-command.test.mjs";
// milestone 133 / story 02 — export: the browser ladder and the rasterizer (tasks 00-01), and
// `aof diagram export` (task 02).
import { diagramExportCommandTests } from "./diagram-export-command.test.mjs";
// 229/01 — the plan diagram, which replaced 145's loop diagram: `/aof:assess` on every runtime
// (task 01) and `aof diagram plan|export <ref|range> plan` (task 02).
import { planDiagramCommandTests } from "./plan-diagram-command.test.mjs";
// 151 — `/aof:add-diagram`: refine's diagram step run after the fact; the command's prose (tasks 01-02).
import { addDiagramCommandTests } from "./add-diagram-command.test.mjs";
import { diagramSceneCommandTests } from "./diagram-scene-command.test.mjs";
import { diagramSceneReviewTests } from "./diagram-scene-review.test.mjs";
import { diagramSceneApiTests } from "./diagram-scene-api.test.mjs";
// 172/00 — the architect's conversation route and its events on the diagram's stream (ADR-002).
import { diagramConversationApiTests } from "./diagram-conversation-api.test.mjs";

export const tests = [
  ...diagramPlanCommandTests,
  ...diagramExportCommandTests,
  ...planDiagramCommandTests,
  ...addDiagramCommandTests,
  ...diagramSceneCommandTests,
  ...diagramSceneReviewTests,
  ...diagramSceneApiTests,
  ...diagramConversationApiTests,
];
