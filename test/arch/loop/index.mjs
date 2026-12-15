import { archTests as autonomousChoice } from "./acd-loop-autonomous-single-home.test.mjs";
import { archTests as autonomousOff } from "./acd-loop-autonomous-off-is-today.test.mjs";
import { archTests as cascadeIsAllTests } from "./acd-loop-cascade-is-all.test.mjs";
// milestone 228 / story 03 — FF-22804: the phase-to-loop table has one home, every id a declared loop.
import { archTests as phaseLoopIdsOneHome } from "./acd-phase-loop-ids-one-home.test.mjs";
// milestone 229 / story 06 — FF-22906: old run-record values are translated in one table.
import { archTests as acdLegacyRunValuesOneHomeTests } from "./acd-legacy-run-values-one-home.test.mjs";
// THE ARCH/LOOP SUITES — this directory's index, and the ONE place its membership is
// written down (119/03, ADR-010). The registry names directories; a directory names its own
// suites. A new suite here is one import and one spread IN THIS FILE, and `scripts/test.mjs`
// is unchanged by its arrival.
//
// Membership is IMPORTED AND SPREAD, never derived: no `readdir` decides what belongs here.
// `registrationDecision` (`packages/core/src/work-audit/census.mjs`) stays the single decider of which file
// contributed which entries, and this file is one of its inputs rather than a second answer.
// Every binding the registry spread for a suite is spread here — including both of the two
// that four suites in this tree export, which a one-binding-per-file index would halve.

