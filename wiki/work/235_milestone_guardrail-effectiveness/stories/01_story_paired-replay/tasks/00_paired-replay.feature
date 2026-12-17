@cli @work @validate
Feature: Measure the effect on a failure and a legitimate comparison
  Rule: R1 · Measure the effect on a failure and a legitimate comparison
    @executable
    Scenario: E1 · Observe the check in a real runner
      Given a reviewed baseline, a failing example and legitimate client work
      When I opt into a paired replay
      Then fresh runs show whether the named check ran and caught only the failure and distinguish missing selection and unrelated failures

    @executable
    Scenario: E2 · Compare blind decisions in both runtimes
      Given a pair of unfamiliar decisions and an approved instruction
      When I opt into a guidance replay
      Then Claude and Codex each receive repeated fresh trials in both conditions without labels, expected answers or retrospective material

    @executable
    Scenario: E3 · Keep uncertainty and cost
      Given a timeout, an unchanged decision and a new obstruction
      When I read the recorded comparison
      Then each runtime shows its decisions, misses, false alarms, uncertain results and measured additional cost

    @executable
    Scenario: E4 · Freeze the benchmark
      Given an operator preview with fixed examples and criteria
      When an author changes an input before or during execution or an automated session requests a run
      Then the stale comparison cannot count as evidence of success and the project decision stays unchanged
