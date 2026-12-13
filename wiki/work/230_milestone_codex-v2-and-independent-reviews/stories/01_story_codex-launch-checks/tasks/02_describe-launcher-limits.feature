@docs @assets @distribution
Feature: Explain when a named Codex helper can run

  Rule: R3 · Guidance distinguishes a configured pin from an observed helper launch
    @executable
    Scenario: E7 · Task names alone cannot establish which helper ran
      Given aof-helper-light has gpt-6.1-sol in its installed TOML
      When I consult the operator guide and installed v2 delegation guide for a launcher exposing only task names
      Then both direct me to work inline and explain that the pin does not prove which model ran

    @executable
    Scenario: E8 · Named profiles permit helper selection
      When I consult both guides for a launcher that exposes named profiles
      Then both explain how to select aof-helper-light by profile when available
      And interactive Codex judgements remain labelled "inline self-review"
      And the operator guide names $aof-build among the four current Codex skills
