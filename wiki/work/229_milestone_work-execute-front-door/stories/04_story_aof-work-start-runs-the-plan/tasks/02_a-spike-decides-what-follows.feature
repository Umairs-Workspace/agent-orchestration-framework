@cli @work @work-stream @executable
Feature: A spike decides what follows
  In order that a spike's answer, not a schedule, decides whether the work it de-risks is built
  a decision node after a spike asks the operator Go or No-go, or under --autonomous is decided from the Finding and recorded (229/ADR-005 §3, 229/04 Q1)

  Background:
    Given spike 226 and milestone 227, which depends on 226, started together as range 226-227
    And 226's SPIKE.md records its Finding

  Rule: R3 · After a spike, a decision settles whether the items that depend on it are built

    Scenario: E11 · the operator is asked, and Go builds the dependent item
      When 226 is done
      Then the loop asks "Build 227 after spike 226?" with 226's Finding and the options Go and No-go
      And 227 does not start until it is answered
      When the operator answers Go
      Then 227's loop runs

    Scenario: E12 · No-go leaves the dependent item unstarted, with the decision recorded
      Given the loop is asking about 227
      When the operator answers No-go
      Then 227's status is still "not-started", and no session runs on it
      And the range's record holds the decision, who made it, and when
      And the run's account names 227 as not built, because of the decision on 226

    Scenario: E14 · under --autonomous, a fresh session decides from the Finding
      Given the range was started with "--autonomous"
      When 226 is done
      Then no ask is posted
      And a fresh session reads 226's Finding and decides
      And 227's DECISIONS.md holds the decision, with 226's Finding as its evidence
      And the range follows that decision

    Scenario: a spike in a range is assessed with a decision node
      When I run "aof work assess 226-227 --dry-run --json"
      Then the range plan holds a decision node after 226, gating 227, with the reason "227 depends on spike 226"

    Scenario: a spike with no dependent in the range gets no decision node
      Given spike 226 started alone
      When I run "aof work assess 226 --dry-run --json"
      Then the plan holds no decision node

    Scenario: a spike that ends without a Finding halts rather than deciding blind
      Given 226 is done and its SPIKE.md records no Finding
      When the decision node is reached
      Then the range halts as "decision-without-finding", naming 226
