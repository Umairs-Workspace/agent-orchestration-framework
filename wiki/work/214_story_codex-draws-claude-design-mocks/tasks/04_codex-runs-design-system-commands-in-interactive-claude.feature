@executable @cli @adapter @design
Feature: The Codex design-system command calls Claude Code interactively

  Rule: R5 · Codex launches the matching design-system command in interactive Claude Code

    Scenario: E13 · requesting mocks in Codex starts the Claude command
      Given milestone 12 is eligible for mocks and the project has both AOF runtime assets
      When the operator enters "$aof-design-system mocks 12" in Codex
      Then Codex starts claude in the project root with an interactive terminal
      And passes "/aof:design-system mocks 12" as its initial prompt
      And the launch arguments contain neither "-p" nor "--print"

    Scenario Outline: E14 · extract can set up the project's first design system
      Given the project has both AOF runtime assets and no configured design system
      When the operator enters the Codex command <request>
      Then Codex starts interactive Claude Code in the project root with the initial prompt <prompt>

      Examples:
        | request                                           | prompt                                            |
        | $aof-design-system extract                        | /aof:design-system extract                        |
        | $aof-design-system extract "Brand Mocks" mobile   | /aof:design-system extract "Brand Mocks" mobile   |

    Scenario: E15 · Codex relays operator decisions through the same Claude session
      Given the operator started the command in Codex and Claude is awaiting a decision
      When Claude presents the question in its terminal
      Then Codex presents the question to the operator and waits for an answer
      When the operator replies in Codex
      Then Codex sends the answer to the same Claude session
      And reports the outcome or the failed step in the original Codex conversation
