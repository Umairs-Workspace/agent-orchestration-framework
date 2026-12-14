@cli @assets @distribution
Feature: Give the reviewer a decision-specific evidence standard

  Rule: R1 · Both prompt versions teach reviewers to distinguish client coupling from sound ownership
    @executable
    Scenario: E1 · A v1-only Claude project gets the complete guidance
      Given a Claude project with prompt v1 and no v2 guides
      When I run aof work update and prepare a decision review
      Then the installed guidance explains the library printing example and asks what a second client must do
      And it compares choices to the stated purpose and history beyond the immediately preceding decision
      And it asks who owns each dependency and which special cases survived generalisation
      And findings require confidence above 80 percent, a decision citation, an affected party and a concrete consequence
      And the guidance permits a clean review and distinguishes uncertain blocker questions from findings
      And it needs no additional guide to apply the bar

    @manual
    Scenario: E2 · The scheduling review connects decisions across milestones
      Given a fictional scheduling service promises schools independent onboarding
      And its earlier timetable contract lets schools supply their own display names
      When fresh reviewers examine the publication rule and then the revised approval policy
      Then each report links the earlier contract to the current decision
      And it cites a decision and explains what another school would have to do and why

    @manual
    Scenario: E3 · An unseen comparison distinguishes coupling from client ownership
      Given two unfamiliar cases withheld from the installed guidance
      And one shared service owns a customer's integration details while the other leaves them with that customer
      When I present each separately to a fresh live reviewer without disclosing the expected result
      Then the first review cites the choice, its affected consumer and the consequence for the stated goal
      And the second review accepts client ownership without manufacturing a finding

    @executable
    Scenario Outline: Installed review guidance is checked before launching the selected runtime
      Given work update installed <version> for <runtime>
      When I request decision review with <lens>
      Then I observe <outcome>

      Examples:
        | version | runtime | lens                      | outcome                                  |
        | v1      | Codex   | original guidance         | launch with the self-contained standard  |
        | v2      | Claude  | original guidance         | launch with the same evidence standard   |
        | v2      | Codex   | original guidance         | launch with the same evidence standard   |
        | v2      | Codex   | missing guidance          | repair instruction and no launch         |
        | v1      | Claude  | incompatible guidance     | repair instruction and no launch         |
