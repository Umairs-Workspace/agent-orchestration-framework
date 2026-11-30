@executable @cli @work @work-stream
Feature: Without the flag, nothing changes

  WHY. Autonomous mode is a flag only (SPEC). A loop that does not pass it must compose the same
  commands, the same child argv and the same worker launch as before 213: the launch argv is also a
  prompt-cache key (milestone 70 ADR-004), so a byte of drift costs every existing loop a cold
  cache (ADR-005 §5, FF-21303).

  Rule: R4 · Without the flag, nothing changes

    Scenario: E8 · a build is typed as today
      Given `aof work loop 213` under `work.agents.mode: solo`
      When the loop drives story 213/00's build
      Then the session is typed "/aof:continue 213/00 --solo"
      And the worker launch's argv is byte-identical to the same launch before 213

    Scenario: FF-21303 — off is today across every phase command and argv
      Given the table of phase, ref, mode, cascade and hand-over inputs the loop composes from
      When `phaseCommand`, `spawnLaneDrive`'s argv builder and the worker launch resolve each with no autonomous choice
      Then each answer is byte-identical to the answer recorded before 213

    Scenario: FF-21303 fails red when the default branch drifts
      Given a copy of `session-driver.mjs` whose ordinary producer text gains one word
      When the FF-21303 control compares the non-autonomous launch
      Then the control fails, naming the launch argv

    Scenario: the cache-stable launch is unchanged
      When the cache-stable launch suite runs
      Then it passes unchanged
