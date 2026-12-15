// THE ARCH/MEMORY SUITES — this directory's index, and the ONE place its membership is
// written down (119/03, ADR-010). The registry names directories; a directory names its own
// suites. A new suite here is one import and one spread IN THIS FILE, and `scripts/test.mjs`
// is unchanged by its arrival.
//
// Membership is IMPORTED AND SPREAD, never derived: no `readdir` decides what belongs here.
// `registrationDecision` (`packages/core/src/work-audit/census.mjs`) stays the single decider of which file
// contributed which entries, and this file is one of its inputs rather than a second answer.
// Every binding the registry spread for a suite is spread here — including both of the two
// that four suites in this tree export, which a one-binding-per-file index would halve.

import { archTests as acdAnchorTaxonomyAdditiveTests } from "./acd-anchor-taxonomy-additive.test.mjs";
import { archTests as acdAnchorGroundingSeedTests } from "./acd-anchor-grounding-seed.test.mjs";
import { archTests as acdAnchorFreshnessDeclaredTests } from "./acd-anchor-freshness-declared.test.mjs";
import { archTests as acdMemoryBackendSelectionTests } from "./acd-memory-backend-selection.test.mjs";
import { archTests as acdMemoryDerivedIndexTests } from "./acd-memory-derived-index.test.mjs";
import { archTests as acdMemoryAofDigestTests } from "./acd-memory-aof-digest.test.mjs";
import { archTests as acdMemoryIndexLocationTests } from "./acd-memory-index-location.test.mjs";
import { archTests as acdMemoryRankingTests } from "./acd-memory-ranking.test.mjs";
import { archTests as acdMemoryBackendInterfaceTests } from "./acd-memory-backend-interface.test.mjs";
import { archTests as acdMemoryRecallContractTests } from "./acd-memory-recall-contract.test.mjs";
// milestone 13 — external milestone import (story 03: the SIX enforcing fitness
// functions of ADR-001..005 — artifact-shape (reuse the 05 doc shapes, no new
// parser/record shape, SPEC.md never indexed), read-only-source (registered command +
// no git write verb / no shell-string spawn / only read-only fetch), indexer-extends-scan
// (one index, no bespoke store, no direct index write) + no-graphify-spawn (graphify
// reached only by the backend via the 09 commands), not-a-work-item (the store is outside
// workDir, non-NN_type_slug, git-ignored via the nested ignore — the resolver never
// enumerates it), and derived-index (source resolves in the store, clean re-import
// snapshot, git-ignored). Arch-tests only; no .feature.)
import { archTests as acdImportArtifactShapeTests } from "./acd-import-artifact-shape.test.mjs";
import { archTests as acdImportReadOnlySourceTests } from "./acd-import-read-only-source.test.mjs";
import { archTests as acdImportIndexerExtendsScanTests } from "./acd-import-indexer-extends-scan.test.mjs";
import { archTests as acdImportNoGraphifySpawnTests } from "./acd-import-no-graphify-spawn.test.mjs";
import { archTests as acdImportNotAWorkItemTests } from "./acd-import-not-a-work-item.test.mjs";
import { archTests as acdImportDerivedIndexTests } from "./acd-import-derived-index.test.mjs";
// milestone 13 / story 04 — the AOF.md digest-on-import fitness (ADR-006): an
// intent-only import emits a recallable AOF.md digest indexed via the EXISTING
// parseAof; an ADR/retro import emits none; no new parser/record shape.
import { archTests as acdImportDigestRecallableTests } from "./acd-import-digest-recallable.test.mjs";
import { archTests as acdMemoryIndexNeverOnMeshTests } from "./acd-memory-index-never-on-mesh.test.mjs";
// milestone 124 / story 02 — FF-12405: the learning edge reaches every CUT-MAKING command.
// Four claims: shatter carries one PO recall keyed to the seam before the cut; every verb and flag
// a recall block spells resolves in `packages/core/src/work/memory.mjs`'s own parse surface (never `--help`,
// never the registry, which has no entry to find); the cut roster is asserted in BOTH directions so
// a third cutter cannot arrive without one; and all three tracked renders of the edited member
// match a fresh re-render.
import { archTests as acdLearningEdgeReachesEveryCutTests } from "./acd-learning-edge-reaches-every-cut.test.mjs";
// milestone 178 / story 02 — FF-17802: no shipped asset spells the alias `aof work memory`.
import { archTests as acdAssetsSpellAofMemoryTests } from "./acd-assets-spell-aof-memory.test.mjs";
// milestone 178 / story 03 — FF-17803: every origin path in the live index names an existing file.
import { archTests as acdRecordOriginResolvesTests } from "./acd-record-origin-resolves.test.mjs";
// milestone 179 / story 01 — FF-17901: the knowledge-engine port answers exactly four verbs, and a
// misdeclared backend is refused at construction (ADR-001).
import { archTests as acdKnowledgeEnginePortTests } from "./acd-knowledge-engine-port.test.mjs";

