@executable @cli @work @distribution
Feature: Nothing an operator sees changes, and the old name cannot come back

  WHY. The rename is internal by construction (ADR-001 §3): every rendered command, golden
  baseline, flag and report line stays byte-identical. FF-21301 holds the loop to one spelling, so
  a later change cannot reintroduce `autonomous` as the cascade beside the new flag.

  Scenario Outline: every rendered refine is byte-identical
    When the golden harness renders <baseline>
    Then every file matches its golden baseline unchanged

    Examples:
      | baseline                              |
      | work-init default                     |
      | work-init all-practices               |
      | work-update customised-update         |

  Scenario: the operator's flag and its refusal are unchanged
    When `aof work drive refine --help` and `aof work drive continue 03/01 --all --json` run
    Then the usage still names "[--all]"
    And the refusal's code is still `drive-all-refine-only` with the same message as before

  Scenario: FF-21301 — the cascade is spelt `all` in the loop package
    When the comment-stripped sources under `packages/work-loop/src` are scanned
    Then the "--all" argv token and the " --all" command suffix are composed only from a binding named `all`
    And no property, parameter or act key named `autonomous` carries the whole-item cascade

  Scenario: FF-21301 fails red when the old name is planted
    Given a copy of `child-drive.mjs` whose "--all" token is composed from `autonomous === true`
    When the FF-21301 control scans it
    Then the control fails, naming the file and the binding
