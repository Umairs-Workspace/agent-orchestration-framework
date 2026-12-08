@cli @assets @validate @executable
Feature: The doctor reports a practice whose role prose reaches no version 2 session
  In order that an operator who opts into version 2 is told when a practice they turned on stops reaching anyone
  the doctor's practice lane warns, at prompt version 2, about a practice on whose role prose lands only in agent briefs

  Scenario: A practice package with a brief fragment and no version 2 fragment is reported
    Given a project at prompt version 2 that renders Claude Code
    And a fixture practice "planted" that is on, whose only fragment fills the aof-architect brief
    When the doctor runs
    Then it reports "practice-brief-only" at warn
    And the message names the practice "planted", the aof-architect brief and Claude Code
    And it says a version 2 session reads no brief

  Scenario Outline: When practice-brief-only is reported
    Given a project at prompt version <version> that renders <runtimes>
    And a fixture practice "planted" that is <state>, with a brief fragment for <briefRuntimes> and <twin>
    When the doctor runs
    Then "practice-brief-only" is <reported>

    Examples:
      | version | runtimes         | state | briefRuntimes  | twin                                    | reported                                |
      | 2       | Claude Code      | on    | every runtime  | no version 2 fragment                   | reported, naming Claude Code            |
      | 2       | OpenCode         | on    | every runtime  | no version 2 fragment                   | reported, naming OpenCode               |
      | 2       | Claude, Codex    | on    | every runtime  | no version 2 fragment                   | reported, naming Claude Code only       |
      | 2       | Codex            | on    | every runtime  | no version 2 fragment                   | not reported                            |
      | 2       | Claude Code      | off   | every runtime  | no version 2 fragment                   | not reported                            |
      | 1       | Claude Code      | on    | every runtime  | no version 2 fragment                   | not reported                            |
      | 2       | Claude Code      | on    | every runtime  | a version 2 fragment for Claude Code    | not reported                            |
      | 2       | Claude, OpenCode | on    | every runtime  | a version 2 fragment for Claude Code    | reported, naming OpenCode only          |
      | 2       | OpenCode         | on    | Claude only    | no version 2 fragment                   | not reported                            |

  Scenario: The bundled practices report nothing once their twins ship
    Given a project at prompt version 2 that renders Claude Code and OpenCode
    And every bundled practice is on
    When the doctor runs
    Then no "practice-brief-only" finding is reported

  Scenario: A version 1 project's doctor output is unchanged
    Given a project at prompt version 1 with every practice on
    When the doctor runs
    Then its practice-lane findings are the ones it reported before this change

  Scenario: The lane stays pure, reading the prompt version from the project's own config
    Given the practice lane's facts are read for a project whose own config sets "version": "2"
    Then the facts carry promptVersion 2, read through promptVersionFromConfig
    And practiceRenderFindings decides from those facts alone, reading no disk
