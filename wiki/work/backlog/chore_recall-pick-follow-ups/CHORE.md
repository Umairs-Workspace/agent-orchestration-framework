---
type: chore
number:
slug: recall-pick-follow-ups
title: "A recall pick that cannot run says why, skips Codex's sandbox, and leaves its outcome on the ledger"
status: not-started
owner: developer
created: 2026-11-30
updated: 2026-11-30
depends: []
schema: 1
aofVersion: 0.1.0
---
# A recall pick that cannot run says why, skips Codex's sandbox, and leaves its outcome on the ledger

## Intent

201's pick has held its direction on live data across five repos (2026-11-30: two opus-judged
replays of 30 continue-developer recalls each, noise 1.90 → 0.60 and 1.40 → 0.23, no strong record
lost, no empty block). Three gaps showed up in that data, none of them blocking 201's acceptance:

1. **The reason is lost.** Under Codex's sandbox `claude` answers `"Not logged in · Please run
   /login"` as the `result` of its JSON document on **stdout**, exits 1, and writes nothing to
   stderr. `packages/execution/src/model-ask.mjs` reads only stderr on a non-zero exit, so the reason
   becomes `exit code 1`, and core's memory binding then drops even that. The agent sees only
   `pick unavailable (pick-failed)`.
2. **Codex's sandbox can never pick.** Reproduced with the extension's own `codex sandbox -P
   :workspace`: seatbelt denies `com.apple.SecurityServer` / `com.apple.securityd.xpc` (the keychain
   holding `claude`'s sign-in) and outbound network, so every sandboxed pick fails in about 0.9 s.
   All 60 Codex block recalls since 2026-11-18 ran under `workspace-write`, `network_access: false`.
   The sandbox marks itself: `CODEX_SANDBOX=seatbelt` and `CODEX_SANDBOX_NETWORK_DISABLED=1`.
3. **The ledger can't tell blocks apart.** A recall row has no field saying whether its block was
   picked, degraded to the lexical top 5, or picked empty, nor how large the shortlist was (ADR-006
   §1 chose that). So an empty block can't be audited after the fact, and degraded Codex recalls are
   counted as picked ones, diluting every ledger measure of the pick.

## Definition of Done

- [ ] `askModel` reads the result document on stdout when `claude` exits non-zero, and a
      `result` marked as an error becomes the failure's `reason`; stderr's first line and
      `exit code N` remain the fallbacks
- [ ] The pick's degrade announcement names the reason, e.g.
      `[memory] pick unavailable (pick-failed: Not logged in · Please run /login) — …`, on one line
      and bounded in length
- [ ] With `CODEX_SANDBOX_NETWORK_DISABLED=1` in the environment the pick starts no process and
      the block is the lexical one, announced under its own miss code (e.g. `pick-sandboxed`) that
      says the sandbox, not the node, is why
- [ ] `aof memory status`'s `recall:` line says the pick is skipped when it runs under that sandbox
- [ ] A recorded recall carries the block's pick outcome (`picked` / its miss code) and the
      shortlist size, written by the command that made the block and not by the recalling agent;
      rows written before the field read as unknown, and readers of older rows keep working (store
      changes are backwards compatible)
- [ ] ADR-006 §1 in 201's ARCHITECTURE.md carries a dated amendment for the new field, and
      `wiki/memory.md` documents the miss codes and the field
- [ ] `scripts/memory-recall-replay.mjs` reports the ledger's recorded outcomes beside its own
      replayed ones, so a degraded recall is no longer counted as picked
- [ ] Focused suites for model-ask, the recall pick, the ledger and the replay are green, with
      `AOF_GLOBAL_HOME` isolated; FF-20101 to FF-20106 stay green
- [ ] `aof work validate` is green (no regression)

## Notes

- Evidence (2026-11-30 investigation): the replay reports were written to the session scratchpad
  and are summarised above. The sandbox repro: `codex sandbox -P :workspace --log-denials -- <the
  pick's exact claude argv>` → stdout `{"is_error":true,"result":"Not logged in · Please run /login",
  "terminal_reason":"api_error"}`, exit 1, stderr empty.
- Six Claude Code sessions showed `pick-unavailable` / `pick-timeout`: those agents had exported
  their own `PATH`, so `claude` didn't resolve. That is the intended, announced fallback and is not
  in scope.
- Getting a real pick inside Codex means approving `aof memory recall` to run outside the sandbox.
  That is the operator's policy choice, not this chore's.
- 39 of project-sijil's 41 empty continue-developer rows since the ship return picked records
  today. Empty rows were as common before 201 (41 of 92), so they are not a pick regression, but
  only item 3 makes them auditable.
