@cli @adapter @validate @executable
Feature: Project validation identifies a Claude alias selected for a Codex tier

  Rule: R2 · Incompatible aliases are omitted and diagnosed against their tier
    Scenario: E3 · A haiku standard pin is omitted and reported at the offending key
      Given a v2 project with work.agents.runtimes.codex.models.aof-helper-standard set to "haiku"
      When I inspect the project validation result and render its Codex assets
      Then a diagnostic identifies "work.agents.runtimes.codex.models.aof-helper-standard" and the incompatible selection
      And the installed standard helper contains no model assignment

    Scenario: E4 · An invalid standard pin leaves a valid light pin intact
      Given the v2 Codex light tier is pinned to the advertised "gpt-6.2-sol" and the standard tier to "sonnet"
      When I validate the project and inspect the two rendered TOMLs
      Then the incompatible-model diagnostic identifies the standard tier alone
      And the light TOML selects "gpt-6.2-sol" and the standard TOML inherits

    Scenario Outline: Known Claude-family aliases cannot become a Codex model assignment
      Given version 2 with <alias> explicitly selected at work.agents.runtimes.codex.models.<tier>
      When I validate and render the project
      Then the incompatible selection is reported against <tier> and its Codex config key
      And its TOML contains no model assignment

      Examples:
        | tier                | alias |
        | aof-helper-light    | opus  |
        | aof-helper-light    | fable |
        | aof-helper-standard | haiku |

    Scenario: Version 1 keeps its existing model validation and agent inventory
      Given a v1 project with a light helper key in the legacy role model map
      When I validate the project and render its Codex assets
      Then the existing unknown-role diagnostic identifies that key
      And the v1 agent inventory contains neither build helper
