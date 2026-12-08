# Compliance lens

A milestone's `COMPLIANCE.md` answers one question: "Which obligations (GDPR, ISO 27001, …) bind us,
and where is each evidenced?" — the obligation map.

## When this lens applies

**It applies only when the work handles regulated or personal data: PII, payments, tenant data
crossing a boundary.** At refine's Decide step, ask whether it does. If it does, write or update
`COMPLIANCE.md` from `.aof/templates/work/milestone/COMPLIANCE.md` and add the compliance review to
the item's review lenses. If it does not, write nothing: the absence of `COMPLIANCE.md` IS the
decision that the lens does not apply.

## Rules

- **Reference, never restate.** Map each obligation to the control that satisfies it — usually a security fitness function, an ADR, or a `@manual` evidence row in `VERIFICATION.md`. `COMPLIANCE.md` is a map, not a copy of any implementation, and not a fourth verification surface.
- Compliance evidence is **mostly `@manual`** (a documented procedure + result in `VERIFICATION.md`) plus a few fitness functions (e.g. "PII encrypted at rest"). Cite the obligation (article/clause) and the control; never restate the control's logic.
- The lens REPORTS and MAPS; it does not implement, fix, or edit code or tests, so it stays an
  independent judge. A gap is routed to the decision or the build with the `@finding-<id>` the
  register's writer allocates.

## What the lens returns

A written or updated `COMPLIANCE.md`, or a compliance-review verdict — each obligation evidenced, or
gaps naming the obligation and the missing control, typed and given a severity for triage. It
reports against `reporting-bar.md`, beside this file.
