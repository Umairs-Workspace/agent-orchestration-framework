@cli @work @validate @executable
Feature: Preflight the review installation in the checkout that will run it

  Rule: R1 · Review preflight checks the selected version in the checkout it will use
    Scenario: E1 · A complete v2 checkout can review without a QA TOML
      Given a review-enabled loop using Codex for review and a complete version 2 installation
      And the QA and judge TOMLs are absent
      When the loop preflights the review and its drive starts in that checkout
      Then the asset checks pass and the Codex review turn starts

    Scenario: E2 · A v1 attachment in the drive checkout cannot pass as v2
      Given a v2 loop preflight passed in the original checkout
      And the review checkout contains a v2 review entry, its v1 attachment and a valid QA TOML
      When the drive checks its own checkout
      Then it reports "runtime-asset-incompatible" naming the review attachment and "aof work update"
      And zero review threads start

    Scenario: E3 · An unversioned project still requires the QA role
      Given an unversioned Codex installation with v2 guides present and the QA TOML missing
      When I drive a review directly
      Then it reports "runtime-asset-missing" naming ".codex/agents/aof-qa.toml" and "aof work update"
      And no review run is minted and no review thread starts

    Scenario Outline: Missing or mismatched v2 assets identify the failed check
      Given the otherwise complete v2 installation contains a stale QA TOML
      And its <asset> is <condition>
      When <caller> preflights Codex review
      Then it reports <code> with the affected path and "aof work update"
      And it starts no review thread and creates no new review run

      Examples:
        | caller       | asset                         | condition               | code                       |
        | fresh loop   | review SKILL.md               | missing                 | runtime-asset-missing      |
        | direct drive | review procedure.md           | missing                 | runtime-asset-missing      |
        | resumed loop | continue SKILL.md             | missing                 | runtime-asset-missing      |
        | direct drive | continue procedure.md         | missing                 | runtime-asset-missing      |
        | fresh loop   | v2 shared contract            | missing                 | runtime-asset-missing      |
        | direct drive | reporting-bar.md              | missing                 | runtime-asset-missing      |
        | fresh loop   | structural-review.md          | missing                 | runtime-asset-missing      |
        | direct drive | behavioural-review.md         | missing                 | runtime-asset-missing      |
        | direct drive | review SKILL.md               | v1 with a native stamp  | runtime-asset-incompatible |
        | fresh loop   | continue SKILL.md             | v1 with a native stamp  | runtime-asset-incompatible |
        | direct drive | continue procedure.md         | v1 with a native stamp  | runtime-asset-incompatible |
        | fresh loop   | review SKILL.md               | missing its Codex stamp | runtime-asset-incompatible |
