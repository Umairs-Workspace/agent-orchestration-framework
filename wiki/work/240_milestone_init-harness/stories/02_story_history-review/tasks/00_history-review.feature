@cli @work @memory
Feature: Review previous conversations
  Rule: R1 · Learn from corrections in earlier conversations
    @executable
    Scenario: E1 · Select only relevant human turns
      Given Claude and Codex logs with unrelated, repeated, hidden and incomplete entries
      When I request a local review
      Then I see coverage and exclusions for this project without duplicated turns, raw messages or new project files

    @executable
    Scenario: E2 · Inspect one private correction
      Given an opaque reference to a relevant turn
      When I request that excerpt in the original checkout
      Then I can locate the source and distinguish the operator's words from the assistant's reply
      And the reference cannot reveal changed content or a turn from another project

    @executable
    Scenario Outline: E3 · Distinguish recurrence from disagreement and stale advice
      Given <observations> across sessions
      When I compare them with the current project
      Then I see <outcome> and no automatic policy change
      Examples:
        | observations | outcome |
        | repeated requests for the same package manager | a scoped suggestion with a counterexample |
        | requests for different package managers | an unresolved conflict |
        | a correction already reflected in the project | existing protection to check before adding another rule |
        | unrelated corrections about tests | separate leads without a claim of recurrence |

    @uat
    Scenario: E4 · Judge a proposal in the chosen project
      Given my own project and a known correction with a legitimate exception
      When I judge a suggestion, dismiss or defer another and take a selected one through review
      Then I can check whether a fresh session avoids the mistake and still allows the exception
      And only changes I approved take effect
