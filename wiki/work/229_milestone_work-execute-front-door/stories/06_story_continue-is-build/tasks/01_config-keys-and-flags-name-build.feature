@cli @work @work-stream @executable
Feature: Config keys and flags name build
  In order that a setting for the build step is spelled as the step is
  every config key and phase-qualified flag that named continue names build, and an old key refuses rather than being ignored (229/ADR-007 §1)

  Rule: R2 · Config keys and flags name `build`, and an old key is never silently ignored

    Scenario: E6 · the build effort key applies to build sessions
      Given ".aof/aof.config.json" sets "work.agents.session.effort.build" to "xhigh"
      When the loop launches a build session
      Then the session runs at effort "xhigh"

    Scenario: E7 · the phase-qualified flag is build=
      When I run "aof work loop 229 --model build=opus --dry-run"
      Then the probe shows build on "opus"
      When I run "aof work loop 229 --model continue=opus --dry-run"
      Then it refuses, naming "build" among the phases "--model" accepts

    Scenario Outline: E8 · a config still holding a renamed key refuses before any session
      Given ".aof/aof.config.json" sets "<old>"
      When I run "<command>"
      Then it refuses with "config-key-renamed", naming "<new>" and "aof work update"
      And no session starts

      Examples:
        | old                                    | new                                 | command                      |
        | work.agents.session.effort.continue    | work.agents.session.effort.build    | aof work loop 229            |
        | work.agents.session.models.continue    | work.agents.session.models.build    | aof work start 229           |
        | work.loop.agents.continue.mode         | work.loop.agents.build.mode         | aof work loop 229            |
        | work.loop.runtimes.continue            | work.loop.runtimes.build            | aof work drive build 229/03  |

    Scenario: the doctor names a renamed key as an error
      Given ".aof/aof.config.json" sets "work.agents.session.effort.continue"
      When I run "aof work doctor --json"
      Then it reports an error "config-key-renamed" naming the key and "aof work update"

    Scenario: --thinking takes build= as well
      When I run "aof work loop 229 --thinking build=high --dry-run"
      Then the probe shows build at effort "high"
      When I run "aof work loop 229 --thinking continue=high --dry-run"
      Then it refuses, naming "build" among the phases "--thinking" accepts
