# 239/03 · Check a fix with the smallest reliable test run — build plan

## Mechanism

Extend named test failure reporting and fix rounds with prerequisite probes, failure attribution and a conservative affected set. Route an unattributed failure to a concrete diagnostic.

## Verification step

Exercise both sides of the decision in a controlled fixture. One of two CLI suites needs a UI build and 38 other suites keep their results. A shared fixture widens the retry while a slow runtime or service yields a focused diagnostic.
Check the user-facing result and the actual work performed.

## Out of scope

Changing the delivery method or bypassing independent approvals.
