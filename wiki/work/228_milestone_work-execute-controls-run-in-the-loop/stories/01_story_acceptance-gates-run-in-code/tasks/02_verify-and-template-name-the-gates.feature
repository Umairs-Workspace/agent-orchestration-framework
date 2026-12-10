@docs @assets @distribution @executable
Feature: The verify procedure and the VERIFICATION template describe the gates the move enforces
  In order that the agent and the human write a sign-off the status verb can read (ADR-002 §1, §2)
  the installed procedure and template must state the gates and pin the sign-off form

  Rule: R4 · The verify prompt and the VERIFICATION template describe the gates the move enforces
    Scenario Outline: E12 · every installed verify procedure names the gates the move runs
      Given a repository installed with <installation>
      When I read its installed verify procedure
      Then it says the move to "done" refuses a story with an unsigned "@uat" task, with "uat-unsigned"
      And it says a milestone's move to "done" runs the milestone's scoped audit and refuses on "audit-red"
      And it gives the sign-off form "<story ref> task <NN> — <title>: PASS"
      And it gives no step that runs "aof work audit" by hand before the move

      Examples:
        | installation                   |
        | Claude Code at prompt version 1 |
        | Claude Code at prompt version 2 |
        | Codex at prompt version 1       |
        | Codex at prompt version 2       |
        | OpenCode at prompt version 1    |
        | OpenCode at prompt version 2    |

    Scenario: E13 · the installed VERIFICATION template carries the sign-off block
      Given a repository after "aof work update"
      When I read its installed milestone VERIFICATION template
      Then it has a "## User sign-off" section
      And that section shows one bullet in the form "- **<story ref> task <NN> — <title>: PASS** (<who>, <date>)"

    Scenario: a sign-off written from the template's form is read as a sign-off
      Given a story whose task 01 holds a "@uat" scenario
      And its sign-off bullet is written in the template's form with "PASS"
      When I accept the story with "aof work status <story> done"
      Then the story is "done"
