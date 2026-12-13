@cli @work @work-stream @executable
Feature: A benchmark runs the configured command
  In order that a benchmark gate is a measurement the project defines, not a judgement
  the loop runs work.benchmark once every story is reviewed, and exit 0 passes (229/ADR-003 §2, 229/08 Q1)

  Rule: R2 · A benchmark runs the project's configured benchmark command after every story is reviewed, and exit 0 passes

    Scenario: E4 · a benchmark that exits 0 passes and the milestone goes on
      Given ".aof/aof.config.json" sets "work.benchmark" to { "command": "node", "args": ["scripts/bench.mjs"], "timeLimitMs": 600000 }
      And a milestone whose plan holds "benchmark", with every story reviewed
      When the loop reaches the benchmark step
      Then "node scripts/bench.mjs" runs once in the project root
      And a benchmark run is recorded with the result "pass" and exit code 0
      And the milestone goes on to verify

    Scenario: E5 · a non-zero exit halts the loop
      Given the same milestone, with a benchmark command that exits 3
      When the loop reaches the benchmark step
      Then the loop halts as "benchmark-failed", naming "node scripts/bench.mjs" and exit code 3
      And the benchmark run is recorded with the result "fail"
      And verify does not run

    Scenario: E10 · a benchmark past its time limit is stopped and fails
      Given the same milestone, with a benchmark command that is still running after 600 s
      When the loop reaches the benchmark step
      Then the command is stopped
      And the loop halts as "benchmark-failed", naming the time limit of 600 s

    Scenario: E11 · a plan that needs a benchmark refuses in a project without one
      Given a milestone whose plan holds "benchmark", in a project with no "work.benchmark"
      When I run "aof work loop <milestone>"
      Then it refuses before any session starts, as "benchmark-unconfigured", naming "work.benchmark"

    Scenario Outline: a malformed benchmark setting is refused before the run starts
      Given ".aof/aof.config.json" sets "work.benchmark" to <value>
      When I run "aof work loop <milestone>" for a plan holding "benchmark"
      Then it refuses before any session starts, as "benchmark-invalid", naming <what>

      Examples:
        | value                                     | what                |
        | { "args": ["bench.mjs"] }                 | the missing command |
        | { "command": "node", "timeLimitMs": -1 }  | the time limit      |
        | "node bench.mjs"                          | the expected object |

    Scenario: the benchmark waits for every story
      Given a milestone whose plan holds "benchmark", with one of its three stories still building
      When the loop asks the plan for the milestone's next step
      Then the benchmark does not run until that story is reviewed

    Scenario: --dry-run names the benchmark command
      Given a milestone whose plan holds "benchmark", with "work.benchmark" set
      When I run "aof work loop <milestone> --dry-run"
      Then the probe lists "benchmark" with "node scripts/bench.mjs" beside it