// milestone 52 / story 04 — FF-5201…FF-5209, the loop registry's nine
// structural fitness gates. Registration is explicit so no authored gate is dead.
import { archTests as acdLoopRegistryNotAnItemTypeTests } from "./acd-loop-registry-not-an-item-type.test.mjs";
import { archTests as acdLoopModuleImportBoundaryTests } from "./acd-loop-module-import-boundary.test.mjs";
import { archTests as acdLoopVocabularyClosedTests } from "./acd-loop-vocabulary-closed.test.mjs";
import { archTests as acdLoopRecordsParseTests } from "./acd-loop-records-parse.test.mjs";
import { archTests as acdLoopChecksPureTests } from "./acd-loop-checks-pure.test.mjs";
import { archTests as acdLoopTimescaleComparabilityTests } from "./acd-loop-timescale-comparability.test.mjs";
import { archTests as acdLoopCommandRouteOnlyTests } from "./acd-loop-command-route-only.test.mjs";
import { archTests as acdLoopRenderDeterministicTests } from "./acd-loop-render-deterministic.test.mjs";
import { archTests as acdLoopFindingEnvelopeTests } from "./acd-loop-finding-envelope.test.mjs";
import { archTests as acdLoopProbeContractTests } from "./acd-loop-probe-contract.test.mjs";
import { archTests as acdLoopLevelL3GatedTests } from "./acd-loop-level-l3-gated.test.mjs";
import { archTests as acdLoopL1ReadOnlyTests } from "./acd-loop-l1-read-only.test.mjs";
import { archTests as acdLoopStateRidesTheRunRecordTests } from "./acd-loop-state-rides-the-run-record.test.mjs";
import { archTests as acdLoopScopeGuardTests } from "./acd-loop-scope-guard.test.mjs";
import { archTests as acdLoopReadyRegistryOptionalTests } from "./acd-loop-ready-registry-optional.test.mjs";
import { archTests as acdLoopCapSingleHomeTests } from "./acd-loop-cap-single-home.test.mjs";
import { archTests as acdLoopSuiteRegistrationTests } from "./acd-loop-suite-registration.test.mjs";
import { archTests as acdWatcherTaxonomyAdditiveTests } from "./acd-watcher-taxonomy-additive.test.mjs";
// milestone 58 / story 00 — the FIFTH node kind and the timescale-layer axis: the arbiter's
// frozen declaration vocabulary (FF-5801), and the endpoint-closed registry fixture every
// subset copy of `packages/acd/assets/controls/` now goes through (FF-5809). The story's behavioural
// scenarios extend the loader's own record/value suites, already registered by milestone 52's
// story-05 block above — 58/00 adds no behavioural suite of its own.
import { archTests as acdArbiterTaxonomyAdditiveTests } from "./acd-arbiter-taxonomy-additive.test.mjs";
// milestone 58 / story 01 — the reference hierarchy and the arbiter: the day-one records
// themselves (FF-5806). The story's behavioural delivery scenarios extend
// `work-loops-home-and-delivery`, already registered by milestone 53's story-07 block above.
import { archTests as acdDayOneSupervisionCompleteTests } from "./acd-day-one-supervision-complete.test.mjs";
// milestone 58 / story 02 — layer separation, arbitration and the gate: the arbiter records the
// trade-off, cannot act, and is a node every traversal considers (FF-5805). The story's other
// three controls EXTEND guards already in service rather than adding siblings —
// `acd-loop-timescale-comparability` (FF-5802), `acd-loop-finding-envelope` (FF-5803) and
// `acd-loop-checks-pure` (FF-5804) are all registered by milestone 52's story-04 block above,
// and for those the red probe is the only evidence the change is armed.
import { archTests as acdArbiterRecordsTheTradeoffTests } from "./acd-arbiter-records-the-tradeoff.test.mjs";
import { archTests as acdLoopGraphKindLegibleTests } from "./acd-loop-graph-kind-legible.test.mjs";
import { archTests as acdLoopDocumentEolPinnedTests } from "./acd-loop-document-eol-pinned.test.mjs";
import { archTests as acdDayOneAuditCompleteTests } from "./acd-day-one-audit-complete.test.mjs";
import { archTests as acdTriggerDeclarationIsDataTests } from "./acd-trigger-declaration-is-data.test.mjs";
import { archTests as acdTriggerLevelIsACeilingTests } from "./acd-trigger-level-is-a-ceiling.test.mjs";
import { archTests as acdTriggerNeverClassifiesTests } from "./acd-trigger-never-classifies.test.mjs";
import { archTests as acdTriggerIsACallerNotACoordinatorTests } from "./acd-trigger-is-a-caller-not-a-coordinator.test.mjs";
import { archTests as acdTriggerHoldsNoClockTests } from "./acd-trigger-holds-no-clock.test.mjs";
import { archTests as acdTriggerIsNonVacuousOverThisRepoTests } from "./acd-trigger-is-non-vacuous-over-this-repo.test.mjs";
import { archTests as acdNoUncappedFrameworkLoopTests } from "./acd-no-uncapped-framework-loop.test.mjs";
// ── milestone 49 / story 06 — THE PULSE HONOURS REDUCED MOTION (DESIGN DG-49-6). Not a gap: a
// SHIPPED defect whose own code comment claimed the opposite. `apps/ui/src/terminal/palette.mjs` said
// both pulses honoured `prefers-reduced-motion` through a convention in `apps/ui/src/index.css`; the
// only such rule in the whole of `ui/` named `.aof-pending` — a different class over a different
// animation — so the `connecting…` and `streaming` dots kept pulsing for every operator whose
// system had asked them to stop (measured in a real browser at refine: `pulse`, 2s, with reduce
// FORCED). One pulsing dot on one card hid it; milestone 49's grid of a dozen is what exposed it.
//   THE FIX IS ONE CSS RULE, and that is ARCHITECTURE's ruling rather than a shortcut: twelve
//   `animate-pulse` sites exist across `apps/ui/src` and twelve per-site escapes would be twelve edits
//   with a thirteenth site one diff away, while widening the stylesheet's ONE reduced-motion block
//   covers the site nobody has written yet. Because the block IS the mechanism, the source gate
//   below is a COMPLETE proof of the invariant — which is why the browser lane was DECLINED and
//   the contract's scenarios 2 and 3 move to `@manual` unchanged.
//   THE NINTH FITNESS FUNCTION — set containment over the emitted `animate-*` utilities vs the
//   classes the reduce block actually SILENCES, comment-stripped LINE-FIRST (TECH_DEBT 24). The
//   stripping is not hygiene here: a naive `prefers-reduced-motion` word sweep of `palette.mjs`
//   was GREEN on the live defect, out of a false sentence. Both of the PO's plants are carried and
//   both are fed to the SHIPPED detector — a utility emitted with no escape, and a file whose only
//   `prefers-reduced-motion` is a comment — plus the historical block driven over the REAL tree,
//   so the gate is shown to go red on the defect it was written for.
import { archTests as acdMotionHasAnEscapeTests } from "./acd-motion-has-an-escape.test.mjs";
import { archTests as acdWatcherCounterResolvesTests } from "./acd-watcher-counter-resolves.test.mjs";
import { archTests as acdDayOnePairingCompleteTests } from "./acd-day-one-pairing-complete.test.mjs";
import { archTests as acdLoopDocumentCurrentTests } from "./acd-loop-document-current.test.mjs";
import { archTests as acdLoopDocumentWriteScopeTests } from "./acd-loop-document-write-scope.test.mjs";
import { archTests as acdLoopDocumentBoardDeferredTests } from "./acd-loop-document-board-deferred.test.mjs";
import { archTests as acdLoopDocumentIdempotentTests } from "./acd-loop-document-idempotent.test.mjs";
import { archTests as acdLoopRecordProjectionPureTests } from "./acd-loop-record-projection-pure.test.mjs";
import { archTests as acdLoopRecordRendererAdditiveTests } from "./acd-loop-record-renderer-additive.test.mjs";
import { archTests as acdLoopRecordCeilingLegibleTests } from "./acd-loop-record-ceiling-legible.test.mjs";
import { archTests as acdLoopRecordIdempotentTests } from "./acd-loop-record-idempotent.test.mjs";
import { archTests as acdLoopRecordSignaturePreservedTests } from "./acd-loop-record-signature-preserved.test.mjs";
import { archTests as acdLoopRecordIsAFaceTests } from "./acd-loop-record-is-a-face.test.mjs";
import { archTests as acdLoopRecordBoardDeferredTests } from "./acd-loop-record-board-deferred.test.mjs";
import { archTests as acdLoopRecordWriteScopeTests } from "./acd-loop-record-write-scope.test.mjs";
import { archTests as acdLoopRecordSignoffShapeTests } from "./acd-loop-record-signoff-shape.test.mjs";
import { archTests as acdLoopRecordNeverGatesTests } from "./acd-loop-record-never-gates.test.mjs";
// milestone 124 / story 01 — FF-12404: the cycle-cap decision moves into the engine, returns
// the EXISTING refine act aimed at a DERIVED plan ref, and is bounded twice by counters that
// already exist. The structural half only; the walk is driven in test/loop/.
import { archTests as acdCapExhaustionReturnsToThePlanTests } from "./acd-cap-exhaustion-returns-to-the-plan.test.mjs";
// milestone 126 / story 00 — FF-12601 (the clock counts attempts, not calendar) and FF-12602 (the
// loop narrates in flight). Two controls, one story: the milestone's proposed partition drew them
// as two, and the product owner merged them at the break-down because the second could never wave
// before the first — same two files, same arch index.
import { archTests as acdClockCountsAttemptsTests } from "./acd-clock-counts-attempts.test.mjs";
import { archTests as acdLoopNarratesInFlightTests } from "./acd-loop-narrates-in-flight.test.mjs";
// milestone 126 / story 02 — FF-12604. One pure decider says which declarations should be running
// now: it composes the store-s verdicts and names none of them.
import { archTests as acdDeclarationPredicateIsComposedTests } from "./acd-declaration-predicate-is-composed.test.mjs";
// story 125 / task 01 — the PLACEMENT control on the loop document's readership: the site builder
// (`scripts/site/build-site.mjs`) reaches `loopDocumentPath` from outside the `packages/core/src/` walk story 79's
// drift check (`acd-loop-document-current`) asserts over, spells no basename and composes nothing,
// and nothing under `docs/` is a copy of the graph document. It lives HERE, beside the reader-set
// control whose predicate it shares, because 124/02's FF-12405 leg 10 freezes `test/arch/bundle/`
// at its 23 parity controls — a ceiling that may only fall.
import { archTests as acdSiteIsProjectedNotCopiedTests } from "./acd-site-is-projected-not-copied.test.mjs";
// milestone 129 / story 05 — the seven controls of the loop-concurrency register, in four files
// (ARCHITECTURE.md § Fitness functions; each owes a red probe in VERIFICATION.md). Every one names
// which of this row's three subjects it is: the LADDER — the wave tick is the ladder run in lanes.
// FF-12901 the mode's one home and the absence of a concurrency number; FF-12902 + FF-12906 the
// family boundary (a lane drive is a child process; the wave is read, never recomputed);
// FF-12903 + FF-12907 the lane's record and the one declaration; FF-12905 the lane-scoped grade.
// FF-12904 is an EXTENSION of `test/arch/grade/acd-gate-propagation-never-discards`, registered
// there.
import { archTests as acdLoopConcurrencySingleHomeTests } from "./acd-loop-concurrency-single-home.test.mjs";
import { archTests as acdLoopFamilyBoundaryTests } from "./acd-loop-family-boundary.test.mjs";
import { archTests as acdLaneRecordsAndTheDeclarationTests } from "./acd-lane-records-and-the-declaration.test.mjs";
import { archTests as acdLaneGradeIsLaneScopedTests } from "./acd-lane-grade-is-lane-scoped.test.mjs";
// milestone 130 / story 05 — the seven controls of the stop register, in three files
// (ARCHITECTURE.md § Fitness functions; each owes a red probe in VERIFICATION.md). Every one names
// which of this row's three subjects it is. FF-13001 + FF-13003 the RECORD — the stop request is
// one file under the aof home and the verb is a probe-shaped write through one core; FF-13002 +
// FF-13004 the LADDER — the interrupt path always settles, and a honoured declaration yields no
// row; FF-13005 + FF-13006 + FF-13007 (node leg) the RECORD again — the loop's presence entry
// carried additively by the same pass, the fleet's local-only button and its one route, the
// desktop's argv formed in core. FF-13007's cargo half rides `supervision.rs` (130/04).
import { archTests as acdLoopStopRequestSingleHomeTests } from "./acd-loop-stop-request-single-home.test.mjs";
import { archTests as acdLoopStopSettlesTheRunTests } from "./acd-loop-stop-settles-the-run.test.mjs";
import { archTests as acdLoopStopReachesEveryFaceTests } from "./acd-loop-stop-reaches-every-face.test.mjs";
// milestone 131 / story 06 — the nine controls of the human-in-the-loop register, in three files
// (ARCHITECTURE.md § Fitness functions; each owes a red probe in VERIFICATION.md). FF-13101 +
// FF-13102 + FF-13103 the RECORD — the ask file has one home, the question one reader, and a
// waiting run is recorded rather than reclaimed or charged; FF-13104 + FF-13105 the LADDER — an
// answer resumes the same session as a command, and a waiting lane holds its slot while the wave
// builds on; FF-13106 … FF-13109 the RECORD again — the notifier, the one form and the guarded
// answer route are how every face reads and writes the ask.
import { archTests as acdLoopAskSingleHomeTests } from "./acd-loop-ask-single-home.test.mjs";
import { archTests as acdLoopAskWaitsInPlaceTests } from "./acd-loop-ask-waits-in-place.test.mjs";
import { archTests as acdLoopAskReachesEveryFaceTests } from "./acd-loop-ask-reaches-every-face.test.mjs";
// milestone 131 / story 10 — FF-13111 and FF-13112, the RECORD once more: a Discord reply is one more
// face that writes the ask, through one gateway and one allowlisted verb (ADR-008). 11 appends FF-13113.
import { archTests as acdLoopAskAnsweredFromDiscordTests } from "./acd-loop-ask-answered-from-discord.test.mjs";
// milestone 160 / story 00 — FF-16001: one loop step asks git each ref or topology question once.
import { archTests as acdLoopGitReadsOncePerStepTests } from "./acd-loop-git-reads-once-per-step.test.mjs";
// milestone 229 / story 00 — FF-22901, the plan's vocabulary has one home (229/ADR-001 §6).
import { acdPlanVocabularyOneHomeTests } from "./acd-plan-vocabulary-one-home.test.mjs";
// milestone 229 / story 02 — FF-22903, the loop reads its steps from the plan (229/ADR-003).
import { acdLoopReadsThePlanTests } from "./acd-loop-reads-the-plan.test.mjs";
// 229/05 FF-22905 — work has one lifecycle family: the loop keeps no stop/resume switch.
import { acdLifecycleVerbsOwnStopAndResumeTests } from "./acd-lifecycle-verbs-own-stop-and-resume.test.mjs";

