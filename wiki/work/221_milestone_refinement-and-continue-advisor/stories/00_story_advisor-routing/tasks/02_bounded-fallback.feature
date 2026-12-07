@executable @cli @work @work-stream
Feature: Keep consultation bounded and optional

  Rule: R3 · Keep consultation bounded and optional

    Scenario: E7 · Suppress nested consultation
      Given a Claude advisor one-shot starts with parent session markers in the supplied environment
      When the fixture inspects child environment and argv
      Then the child lacks parent identity and has the advisor guard, native advisor disabled, no tools or persisted session, a schema and the selected effort

    Scenario: E8 · Keep native diagnostics private
      Given the Claude process fails sign-in and echoes part of the brief
      When the parent receives the result
      Then it receives a failure outcome without that diagnostic or a second launch

    Scenario: E9 · Skip disabled and unknown callers
      Given no advisor is configured in an identified parent, or the caller is an unrecognized shell or guarded child
      When the caller checks availability
      Then it receives disabled or ignored respectively and no process starts

    Scenario Outline: Bound each failure
      Given a one-shot receives <condition>
      When the parent requests advice
      Then the outcome is <result>

      Examples:
        | condition | result |
        | input over 32 KiB | invalid input before model launch |
        | stdout over 64 KiB | unreadable |
        | deadline expires | timeout and child tree terminated |
        | invalid kind or blank advice | unreadable |
        | Claude summary without structured_output | unreadable |
