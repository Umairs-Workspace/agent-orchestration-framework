import { maxAttemptsFromConfig } from "@aof/contracts/loop-bounds";

// Core supplies configured resolution, execution, mesh and transition services.
export function createRunRetryCommand({ resolveItemExact, requireLocalCheckout, transitionRunStart, meshNodeIdOf, lockContextFor }) {
// work:run-retry's attempt ceiling (20/ADR-003). The verb itself is composed in ./resume.mjs since 229/05.
//
// A thin WRITE wrapper over story 00's src/run-store.mjs:retryRun (the run-start.mjs
// idiom). resume-vs-fresh is a VERB distinction, not a flag: run-retry RESUMES (carries
// the prior sessionId, attempt + 1, retryOf linking the lineage); work:run-start stays
// FRESH (19/ADR-003). It resolves the target with `resolveItemExact` — NO slug fallback,
// so a typo'd/partial ref returns ref-not-found rather than retrying a run on the wrong
// item (08/ADR-003 write-isolation, exactly as run-start does). The store performs every
// filesystem write under runs/ (19/ADR-002) and is the single classification authority —
// this command never re-derives the retryable/non-retryable table; it surfaces the
// store's coded rejections (not-retryable / attempts-exhausted / no-retryable-run)
// unchanged. The result is the new running run record (records carry refs, not paths).
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   milestone 20 — autonomous-run-resilience (story 01: resilience-commands — work:run-retry
//   registers into the SAME core; ADR-003). A thin WRITE wrapper over story 00's retryRun:
//   it RESUMES a retryable failed run's lineage (carries the prior sessionId, attempt + 1,
//   retryOf), the resume-vs-fresh verb distinction (run-start stays fresh). Additive (the
//   m09–m19 door); it takes the precedented BOARD_DEFERRED carve-out (board = m21) but
//   inherits the generic command-cli bijection (08/ADR-004).
// m43 / ADR-003 — the item-lock context. It rides `opts.lock`, NOT `opts.workspace`
// (ADR-010/R1.3), precisely so this verb's never-published-on-mutate posture is
// byte-unchanged: a lock check must not smuggle a propagation behaviour change into
// the verb it now sits in front of.

// 53/FF-5310 and 69/FF-6901 hold the autonomous attempt ceiling to FOUR resolution
// sites, and this verb — the one that spends an attempt — is the natural home among
// them. A module that merely needs to READ the ceiling imports this rather than
// spelling `work.loop.maxAttempts` again: supplying a default is what makes a
// module a resolver, so a fifth spelling is a fifth home for the bound however
// read-only its intent (57/F-57-M-1, where `work:counters` did exactly that).
//
// This function IS this module's recorded resolver site. The literal 3 stays here, in
// the statement the language says the read belongs to, which is the shape `FF-5310`
// checks per admitted reader.
function resolveAttemptCeiling(config) {
  return maxAttemptsFromConfig(config) ?? 3;
}

// 229/05 (ADR-006) — the `work:run-retry` descriptor moved to `./resume.mjs`, where the run sweep it absorbed already
// lived: one descriptor, two faces (the sweep with no ref, the lineage with one). This module stays the attempt
// ceiling's resolver site (FF-5310, FF-6901).
return { resolveAttemptCeiling };
}
