@cli @assets @work-stream
Feature: Keep the selected method with a milestone

  Rule: R2 · The method travels with the item
    @executable
    Scenario: E4 · Claude Code can opt one backlog item into ACD
      Given a spec project uses backlog intake
      When I add the access policy milestone through Claude Code with --delivery acd
      Then its unnumbered SPEC records "acceptance-criteria"
      When I promote it
      Then the numbered record retains "acceptance-criteria" and the project remains on spec

    @executable
    Scenario: E5 · Codex can select a direct build in an ACD project
      Given the default is "acceptance-criteria"
      When I add a milestone in-stream through Codex with --delivery spec
      And I change the project default to spec and back
      Then that milestone remains on spec and its siblings retain their original methods

    @executable
    Scenario: E6 · A mistyped override creates no work
      When I request --delivery fast for a new milestone
      Then the refusal names the invalid choice and the supported methods
      And no backlog folder or stream number is allocated

    @executable
    Scenario Outline: Explicit choices have the same meaning at each intake
      Given the project default is "<default>"
      When I create a milestone by <route> with --delivery <input>
      Then the recorded delivery is "<recorded>"

      Examples:
        | route             | default             | input               | recorded            |
        | positioned insert | spec                | acceptance-criteria | acceptance-criteria |
        | immediate intake  | spec                | acd                 | acceptance-criteria |
        | backlog intake    | acceptance-criteria | spec                | spec                |

    @executable
    Scenario Outline: Invalid choices cannot silently fall back to a default
      Given <source> contains <value>
      When I <action>
      Then the error identifies the invalid delivery setting and leaves the project and work records unchanged

      Examples:
        | source                    | value                         | action                        |
        | the project configuration | the unknown method fast       | request a new milestone       |
        | a milestone SPEC          | the unknown method fast       | attempt to start it           |
        | a milestone SPEC          | two conflicting method fields | attempt to promote it         |
