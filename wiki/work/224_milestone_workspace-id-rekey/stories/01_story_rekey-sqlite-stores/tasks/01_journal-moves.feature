@cli @work @board @executable
Feature: The journal follows the id its reactors read
  In order that an owed step acts on the canonical id and keeps collapsing with its peers
  the journal participant rewrites payloads and collapse keys and leaves event ids as history (224/ADR-007)

  Background:
    Given an isolated global home whose effects journal was written through its real writer
    And the duplicate id is "a1" and the canonical id is "c9"

  Rule: R4 · The journal follows the id that its reactors read

    Scenario: E11 · An owed event's payload and collapse key move
      Given an owed event whose payload names workspace "a1" and whose collapse key is "ws:a1"
      When the journal's rekey is applied
      Then its payload names workspace "c9" and its collapse key is "ws:c9"
      And its owed steps are still owed

    Scenario: E12 · An event id is history and stays
      Given the event "workspace-changed:a1:d1" is in the journal
      When the journal's rekey is previewed
      Then the preview lists "workspace-changed:a1:d1" as history left in place
      When the journal's rekey is applied
      Then the event "workspace-changed:a1:d1" still exists with its steps

    Scenario: E13 · Another workspace's events are untouched
      Given an event whose payload names workspace "b2"
      When the journal's rekey is applied
      Then that event is byte-for-byte unchanged

    Scenario Outline: The id is rewritten wherever the payload carries it
      Given an event whose payload is <payload>
      When the journal's rekey is applied
      Then its payload is <after>

      Examples:
        | payload                                              | after                                                |
        | {"workspaceId":"a1","digest":"d1"}                   | {"workspaceId":"c9","digest":"d1"}                   |
        | {"assignment":{"workspaceId":"a1","itemRef":"42"}}   | {"assignment":{"workspaceId":"c9","itemRef":"42"}}   |
        | {"note":"a1","workspaceId":"b2"}                     | {"note":"a1","workspaceId":"b2"}                     |

  Scenario: A newer event under the canonical id still supersedes a moved one
    Given an owed event with collapse key "ws:a1"
    When the journal's rekey is applied
    And a new event with collapse key "ws:c9" is appended
    Then the moved event's owed steps are settled as superseded
