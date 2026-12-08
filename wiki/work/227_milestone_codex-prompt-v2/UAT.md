---
doc: uat
---
# 227 · Live Codex verification

These two checks are agent-run `@manual` scenarios. Record the results in VERIFICATION.md during verification. The user’s review-policy decision is already recorded in ADR-002.

## Live checks

- [ ] **Observe the driven spawn tool.** Use a disposable v2 project with a native Codex model available to the account and a distinct supported light-tier pin. Install the assets. Start a contracted fixture story through the normal AOF Codex drive with orchestration permitted. Have the turn report just its runtime version, session identity and the offered helper tool’s name, named-agent selector and optional model field. If named selection is available, request the installed light tier by name, omit a per-call model and record the observed selected tier and any model identity the runtime exposes. If the launcher or field is absent, record that observation. If the schema cannot be inspected, leave the capability check unverified. Record only the relevant fields and evidence pointer.
  verifies → [227/01 · E6](stories/01_story_native-helper-models/tasks/02_verify-the-driven-spawn-surface.feature)
- [ ] **Review an installed build.** Use a disposable v2 Codex checkout with one small contracted story, a deterministic test, and code review enabled for Codex. Run its ordinary loop through review. Record the build and review thread IDs, the change ID sent for review, the settled report identity and verdict, and the result of the review tree comparison. Compare the captured build diff with the reviewed diff. An incomplete or unverifiable review leaves this check open.
  verifies → [227/02 · A live installed loop records a separate review for its captured build](stories/02_story_review-drive-assets/tasks/01_launch-and-settle-the-review.feature)