// milestone 148 / story 01 — FF-14801: the base ranking keeps every cited eval pair within the
// first five over the live corpus, and a pair whose record is gone reds as gone (ADR-005).
import { archTests as acdMemoryRetrievalEvalTests } from "./acd-memory-retrieval-eval.test.mjs";
// milestone 148 / story 05 — FF-14803: every emitted record type has a layer, and the composed
// status accounts for every record on both backends.
import { archTests as acdMemoryLayerMapTotalTests } from "./acd-memory-layer-map-total.test.mjs";
// milestone 153 / story 01 — FF-15301: a mixed ledger (raw, classification, recall) keeps the raw
// denominator, and every ledger reader is classified; replay cannot double-count (ADR-001).
import { archTests as acdRecallLedgerConsumersTests } from "./acd-recall-ledger-consumers.test.mjs";
// milestone 153 / story 02 — FF-15302 (see the import note).
import { archTests as acdMemoryRecurrenceCalibrationTests } from "./acd-memory-recurrence-calibration.test.mjs";
// milestone 157 / story 01 — FF-15701: both backends derive identical episodic identities from the
// existing sources, every primary and stall locator resolves (and none leaves the work tree), and
// rebuilding changes no source (ADR-001, ADR-002).
import { archTests as acdEpisodicSourceProvenanceTests } from "./acd-episodic-source-provenance.test.mjs";
// milestone 159 / story 01 — FF-15901..FF-15903: the opt-in auto-memory source makes no read while
// disabled, resolves only inside its selected root and never reaches extraction or the mesh; each
// control runs its required red probe (ADR-001, ADR-003).
import { archTests as acdAutoMemorySourceTests } from "./acd-auto-memory-source.test.mjs";
// milestone 180 / story 01 — FF-18001: only memory-config.mjs reads the memory node's keys, and it
// imports no index, backend or transport; the selection keeps its single read (ADR-001).
import { archTests as acdMemoryConfigOneReaderTests } from "./acd-memory-config-one-reader.test.mjs";
// milestone 180 / story 01 — FF-18002: the schema's memory vocabularies are the code's, the
// never-shared rule is stated, and no key configures egress (ADR-002..005).
import { archTests as acdMemoryNodeSchemaTests } from "./acd-memory-node-schema.test.mjs";
// milestone 201 / story 00 — FF-20101: the recall pick has one home, and no ranker, port or backend
// knows it (ADR-002 §1, §2, §6).
import { archTests as acdRecallPickSingleHomeTests } from "./acd-recall-pick-single-home.test.mjs";
// milestone 201 / story 00 — FF-20102: knowledge starts no model; the pick reaches a process only
// through the capability core injects (ADR-002 §3).
import { archTests as acdRecallPickIsInjectedTests } from "./acd-recall-pick-is-injected.test.mjs";
// milestone 201 / story 01 — FF-20103: the pick's launch has one builder, never --bare and never a
// permission bypass, in a temp directory with the environment scrubbed (ADR-004 §2–§4).
import { archTests as acdRecallPickLaunchTests } from "./acd-recall-pick-launch.test.mjs";

import { archTests as lessonSourceTests } from "./acd-lesson-source.test.mjs";

export const tests = [
  ...lessonSourceTests,
  ...acdAnchorTaxonomyAdditiveTests,
  ...acdAnchorGroundingSeedTests,
  ...acdAnchorFreshnessDeclaredTests,
  ...acdMemoryBackendSelectionTests,
  ...acdMemoryDerivedIndexTests,
  ...acdMemoryAofDigestTests,
  ...acdMemoryIndexLocationTests,
  ...acdMemoryRankingTests,
  ...acdMemoryBackendInterfaceTests,
  ...acdMemoryRecallContractTests,
  ...acdImportArtifactShapeTests,
  ...acdImportReadOnlySourceTests,
  ...acdImportIndexerExtendsScanTests,
  ...acdImportNoGraphifySpawnTests,
  ...acdImportNotAWorkItemTests,
  ...acdImportDerivedIndexTests,
  ...acdImportDigestRecallableTests,
  ...acdMemoryIndexNeverOnMeshTests,
  // milestone 124 / story 02 — FF-12405 (see the import note).
  ...acdLearningEdgeReachesEveryCutTests,
  // milestone 148 / story 01 — FF-14801 (see the import note).
  ...acdMemoryRetrievalEvalTests,
  // milestone 148 / story 05 — FF-14803 (see the import note).
  ...acdMemoryLayerMapTotalTests,
  // milestone 153 / story 01 — FF-15301 (see the import note).
  ...acdRecallLedgerConsumersTests,
  // milestone 153 / story 02 — FF-15302 (see the import note).
  ...acdMemoryRecurrenceCalibrationTests,
  // milestone 157 / story 01 — FF-15701 (see the import note).
  ...acdEpisodicSourceProvenanceTests,
  // milestone 159 / story 01 — FF-15901..FF-15903 (see the import note).
  ...acdAutoMemorySourceTests,
  // milestone 178 / story 02 — FF-17802 (see the import note).
  ...acdAssetsSpellAofMemoryTests,
  // milestone 178 / story 03 — FF-17803 (see the import note).
  ...acdRecordOriginResolvesTests,
  // milestone 179 / story 01 — FF-17901 (see the import note).
  ...acdKnowledgeEnginePortTests,
  // milestone 180 / story 01 — FF-18001 and FF-18002 (see the import notes).
  ...acdMemoryConfigOneReaderTests,
  ...acdMemoryNodeSchemaTests,
  // milestone 201 / story 00 — FF-20101 and FF-20102 (see the import notes).
  ...acdRecallPickSingleHomeTests,
  ...acdRecallPickIsInjectedTests,
  // milestone 201 / story 01 — FF-20103 (see the import note).
  ...acdRecallPickLaunchTests,
];
