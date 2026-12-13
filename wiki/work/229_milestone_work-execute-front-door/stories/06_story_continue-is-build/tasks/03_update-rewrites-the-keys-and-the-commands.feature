@cli @assets @distribution @executable
Feature: aof work update rewrites the keys and the commands
  In order that no repository in the fleet needs a manual step to adopt the rename
  aof work update rewrites each renamed config key and re-renders the commands, keeping what a person edited (229/ADR-007 §4)

  Rule: R4 · `aof work update` rewrites the renamed keys and the commands, keeping what a person edited

    Scenario: E13 · a renamed key is rewritten and named
      Given a consumer repository whose config sets "work.agents.session.effort.continue" to "high"
      When I run "aof work update"
      Then the config sets "work.agents.session.effort.build" to "high"
      And it holds no "work.agents.session.effort.continue"
      And the update names the rewrite from the old key to the new

    Scenario: E14 · when both spellings are present, the new one wins
      Given a consumer config setting "work.agents.session.effort.continue" to "low" and "work.agents.session.effort.build" to "high"
      When I run "aof work update"
      Then "work.agents.session.effort.build" is "high"
      And the old key is removed and named, with its discarded value "low"

    Scenario: E15 · the commands are re-rendered, and an edited copy is kept
      Given a consumer repository rendered by the previous aof, with ".claude/commands/aof/continue.md" edited by hand
      When I run "aof work update"
      Then "/aof:build" is installed for every runtime the repository renders
      And the generated "continue" files are removed, except ".claude/commands/aof/continue.md"
      And the update names ".claude/commands/aof/continue.md" as kept

    Scenario: E16 · a dry run shows the rewrite and writes nothing
      Given the consumer repository of E13
      When I run "aof work update --dry-run"
      Then it lists the key rewrite and the command files it would remove and install
      And the config and every rendered file are unchanged

    Scenario Outline: every renamed key is rewritten
      Given a consumer config setting "<old>"
      When I run "aof work update"
      Then it sets "<new>" to the same value, and "<old>" is gone

      Examples:
        | old                                 | new                              |
        | work.agents.session.models.continue | work.agents.session.models.build |
        | work.loop.agents.continue.mode      | work.loop.agents.build.mode      |
        | work.loop.runtimes.continue         | work.loop.runtimes.build         |

    Scenario: a repository with no renamed key is left as it was
      Given a consumer config with no key naming "continue"
      When I run "aof work update"
      Then the config is byte-identical to before, and the update names no key rewrite
