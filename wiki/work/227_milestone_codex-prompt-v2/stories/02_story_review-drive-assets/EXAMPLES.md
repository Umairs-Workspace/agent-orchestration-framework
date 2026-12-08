# 227/02 · Review drive assets — example map

## R1 · Review preflight checks the selected version in the checkout it will use
- E1 · A complete v2 checkout can start review after the QA TOML is removed [proposed]
- E2 · A v1 review procedure left in a v2 checkout is refused even with a valid QA TOML present [proposed]
- E3 · An unversioned checkout missing its QA TOML is refused even with v2 guides present [proposed]

## R2 · A v2 review uses the review phase’s settings and the captured change
- E4 · With distinct review and QA pins, a v2 review starts a fresh thread with the review pin and the v2 instructions [proposed]
- E5 · A clean report carrying the captured build, change and review identities is accepted for that change [proposed]

## R3 · An incomplete review cannot clear the build
- E6 · A clean report for an earlier change yields an incomplete review for the current build [proposed]
- E7 · A matching clean report accompanied by an edit to production code also yields an incomplete review [proposed]

## Questions

<!-- ADR-004 settles version selection and preflight. The existing protocol defines report settlement.
-->
