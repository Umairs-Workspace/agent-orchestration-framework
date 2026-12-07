---
doc: retrospective
promotionFrom: 1
---
# 219 · Linear work store — retrospective

## R1 · The recorded workspace passed what live Linear refused, six times

**Kind:** mistake (recurring) · **Area:** process (testing) · **Stage:** verify · **Owner:** product-owner · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** every story was green over the recorded workspace, and live Linear then found F-02, F-04, F-05, F-08, F-09 and F-12. These were a create that ignores `sortOrder`, a filter argument that does not exist, a page priced at the query limit, Markdown restyled on storage, a task form the recording never used, and a write that never left. Each was a separate round of sign-off, blocker and fix with the operator.
- **Why:** the live runs were scheduled last, after every story was built, and run one by one as the operator found time. Each defect could only surface after the one before it was fixed.
- **Lesson:** for a milestone that adds a provider, run one end-to-end live pass early, in a scratch project the verifier drives itself, before the stories are called built. Make the fake refuse and price what the provider does as each difference is found.
- **Refs:** VERIFICATION F-02, F-04, F-05, F-08, F-09, F-12; 219/01/R1, 219/05/R1, 219/06/R1, 219/03/R1.

## R2 · The verifier handed the operator steps it could run itself

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** product-owner · **Raised by:** operator · **Promoted to:** none

- **What happened:** after the operator's go for live work, the verifier kept asking the operator to run probes, look at Linear, and confirm the next step. The operator then asked the verifier to check for itself, and it ran E7 end to end in a scratch project and the browser. That run found F-12.
- **Why:** an early refusal by the permission classifier was read as a reason to hand over every later live step.
- **Lesson:** once the go is given, run every live step that does not need the operator's own hands, and hand over only a restart, a `@uat` sign-off or a step that was actually refused.
- **Refs:** VERIFICATION "219/03 E7, live on VoiceVox".

## R3 · The gate was red on controls the stories never ran

**Kind:** mistake (recurring) · **Area:** process (testing) · **Stage:** verify · **Owner:** product-owner · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** the pre-gate sweep covered `test/arch` and fixed four reds. The gate then took 85 minutes and was red on two more: the `aof work ui` rename pin, which needed the new `board pull` and `push`, and the site builder's closure pin, which needed the new lazy import. The operator stopped a second run, and 219 was accepted on an override.
- **Why:** the sweep did not include the usage-text and bundle suites, though 219 added verbs and an import. 209 recorded the same miss.
- **Lesson:** 210/R1's lesson again. When verbs or imports are added, the pre-gate sweep also runs the suites that read usage text and import closures (`test/surfaces`, `test/bundle`, `test/command`).
- **Refs:** VERIFICATION "the regression gate"; REGRESSION.md row 1.
