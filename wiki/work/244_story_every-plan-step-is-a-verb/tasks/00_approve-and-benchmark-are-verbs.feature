@cli @work @planning
Feature: An approval and a benchmark are verbs the operator runs, and the loop runs them too
  In order that no plan step needs a loop
  `aof work approve` and `aof work benchmark` must record exactly what the accept gate reads, and the
  loop must honour and run the same verbs

  Rule: R1 · `aof work approve` records the approval

    @executable
    Scenario: E1 · an approval by hand admits the milestone, and a Reject keeps it refused
      Given milestone 22's plan requires an approval before verify, and its gate is green
      When the operator runs `aof work approve 22 --reject`
      Then `aof work status 22 done` is refused `plan-step-missing`, naming the approval answered Reject
      When the operator runs `aof work approve 22 --as operator`
      Then `aof work status 22 done` moves it to done, citing that approval's run
      And the run names its own phase, approve, with no loop declaration

    @executable
    Scenario: An approval the plan does not ask for is refused, and nothing is written
      Given milestone 22's plan requires an approval before verify
      When the operator runs `aof work approve 22/05` or `aof work approve 22 --before build`
      Then each is refused `approve-not-required`

  Rule: R2 · The loop honours the verb

    @executable
    Scenario: An approval recorded before the loop asks settles the step, and the loop asks nothing
      Given milestone 03's plan requires an approval before verify, and `aof work approve 03` has run
      When the loop reaches 03's approval
      Then it asks no question, mints no approval run of its own, and runs verify

    @executable
    Scenario: `aof work approve` answers the question the loop is waiting on
      Given the loop is waiting on 03's approval
      When the operator runs `aof work approve 03`
      Then the loop's own approval run is answered Approve, and the loop runs verify

  Rule: R3 · `aof work benchmark` records the benchmark, and the loop runs it

    @executable
    Scenario: E2 · a benchmark by hand records pass or fail
      Given milestone 22's plan requires a benchmark
      When `aof work benchmark 22` runs with no `work.benchmark` set
      Then it is refused `benchmark-unconfigured`
      When it runs a benchmark that exits 3
      Then a failed benchmark is recorded and `aof work status 22 done` is refused `plan-step-missing`
      When it runs a benchmark that exits 0
      Then `aof work status 22 done` moves it to done, citing that benchmark's run

    @executable
    Scenario: The loop's benchmark is the same verb, run in the lane's tree under the loop's run
      Given milestone 03's plan requires a benchmark and `work.benchmark` is set
      When the loop reaches 03's benchmark
      Then the benchmark runs once in the project root, is recorded on a benchmark run, and a non-zero exit halts as benchmark-failed