import { archTests as deliveryUnit } from "./acd-delivery-unit.test.mjs";

export const tests = [
  ...deliveryUnit,
  ...autonomousChoice,
  ...autonomousOff,
  // milestone 52 / story 04 — the nine loop-registry fitness functions
  ...acdLoopRegistryNotAnItemTypeTests,
  ...acdLoopModuleImportBoundaryTests,
  ...acdLoopVocabularyClosedTests,
  ...acdLoopRecordsParseTests,
  ...acdLoopChecksPureTests,
  ...acdLoopTimescaleComparabilityTests,
  ...acdLoopCommandRouteOnlyTests,
  ...acdLoopRenderDeterministicTests,
  ...acdLoopFindingEnvelopeTests,
  ...acdLoopProbeContractTests,
  ...acdLoopLevelL3GatedTests,
  ...acdLoopL1ReadOnlyTests,
  ...acdLoopStateRidesTheRunRecordTests,
  ...acdLoopScopeGuardTests,
  ...acdLoopReadyRegistryOptionalTests,
  ...acdLoopCapSingleHomeTests,
  ...acdLoopSuiteRegistrationTests,
  ...acdWatcherTaxonomyAdditiveTests,
  // milestone 58 / story 00 — the arbiter kind, the layer axis, and the closed registry fixture
  ...acdArbiterTaxonomyAdditiveTests,
  // milestone 58 / story 01 — the day-one reference hierarchy, layers and the arbiter record
  ...acdDayOneSupervisionCompleteTests,
  // milestone 58 / story 02 — the arbiter clears what it records, and is a node the checks see
  ...acdArbiterRecordsTheTradeoffTests,
  ...acdLoopGraphKindLegibleTests,
  ...acdLoopDocumentEolPinnedTests,
  ...acdDayOneAuditCompleteTests,
  ...acdTriggerDeclarationIsDataTests,
  ...acdTriggerLevelIsACeilingTests,
  ...acdTriggerNeverClassifiesTests,
  ...acdTriggerIsACallerNotACoordinatorTests,
  ...acdTriggerHoldsNoClockTests,
  ...acdTriggerIsNonVacuousOverThisRepoTests,
  ...acdNoUncappedFrameworkLoopTests,
  // milestone 49 / story 06 — the pulse honours reduced motion (DG-49-6). The NINTH fitness
  // function (RED at refine, green with the one CSS rule that lands in the same diff), then
  // task 00's source-lane scenarios 1 and 5. Scenarios 2 and 3 are @manual — the browser lane
  // was DECLINED, argued, because the CSS block IS the mechanism and the source gate proves it.
  ...acdMotionHasAnEscapeTests,
  ...acdWatcherCounterResolvesTests,
  ...acdDayOnePairingCompleteTests,
  ...acdLoopDocumentCurrentTests,
  ...acdLoopDocumentWriteScopeTests,
  ...acdLoopDocumentBoardDeferredTests,
  ...acdLoopDocumentIdempotentTests,
  ...acdLoopRecordProjectionPureTests,
  ...acdLoopRecordRendererAdditiveTests,
  ...acdLoopRecordCeilingLegibleTests,
  ...acdLoopRecordIdempotentTests,
  ...acdLoopRecordSignaturePreservedTests,
  ...acdLoopRecordIsAFaceTests,
  ...acdLoopRecordBoardDeferredTests,
  ...acdLoopRecordWriteScopeTests,
  ...acdLoopRecordSignoffShapeTests,
  ...acdLoopRecordNeverGatesTests,
  // milestone 124 / story 01 — FF-12404 (see the import note).
  ...acdCapExhaustionReturnsToThePlanTests,
  // milestone 126 / story 00 — FF-12601, FF-12602 (see the import note).
  ...acdClockCountsAttemptsTests,
  ...acdLoopNarratesInFlightTests,
  // milestone 126 / story 02 — FF-12604 (see the import note).
  ...acdDeclarationPredicateIsComposedTests,
  // story 125 / task 01 — the published site's placement control (see the import note).
  ...acdSiteIsProjectedNotCopiedTests,
  // milestone 129 / story 05 — FF-12901, FF-12902/FF-12906, FF-12903/FF-12907, FF-12905 (see the import note).
  ...acdLoopConcurrencySingleHomeTests,
  ...acdLoopFamilyBoundaryTests,
  ...acdLaneRecordsAndTheDeclarationTests,
  ...acdLaneGradeIsLaneScopedTests,
  // milestone 130 / story 05 — FF-13001/FF-13003, FF-13002/FF-13004, FF-13005/FF-13006/FF-13007 (see the import note).
  ...acdLoopStopRequestSingleHomeTests,
  ...acdLoopStopSettlesTheRunTests,
  ...acdLoopStopReachesEveryFaceTests,
  // milestone 131 / story 06 — FF-13101/FF-13102/FF-13103, FF-13104/FF-13105, FF-13106 … FF-13109 (see the import note).
  ...acdLoopAskSingleHomeTests,
  ...acdLoopAskWaitsInPlaceTests,
  ...acdLoopAskReachesEveryFaceTests,
  // milestone 131 / story 10 — FF-13111, FF-13112.
  ...acdLoopAskAnsweredFromDiscordTests,
  // milestone 160 / story 00 — FF-16001.
  ...acdLoopGitReadsOncePerStepTests,
  ...cascadeIsAllTests,
  ...phaseLoopIdsOneHome,
  // milestone 229 / story 00 — FF-22901.
  ...acdPlanVocabularyOneHomeTests,
  // milestone 229 / story 02 — FF-22903.
  ...acdLoopReadsThePlanTests,
  ...acdLifecycleVerbsOwnStopAndResumeTests,
  // milestone 229 / story 06 — FF-22906.
  ...acdLegacyRunValuesOneHomeTests,
];
