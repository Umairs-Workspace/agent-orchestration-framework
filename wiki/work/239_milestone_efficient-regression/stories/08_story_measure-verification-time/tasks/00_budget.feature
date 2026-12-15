@cli @work @validate
Feature: Account for elapsed verification time
  Rule: R1 · Count the whole verification interval and preserve timings
    @executable
    Scenario: E1 · Concurrent partial samples
      Given 1253 existing timing samples
      When two workers add different observations
      Then both updates and all other relevant samples survive
      And stale, cold, warm, interrupted and contended measurements are distinguishable

    @executable
    Scenario: E2 · A process restart cannot reset the target
      Given a 22-minute attempt followed by a nine-minute retry
      When I inspect the decision cost including waiting and reporting
      Then the result reports an overrun and unfinished work cannot pass

    @manual
    Scenario: E3 · Measure a representative mix
      Given a declared host and fixed pure, process-heavy, native and integration cases
      When I compare two, four and eight workers
      Then I see sample counts, p50, p95, worker time, wall time, first failure and interruptions
