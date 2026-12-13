@cli @assets @validate
Feature: Detect a broken installation before starting Codex

  Rule: R2 · Each selected phase must have a compatible installation in its own checkout
    @executable @bug @finding-R2
    Scenario: E4 · All four direct phases require the shared v2 contract
      Given I installed Codex v2 with AOF and removed .codex/aof/workflows/workflow-contract-v2.md
      When I try direct refine, build, review and verify with valid inputs
      Then each reports runtime-asset-missing with the missing path and "aof work update"
      And no new phase run or session starts

    @executable
    Scenario: E5 · A resumed lane cannot borrow a healthy installation
      Given the main checkout is intact and a stopped v2 lane now has a v1 build procedure
      When I resume the lane with its recorded Codex selection
      Then runtime-asset-incompatible names that lane's .agents/skills/aof-build/procedure.md and "aof work update"
      And no new build run or session starts

    @executable
    Scenario: E6 · A v1-only checkout keeps its QA launch
      Given AOF installed prompt v1 with an advertised QA model and no v2 assets
      When I drive a Codex review
      Then it starts with the installed aof-qa instructions and configured QA model

    @executable
    Scenario Outline: Preflight reports the first damaged asset at the point of use
      Given a complete v2 installation for <phase> with <fault> at <path>
      When I attempt <route> using that checkout
      Then <code> names <path> and "aof work update" before a new run or session
      And after restoring the managed asset the same check passes

      Examples:
        | route           | phase  | fault               | path                                            | code                       |
        | direct drive    | refine | missing entry       | .agents/skills/aof-refine/SKILL.md              | runtime-asset-missing      |
        | direct drive    | review | no v2 marker        | .agents/skills/aof-review/procedure.md          | runtime-asset-incompatible |
        | fresh loop      | build  | wrong runtime stamp | .agents/skills/aof-build/SKILL.md               | runtime-asset-incompatible |
        | fresh loop      | build  | missing contract    | .codex/aof/workflows/workflow-contract-v2.md    | runtime-asset-missing      |
        | resumed loop    | verify | no v2 marker        | .agents/skills/aof-verify/SKILL.md              | runtime-asset-incompatible |
        | direct dry run  | build  | missing attachment  | .agents/skills/aof-build/procedure.md           | runtime-asset-missing      |
        | fresh loop      | refine | v1 attachment       | .agents/skills/aof-refine/procedure.md          | runtime-asset-incompatible |
        | resumed loop    | verify | missing contract    | .codex/aof/workflows/workflow-contract-v2.md    | runtime-asset-missing      |
        | direct drive    | review | v1 contract         | .codex/aof/workflows/workflow-contract-v2.md    | runtime-asset-incompatible |
        | direct drive    | review | missing ladder      | .agents/skills/aof-build/procedure.md           | runtime-asset-missing      |
        | fresh loop      | review | missing lens        | .aof/guides/behavioural-review.md               | runtime-asset-missing      |
        | direct drive    | review | incompatible lens   | .aof/guides/structural-review.md                | runtime-asset-incompatible |
        | direct drive    | review | missing guide       | .aof/guides/reporting-bar.md                    | runtime-asset-missing      |
        | direct drive    | refine | missing guide       | .aof/guides/contract.md                         | runtime-asset-missing      |
        | direct drive    | build  | missing guide       | .aof/guides/build.md                            | runtime-asset-missing      |

    @executable
    Scenario: A valid resume keeps the helper choices recorded at start
      Given Codex started with light inheriting and standard pinned to gpt-6.1-sol
      And only the project helper settings changed during the pause
      When I run "aof work resume 7/2" in a compatible checkout
      Then the resumed execution still inherits for light and uses gpt-6.1-sol for standard

    @executable
    Scenario: A conditional guide is required only when its lens runs
      Given an installed v2 checkout missing only .aof/guides/security.md
      When I check an ordinary review with no security lens
      Then preflight passes
      But a selected security review identifies the missing guide and "aof work update" before launch

    @manual
    Scenario: A live Codex catalogue accepts the inherited tier before the installation breaks
      Given a disposable v2 installation with light set to haiku and standard pinned to a model advertised by Codex
      When I check the four direct phases with the installed skills and native catalogue
      Then all four accept the fallback and preserve the standard pin
      And after removing the shared contract all four stop before launch and identify the missing file
