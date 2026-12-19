---
doc: state
---
# 240 · Start the harness

## Workforce trial · 18 December 2026

The existing harness warning surfaced one outstanding check. Review also found two absent Claude deliveries which were missing from the initial inventory. The updated command now reports both. The operator authorised a separate repair and named verification. History review and operator acceptance remain open.

## Progress

AOF promoted the existing draft from the backlog. Original base `42b07d15162afaea8328ff8f8104cc98dc4acfe0`. The earlier prototype is input to the build. The setup build passed 198 named checks. AOF accepted project setup. History review passed 202 checks and awaits operator sign-off on 240/02 E4. Both independent security reviews finished clean. Full regression is due at milestone acceptance. AOF reported decision review off. The diagram-design generator is unavailable. [Operator trial](../../init-harness.md) and [integrated UAT](../backlog/uat_self-evolving-harness/SESSION.md) remain separate.

## Native command follow-up

The operator chose a dedicated project command and required an existing-harness warning. The current entry points are `/aof:build-harness` and `$aof-build-harness`. The prior counts and review verdicts above cover the earlier implementation. The native command and its automated checks are recorded separately in VERIFICATION.md. Operator acceptance remains open.

## Notes & decisions in flight

Security applies because setup writes files and history is untrusted. See SECURITY.md.
Compliance applies because conversation text can contain personal information. See COMPLIANCE.md.
Graphify is unavailable in this checkout. Inspected source and the shared CLI and test dependencies directly.

## Feedback (for retro)

The prototype used a spec acceptance list despite acceptance-criteria delivery. Preserve the outcomes in the story contracts. The earlier workspace audit found a stale entry for the unchanged Git call in work-loop on the original base. Keep concurrent work out of this change.

## Verification

- [x] Verify safe bootstrap, preservation and conflict handling.
- [x] Verify scoped review, evidence and usable suggestions.
- [ ] Operator trials their chosen project and evaluates a fresh decision.
