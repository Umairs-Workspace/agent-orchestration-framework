@executable @docs @assets @work-stream
Feature: Verify runs everything but `@uat`, and `@uat` stops only its own item

  WHY. A `@uat` acceptance is a human sign-off by definition, so it is always a stop, and it stops
  only the item that owns it (SPEC; STATE decision 2). Under `--autonomous`, verify runs every
  other lane, accepts every story that passes, triages and routes its findings on the record, and
  names the one `@uat` stop at its end rather than waiting part-way (ADR-004 §3; 209/05 R4).

  Background:
    Given a fixture project rendered by `aof work init` for Claude

  Rule: R3 · Verify runs everything but @uat, and @uat stops only its own item

    Scenario: E5 · a @uat story waits, and its siblings are accepted
      When the rendered verify command is read
      Then it parses "--autonomous"
      And it says that under the flag the automated and agent-run checks run as today
      And that a story holding `@uat` scenarios is not brokered to a human: it stays in-review, and its milestone is therefore not accepted
      And that every other story that passes is accepted
      And that the hand-back's one stop names each `@uat` story and its scenarios

    Scenario: E6 · a triage is a recorded decision
      When the rendered verify command is read
      Then it says that under "--autonomous" each finding is triaged and routed by the session, with each triage written as an entry in the milestone's DECISIONS.md

    Scenario: an awaiting canvas is judged against its checklist
      Given the design-system practice is on
      When the rendered verify command is read
      Then its design-system section says that under "--autonomous" a canvas awaiting approval is not put to the operator, the surface is judged against its binding checklist, and the canvas is named as still awaiting approval in the hand-back

    Scenario: without the flag, @uat is brokered as today
      When the rendered verify command is read
      Then its human-acceptance step still spawns QA to broker the `@uat` sign-off and stops for it without "--autonomous"

    Scenario Outline: the Codex rendering carries the same
      Given a fixture project rendered for <runtime>
      When <file> is read
      Then it holds verify's "--autonomous" block exactly once and no slot marker

      Examples:
        | runtime  | file                                      |
        | codex    | `.agents/skills/aof-verify/procedure.md`  |
        | opencode | `.opencode/commands/aof/verify.md`        |
