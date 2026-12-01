@executable @cli @adapter @design
Feature: Codex reviews a real draft and recovers its identity on retry

  Rule: R1 · A hosted draft is identified by a readable page and revision

    Scenario Outline: E2 · a failed draw reports the failing operation
      Given v1 is the baseline
      When the Claude session encounters <condition>
      Then Codex identifies the failed step and the recovery action
      And the approved v1 files remain intact

      Examples:
        | condition                         |
        | Claude executable missing         |
        | sign-in required                  |
        | Artifact tool unavailable         |
        | network permission denied         |
        | HTML returned without a canvas    |
        | URL returned without a readable version |

  Rule: R3 · Approval belongs to the reviewed revision

    Scenario: E5 · revise and defer a draft
      Given b1 on m12 has an approved local baseline at v1
      When the operator asks to revise b1 and then answers Later
      Then the review shows the new version of b1 on m12
      And the new draft remains on the canvas while the local baseline remains v1

    Scenario Outline: E6 · a concurrent edit arrives between review and import
      Given the operator approved v2 and the latest remote revision is v3
      When the pull returns <revision>
      Then Codex takes <action>

      Examples:
        | revision                 | action                                               |
        | v2 with its files        | import v2 with the operator's v2 approval            |
        | only v3 with its files   | preserve the baseline and present v3 for review      |

  Rule: R4 · An approved import is reusable evidence

    Scenario: E8 · an interrupted session reconnects to the existing draft
      Given Claude published v2 of b1 and disconnected before import
      When the operator retries
      Then Codex rediscovers b1 on m12 without duplicating the draft
      And preserves the current baseline pending approval
