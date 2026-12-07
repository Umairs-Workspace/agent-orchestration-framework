@executable @cli @work @work-stream
Feature: Consult through the route owned by the runtime pair

  Rule: R2 · Consult through the route owned by the runtime pair

    Scenario: E4 · Use native advice in a Claude session
      Given a Claude parent has a configured Claude advisor
      When the parent invokes the advice verb
      Then the verb directs it to the session's native advisor and starts zero children

    Scenario: E5 · Return Claude's structured answer
      Given a Codex parent selects a Claude advisor and submits one brief
      When Claude returns an envelope with a summary string and structured_output of kind check
      Then the parent receives the structured advice, requested model, effort and elapsed time

    Scenario: E6 · Preserve the two Codex one-shot routes
      Given a Claude parent and a Codex parent each select a Codex advisor
      When each submits one brief
      Then each gets one ephemeral Codex child and the same typed result contract

    Scenario Outline: Accept each answer kind
      Given an isolated <runtime> child returns valid advice of kind <kind>
      When the parent reads the answer
      Then the result identifies <kind> and its advice

      Examples:
        | runtime | kind |
        | Claude | supported |
        | Claude | operator |
        | Codex | supported |
        | Codex | check |
        | Codex | operator |
