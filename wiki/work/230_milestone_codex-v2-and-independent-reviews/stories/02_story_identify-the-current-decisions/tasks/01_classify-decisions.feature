@cli @work @validate
Feature: Include late and historical refinement decisions

  Rule: R2 · Refinement choices count even when their stage was never recorded
    @executable
    Scenario: E4 · A choice made during formulation affects the whole milestone
      Given 7/2 has current evidence for milestone 7's D1
      When I add D2 with Stage refine to settle 7/3 Q1 during formulation
      Then 7/2 sees D2 as added and its previous evidence is stale

    @executable
    Scenario: E5 · An unmarked interactive decision still counts
      Given D3 has Settles, Decision, Evidence, Why and Taken in the shipped register format
      And Taken names only an interactive session and instant
      When I check the register without a Stage field
      Then D3 remains a valid example anchor and a review member

    @executable
    Scenario: E6 · Operational activity cannot hide a reviewed choice
      Given a clean decision review covers D1
      When I add D4 with Stage verify to rerun tests
      Then the revision stays current
      When I change D1's stage to verify without changing its choice
      Then D1 remains in scope or the comparison reports its removal and refuses coverage

    @executable
    Scenario Outline: Classify new choices by recorded stage and proven origin
      Given a complete new decision with <stage> and <origin>
      When I compare the register with the previous revision
      Then the decision is <classification>

      Examples:
        | stage             | origin                                | classification           |
        | Stage refine      | an interactive session                | included                 |
        | Stage build       | a build choosing a local test command | excluded                 |
        | Stage verify      | a verifier selecting a test fixture   | excluded                 |
        | no Stage          | a recorded refine run                 | included                 |
        | no Stage          | a recorded build run                  | excluded                 |
        | no Stage          | a historical continue run             | excluded                 |
        | no Stage          | a recorded verify run                 | excluded                 |
        | no Stage          | an unresolved run ID                  | included                 |
        | Stage deploy      | an interactive session                | invalid                  |

    @executable
    Scenario: Doctor still diagnoses broken decisions by ID
      Given the register has two complete D1 entries and D2 lacks Why
      When I run work doctor for the owner
      Then decision-duplicate names D1 and decision-incomplete identifies D2 and Why
      And neither ID can support a decided example

    @executable
    Scenario: An operational entry cannot supersede a choice outside review
      Given reviewed D1 grants a five-loan limit
      When a build entry explicitly replaces D1 with a six-loan limit
      Then the replacement needs a superseding decision in review scope
      And adding that refinement decision makes the previous evidence stale
