@cli @adapter @validate
Feature: Honour the helper settings shown to a Codex operator

  Rule: R1 · Codex v2 falls back only for a helper pinned to a Claude model
    @executable @bug @finding-R2
    Scenario: E1 · One incompatible pin leaves the other helper available
      Given a Codex v2 project pins light to haiku and standard to the advertised gpt-6.1-sol
      When I validate, install and drive a build with session model gpt-6.2-sol
      Then codex-helper-model-incompatible warns that work.agents.runtimes.codex.models.aof-helper-light inherits the session model
      And the installed light TOML omits the model and the launch uses no haiku pin
      And the standard TOML and execution record both retain gpt-6.1-sol

    @executable @bug @finding-R2
    Scenario: E2 · A solo phase can start with a Claude alias on standard
      Given standard selects sonnet in a valid solo Codex v2 installation
      When I drive refine, build, review and verify on eligible items
      Then each phase passes native model validation and starts without a helper
      And inspection names the standard key and explains inheritance

    @executable
    Scenario: E3 · An unknown native model remains an error
      Given light selects gpt-unknown and the live catalogue advertises only gpt-6.2-sol
      When I attempt a Codex v2 build
      Then unsupported-model identifies the light pin before a session starts

    @executable
    Scenario Outline: Fallback preserves native validation outside the affected tier
      Given a Codex catalogue advertising gpt-6.1-sol and gpt-6.2-sol
      When I inspect <version> with <setting> and resolve launch against that catalogue
      Then the combined diagnostics and launch result show <outcome>

      Examples:
        | version | setting                                    | outcome                                      |
        | v2      | light opus and standard haiku              | two warnings and both helpers inherit        |
        | v2      | light gpt-6.1-sol and standard sonnet      | only standard warns and inherits             |
        | v2      | light haiku and standard gpt-unknown       | light warns and standard fails validation    |
        | v2      | build session model haiku on Codex         | the session model still fails validation     |
        | v2      | no helper pins                             | no fallback warning and both inherit         |
        | v1      | QA role pinned to gpt-6.1-sol              | QA retains its native pin                    |
        | v1      | QA role pinned to haiku on Codex           | the unsupported QA pin still fails           |
