@cli @work @planning
Feature: A security review runs by hand through the same review verb the loop uses
  In order that a story built by hand can satisfy a required security review
  `aof work drive review` must take the security lens and, when no build is recorded, the commit the
  story's change started from

  Rule: R1 · A hand review records the security lens on the story's change

    @executable
    Scenario: E1 · a security review by hand judges the change since a commit
      Given story 03/01 has no recorded build, and src/app.mjs changed since HEAD
      When the operator runs `aof work drive review 03/01 --lens security --since HEAD`
      Then the review session is told the security lens and the change to src/app.mjs
      And the review run records lens security, no build run, and a change starting at HEAD's commit

  Rule: R2 · The flags are a review's, and each is checked before any run

    @executable
    Scenario Outline: A flag the review cannot honour is refused before any run is minted
      When the operator runs <command>
      Then it is refused <code>, and no run is recorded and no session starts

      Examples:
        | command                                                          | code                       |
        | `aof work drive verify 03/01 --lens security`                    | drive-review-only          |
        | `aof work drive review 03/01 --lens style`                       | drive-review-lens-unknown  |
        | `aof work drive review 03/01 --lens security --since nowhere`    | drive-review-since-unknown |
