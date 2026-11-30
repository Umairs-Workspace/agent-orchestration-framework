@executable @cli @work @work-stream
Feature: Every phase the loop drives is told, on every drive

  WHY. "The loop adds `--autonomous` to every phase command it drives" (SPEC). A flag that rides
  only the first drive is lost on the retry, the answer re-drive, the resume re-entry and a lane's
  drive: 143/01 R1 measured exactly that loss for the cascade. Every drive is composed from the
  declaration (ADR-005 §3, §4).

  Rule: R1 · An autonomous loop tells every phase it drives

    Scenario: E1 · a build is typed with the flag
      Given `aof work loop 213 --autonomous` under `work.agents.mode: solo`
      When the loop drives story 213/00's build
      Then the session is typed "/aof:continue 213/00 --solo --autonomous"

    Scenario: E2 · a whole-item break-down carries both flags, cascade first
      Given `aof work loop 213 --autonomous` under `work.loop.refine: whole-item`
      And milestone 213 has no stories
      When the loop drives the break-down
      Then the session is typed "/aof:refine 213 --solo --all --autonomous"

    Scenario: E3 · a repair is not told
      Given `aof work loop 213 --autonomous` hands a halt on 213/00 to a repair session
      When the repair is driven
      Then the session is typed "/aof:repair 213/00 <hand-over>" with no "--autonomous"

    Scenario Outline: the phase command for each phase
      Given an autonomous loop under `work.agents.mode: <mode>`
      When it drives <phase> on <ref>
      Then the session is typed "<command>"

      Examples:
        | mode         | phase    | ref    | command                                       |
        | solo         | continue | 213/00 | /aof:continue 213/00 --solo --autonomous       |
        | orchestrated | continue | 213/00 | /aof:continue 213/00 --orchestrated --autonomous |
        | solo         | refine   | 213/00 | /aof:refine 213/00 --solo --autonomous         |
        | solo         | verify   | 213/00 | /aof:verify 213/00 --autonomous                |

    Scenario Outline: the door takes the flag for three phases and refuses it for two
      When `aof work drive <phase> 213/00 --autonomous --json` runs
      Then it <answer>

      Examples:
        | phase    | answer                                                                        |
        | refine   | composes a command ending " --autonomous"                                     |
        | continue | composes a command ending " --autonomous"                                     |
        | verify   | composes a command ending " --autonomous"                                     |
        | review   | refuses with the code `drive-autonomous-phase` before any run is minted        |
        | repair   | refuses with the code `drive-autonomous-phase` before any run is minted        |

    Scenario: a lent flag reaches the door as a typed one does
      Given a continue drive lent `ctx.loopDrive.autonomous: true`
      When `aof work drive continue 213/00 --dry-run` composes its command
      Then the command ends with " --autonomous"

  Rule: R2 · The choice survives every re-drive

    Scenario: E4 · a retry keeps the flag
      Given an autonomous loop whose build of 213/00 failed retryably
      When the loop re-drives it
      Then the retry is typed with "--autonomous"

    Scenario Outline: every way a drive is made carries the flag
      Given an autonomous loop
      When a drive is made by <path>
      Then the drive carries "--autonomous" <where>

      Examples:
        | path                                         | where                                    |
        | the first drive, in-process                  | on the lend `ctx.loopDrive.autonomous`   |
        | the first drive, in a child                  | on the child's argv                      |
        | the retry                                    | on the child's argv                      |
        | the answer re-drive of a waiting run         | on the child's argv                      |
        | the `--resume` re-entry of a standing ask    | on the child's argv                      |
        | a `refine_first` lane's build                | on the lane child's argv                 |

    Scenario: FF-21304 — the choice has one home
      When the comment-stripped `loop.mjs`, `cycle.mjs` and `wave.mjs` are scanned
      Then every `drivePhase` call and every `spawnLaneDrive` call passes `autonomous` read from a declaration
      And no other expression produces the value

    Scenario: FF-21304 fails red on a local copy
      Given a copy of `loop.mjs` whose retry passes `autonomous: true` as a literal
      When the FF-21304 control scans it
      Then the control fails, naming the call site
