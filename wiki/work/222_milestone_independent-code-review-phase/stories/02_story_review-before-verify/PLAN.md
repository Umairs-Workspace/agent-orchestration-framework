# 222/02 · Require a clean independent pass before verify

## Mechanism

Once the build is green, persist the review obligation and dispatch through the phase driver. Reconcile pending, completed and fix-admitted passes by build and review identity in ordinary, wave and resumed paths. Admit fixes through the existing gate and commit the in-review transition only against a matching clean pass.

## Verification step

Use real loop and run-storage paths with controlled phase results to compare launches, records and status after each crash boundary. Apply the FF-22202 negative probe. Finally update disposable prior-version projects and perform the two live seeded-Blocker runs, recording maker, fix, review identities, selections and status history.

## Scope boundary

Milestone-wide review and replacement of continue’s inline lenses are deferred.
