@cli @work @work-stream @executable
Feature: A joint gate holds the set
  In order that items that must ship together are accepted together or not at all
  a joint gate is one operator approval over named members, after all are built and reviewed and before any is verified or accepted (229/ADR-004 §5, ADR-005 §3, 229/04 Q2)

  Rule: R4 · A joint gate is the operator's approval of the whole set, after every member is built and reviewed and before any is accepted

    Scenario: E15 · --joint-gate puts a gate node over the range's members
      When I run "aof work assess 228-229 --joint-gate --dry-run --json"
      Then the range plan holds a gate node over 228 and 229 with the reason "requested with --joint-gate"
      And the gate comes after both items' build and review, and before either's verify

    Scenario: E13 · one ask covers the set, and no member is verified before it
      Given milestones 228 and 229 started under a joint gate, both built and reviewed
      When the range reaches the gate
      Then the loop posts one ask, "Approve 228 and 229 together?", and parks
      And no verify session starts on 228 or 229

    Scenario: approval releases every member to verify
      Given the range is parked on that joint gate
      When the operator answers Approve
      Then the approval is recorded on the range, and 228 and 229 each go on to verify

    Scenario: E16 · Reject accepts neither member
      Given the range is parked on that joint gate
      When the operator answers Reject
      Then the range halts as "approval-refused", naming 228 and 229
      And neither is verified

    Scenario: E17 · acceptance refuses a member while its joint gate is unanswered
      Given milestones 228 and 229 under a joint gate that is unanswered
      When I run "aof work status 229 done"
      Then it refuses with "plan-step-missing", naming the joint gate and range "228-229"

    Scenario: the model may add a joint gate, with its reason
      Given an additions file adding a joint gate over 228 and 229 with the reason "the API and its client must release together"
      When I run "aof work assess 228-229 --add <file>"
      Then the range plan holds that gate node with "source": "model" and that reason

    Scenario: --autonomous does not settle a joint gate
      Given the range was started with "--autonomous"
      When the range reaches the joint gate
      Then the ask is posted to the operator, and no session decides it
