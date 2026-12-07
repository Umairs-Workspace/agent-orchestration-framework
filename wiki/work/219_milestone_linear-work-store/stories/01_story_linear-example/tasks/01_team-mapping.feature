@cli @work @board @adapter
Feature: The Linear definition maps the stream onto one team, and the team is checked before any write
  Rule: R2 · The definition maps the stream onto one team, and the adapter checks the team before any write
    @executable
    Scenario: E5 · A milestone becomes a project and its story an issue in that project
      Given milestone 17 "Checkout" is in progress and its story 17/02 "Pay by card" is not started
      When both are published to team ENG
      Then 17 is project "17 · Checkout" in team ENG with status In Progress and label AOF type/milestone
      And 17/02 is issue "17/02 · Pay by card" in project 17, in workflow state Todo, with label AOF type/story

    @executable
    Scenario: E6 · A missing workflow state is named before anything is written
      Given team ENG has no Blocked workflow state
      When the adapter is asked to apply its first change
      Then the change is refused with linear-board-mapping naming the missing Blocked state for issues
      And no create or update reaches Linear

    @executable
    Scenario: E7 · A backlog item is a backlog project with no order
      Given backlog item dark-mode is not started
      When it is published
      Then it is a project in the Backlog status with no sort order
      And it reads back as a backlog item with no number

    @executable
    Scenario: E8 · A title without its ref prefix is reported as faulted
      Given issue 17/02 is linked and a teammate removes "17/02 · " from its title
      When the adapter reads the team's items
      Then that issue is reported faulted with a missing ref, naming its Linear ID

    @executable
    Scenario Outline: Each AOF item type has one place on the team
      Given a <type> <ref>
      When it is published
      Then it is a Linear <entity> labelled AOF type/<type><parent>

      Examples:
        | type      | ref     | entity  | parent                          |
        | milestone | 17      | project |                                 |
        | chore     | 21      | project |                                 |
        | spike     | 22      | project |                                 |
        | uat       | 23      | project |                                 |
        | prototype | 24      | project |                                 |
        | story     | 25      | project | , as a standalone story         |
        | story     | 17/02   | issue   | , in project 17                 |

    @executable
    Scenario Outline: The team is checked for everything the mapping names
      Given team ENG lacks <missing>
      When the adapter is asked to apply its first change
      Then the change is refused with linear-board-mapping naming <missing>, and nothing is written

      Examples:
        | missing                                   |
        | the Blocked workflow state                |
        | the In Review workflow state              |
        | the In Review project status              |
        | the label group AOF type                  |
        | the label AOF type/spike                  |

    @executable
    Scenario Outline: Status maps per entity and reads back unchanged
      Given a <type> in status <status>
      When it is published and read back
      Then Linear shows <linear> and the read answers <status>

      Examples:
        | type      | status      | linear                  |
        | milestone | not-started | project status Planned  |
        | milestone | blocked     | project status Blocked  |
        | milestone | done        | project status Completed |
        | prototype | paused      | project status Paused   |
        | prototype | abandoned   | project status Canceled |
        | story     | in-review   | workflow state In Review |
        | story     | done        | workflow state Done     |
