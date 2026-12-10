# Security lens

A milestone's `SECURITY.md` answers one question: "What could an attacker do, and how do we stop
them?" — the threat model, and the control that defends each threat.

## When this lens applies

**It applies only on a real attack surface: auth, secrets, tenant isolation, untrusted input,
crypto.** At refine's Decide step, ask whether the work has one. If it does, write or update
`SECURITY.md` from `.aof/templates/work/milestone/SECURITY.md` and add the security review to the
story's review lenses. If it does not, write nothing: the absence of `SECURITY.md` IS the decision
that the lens does not apply — do not manufacture ceremony.

## Rules

- **Reference, never restate.** A control lives ONCE — as a fitness function, an `@executable` scenario (attack rejected), or an ADR. `SECURITY.md` is the threat model that *points at* those controls; it is NOT a fourth verification surface. The residue a test can't encode becomes a `@manual` pen-test (developer-run) or `@uat`, recorded in `VERIFICATION.md`.
- A threat decomposes into an outcome, not prose: prefer a fitness function (invariant) or an `@executable` scenario over a paragraph; route the rest to `@manual`.
- **Security fitness functions** — the invariants the threat model implies (for example "no secret
  reaches a client bundle", "every mutation checks tenant ownership") are encoded as arch-tests under
  `test/arch` that fail CI when violated.
- The lens REVIEWS; it does not implement or fix, so it stays an independent judge of the build. It
  may write or edit security arch-tests under `test/arch`. A finding is routed to the build with
  `verifies →` and the `@finding-<id>` the register's writer allocates.

## What the lens returns

A written or updated `SECURITY.md` (plus any security fitness functions), or a security-review
verdict — threat model honoured, or violations with `file:line` and the threat each exposes, typed
and given a severity for triage. It reports against `reporting-bar.md`, beside this file.
