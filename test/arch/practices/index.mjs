// THE ARCH/PRACTICES CONTROLS — this directory's index, and the ONE place its membership is written
// down (119/03, ADR-010). A new control here is one import and one spread IN THIS FILE, and
// `scripts/test.mjs` is unchanged by its arrival. Membership is IMPORTED AND SPREAD, never derived.

// milestone 192 / story 00 — FF-19205 (a slot leaves nothing behind), FF-19206 (every fragment lands
// on every runtime) and FF-19207 (a render reads the project's config and nothing else).
import { archTests as acdSlotLeavesNothingBehindTests } from "./acd-slot-leaves-nothing-behind.test.mjs";
import { archTests as acdFragmentLandsOnEveryRuntimeTests } from "./acd-fragment-lands-on-every-runtime.test.mjs";
import { archTests as acdRenderReadsProjectConfigOnlyTests } from "./acd-render-reads-project-config-only.test.mjs";
// milestone 192 / story 02 — FF-19208 (off renders no practice prose, and core holds none), with the
// story's render-level cases.
import { archTests as acdOffRendersNoPracticeProseTests } from "./acd-off-renders-no-practice-prose.test.mjs";
// milestone 198 / story 00 — FF-19802 (runtime-scoped prose lands on its own runtimes alone). FF-19801
// is FF-19206's file, amended in place.
import { archTests as acdRuntimeScopedProseTests } from "./acd-runtime-scoped-prose.test.mjs";
// milestone 198 / story 01 — FF-19804 (the design-system verbs reach no network, and the package's
// prose holds no token parsing), and the practice and extract command at the render.
import { archTests as acdDesignSystemVerbsOfflineTests } from "./acd-design-system-verbs-offline.test.mjs";
import { archTests as acdDesignSystemPracticeTests } from "./acd-design-system-practice.test.mjs";
// milestone 225 / story 01 — FF-22501 (no version 2 prose leaks into a version 1 render, and every
// version 2 fragment targets a member the version 2 overlay installs or replaces).
import { archTests as acdVersionScopedProseTests } from "./acd-version-scoped-prose.test.mjs";

export const tests = [
  ...acdSlotLeavesNothingBehindTests,
  ...acdFragmentLandsOnEveryRuntimeTests,
  ...acdRenderReadsProjectConfigOnlyTests,
  ...acdOffRendersNoPracticeProseTests,
  ...acdRuntimeScopedProseTests,
  ...acdDesignSystemVerbsOfflineTests,
  ...acdDesignSystemPracticeTests,
  ...acdVersionScopedProseTests,
];
