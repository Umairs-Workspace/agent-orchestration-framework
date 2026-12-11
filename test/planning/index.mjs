// THE PLANNING SUITES — this directory's index, and the ONE place its membership is
// written down (119/03, ADR-010). The registry names directories; a directory names its own
// suites. A new suite here is one import and one spread IN THIS FILE, and `scripts/test.mjs`
// is unchanged by its arrival.
//
// Membership is IMPORTED AND SPREAD, never derived: no `readdir` decides what belongs here.
// `registrationDecision` (`packages/core/src/work-audit/census.mjs`) stays the single decider of which file
// contributed which entries, and this file is one of its inputs rather than a second answer.
// Every binding the registry spread for a suite is spread here — including both of the two
// that four suites in this tree export, which a one-binding-per-file index would halve.

// milestone 55 / story 02 — provenance compiled from injected facts and enforced at
// the durable grade/anchor-reading write seams (FF-5504).
import { provenanceAtWriteTimeTests } from "./provenance-at-write-time.test.mjs";
import { planningPrdTests } from "./planning-prd.test.mjs";
// milestone 06 — headroom plugin (story 00: config-contract @executable traceability)
import { headroomConfigContractTests } from "./headroom-config-contract.test.mjs";
// milestone 06 — headroom plugin (story 01: toggle-cli, story 02: wrap-routing @executable traceability)
import { headroomWrapRoutingTests } from "./headroom-wrap-routing.test.mjs";
// milestone 12 — managed tool provisioning (story 03: headroom retrofit — the
// store-first re-point of headroom's defaultWhich onto resolveManagedBinary, ADR-004
// task 00; the headroom descriptor's uv-lane plan + the tool-platform platform-matrix
// warning, ADR-004 task 01 @executable; @executable traceability)
// milestone 71 / story 01 — findings become work items (ADR-003/ADR-004): the triage
// rule as a pure decider + the second face on the one promotion engine, plus FF-7103
// (one type, one placement, zero shifts) and FF-7104 (one engine, two faces, no rival).
import { promoteFindingToChoreTests } from "./promote-finding-to-chore.test.mjs";
import { promoteGapToChoreTests } from "./promote-gap-to-chore.test.mjs";
// milestone 228 / story 04 — tune and the acceptor are deleted: the verdict recorded in VERIFICATION.md names
// the branch the command surface shows (E12–E14 and the outline).
import { tuneVerdictSurfaceTests } from "./tune-verdict-surface.test.mjs";

export const tests = [
  // milestone 55 / story 02 — stamped claims, fail-closed writes, and run-record readings
  ...provenanceAtWriteTimeTests,
  ...headroomConfigContractTests,
  ...planningPrdTests,
  ...headroomWrapRoutingTests,
  // milestone 71 / story 01 — all three @executable tasks (the triage rule, the
  // promotion, and the one-type bound) + FF-7103 + FF-7104. 39/03's own untouched
  // suite is the control on the extraction being behaviour-preserving.
  ...promoteFindingToChoreTests,
  ...promoteGapToChoreTests,
  // milestone 228 / story 04 — the delete branch's surface (Rule R4).
  ...tuneVerdictSurfaceTests,
];
