@cli @assets @round-trip
Feature: Finish a small change from the installed workflow

  Rule: R1 · Both runtimes follow the recorded method
    @executable
    Scenario: E1 · Codex carries the operator's correction through acceptance
      Given a new Codex project with a spec export and an operator correction about ordering
      When I follow the installed build and verification workflow with recorded run results
      Then SPEC contains the agreed results and sign-off and STATE contains the last checkpoint
      And DECISIONS preserves the material choice and OUTCOME preserves the delivery and lesson
      And no story tree, task features, separate plan prose, verification or retrospective is required
      And the machine run records and original feedback remain available

    @executable
    Scenario: E2 · A clean Claude Code run avoids unnecessary records
      Given a spec export requiring no material judgement and no correction
      When I finish with the installed Claude Code workflow
      Then the human-facing records are SPEC, STATE and OUTCOME
      And there is no empty lesson section or mandatory retrospective session

    @executable
    Scenario: E3 · The next milestone can use scenarios
      Given a project that just delivered a spec milestone
      When I add the next milestone with --delivery acd
      Then its installed workflow calls for story breakdown, scenario checks and existing ACD sign-off
      And the completed spec milestone keeps its original documents

    @executable
    Scenario Outline: Updating a runtime keeps the selected contract
      Given a <runtime> project on prompt version <version> with both methods
      When I update and inspect the installed workflows
      Then the spec path uses direct build and evidence-based verification
      And the acceptance-criteria path retains its existing scenario instructions

      Examples:
        | runtime     | version |
        | Claude Code | 1       |
        | Claude Code | 2       |
        | Codex       | 1       |
        | Codex       | 2       |

    @bug @finding-F-07 @executable
    Scenario: Runtime receipts match the installed delivery workflow
      Given a fresh install of the current workflow
      When I compare the managed prompts and registered command descriptions with their recorded versions
      Then each installed hash and command description matches
