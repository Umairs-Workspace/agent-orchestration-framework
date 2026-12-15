@ui @work @board
Feature: Tell a running spec from an empty scenario milestone

  Rule: R1 · The CLI and board agree on delivery
    @executable
    Scenario: E1 · Mixed projects show distinct next actions
      Given export 12 is building directly and policy 13 still needs breakdown
      When I inspect both milestones on the overview and through exact CLI lookup
      Then 12 shows spec and in-progress without a zero story fraction
      And 13 shows acceptance-criteria and still awaits refinement

    @executable
    Scenario: E2 · A known legacy record keeps its meaning
      Given 14 has no delivery field and the project now defaults to spec
      When I open 14 in the board and inspect it in the CLI
      Then both report acceptance-criteria without editing the milestone

    @executable
    Scenario: E3 · Unavailable remote data is distinguishable from legacy work
      Given the current remote record for 15 cannot be read
      When I open its cached row
      Then the board reports that delivery is unavailable
      And the existing freshness information remains visible

    @executable
    Scenario Outline: A known method survives a change in location
      Given an explicitly recorded spec milestone in the <location>
      When I reveal that item
      Then its method is spec and its location remains <location>

      Examples:
        | location |
        | backlog  |
        | stream   |
        | archive  |

    @bug @finding-F-05 @executable
    Scenario: A renumbered legacy milestone retains its delivery summary
      Given a legacy milestone with no decisions
      When I look it up by its new number after renumbering
      Then the exact result shows acceptance-criteria delivery and zero decisions

    @bug @finding-F-08 @executable
    Scenario: A refresh keeps the open detail current
      Given an open spec milestone with a visible decision
      When the board synchronises after escalation
      Then the same milestone shows the new delivery method without a second freshness rule
