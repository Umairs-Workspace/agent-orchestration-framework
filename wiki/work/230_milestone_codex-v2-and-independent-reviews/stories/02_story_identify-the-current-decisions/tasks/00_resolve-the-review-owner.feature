@cli @work @work-stream
Feature: Share a review across the stories it covers

  Rule: R1 · Review evidence belongs to the item that owns the decisions
    @executable
    Scenario: E1 · Siblings share one milestone revision
      Given milestone 7 has ADR-001 and D1 and a clean decision review covering both
      When I check review eligibility for 7, 7/2 and 7/3
      Then each identifies owner 7 and the same revision with both members
      And the one review satisfies all three checks

    @executable
    Scenario: E2 · A standalone story owns its review
      Given standalone story 8 has the same ADR-001 and D1 text as milestone 7
      When I check story 8 against milestone 7's clean decision review
      Then the owner is 8 and its revision differs from 7's
      And only evidence for 8's own revision can cover it

    @executable
    Scenario: E3 · An owner with no decisions needs no review
      Given milestone 9 has never had a decision or a reviewed member
      When I check eligibility for its first story
      Then there are no members and no review is owed

    @executable
    Scenario Outline: Only evidence for this owner's decision revision counts
      Given review is enabled for <item> with <members>
      When I compare <evidence> with the current choices
      Then the eligibility result is <result>

      Examples:
        | item             | members      | evidence                         | result            |
        | milestone 7      | ADR-001 only | a clean code review              | review outstanding |
        | story 7/2        | parent D1    | a clean security review          | review outstanding |
        | standalone 8     | D1 only      | a clean review of 8's current D1 | covered            |
        | standalone 8     | D1 only      | a skip for 8's previous revision | review outstanding |
        | standalone 8     | D1 only      | a reasoned skip for this revision | waiver only        |
        | chore 10         | none         | no evidence                      | exempt             |
        | spike 11         | none         | no evidence                      | exempt             |
