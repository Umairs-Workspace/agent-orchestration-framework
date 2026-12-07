@cli @work @board @work-stream
Feature: The accepted work-verb captures replay over a recorded Linear board
  Rule: R1 · The accepted 205 captures behave the same over a recorded Linear board as over files
    @executable
    Scenario: E1 · Every accepted capture replays over the recorded Linear board
      Given a subject project selecting the Linear example definition over a recorded Linear workspace that persists between CLI processes
      When every accepted 205 capture runs through the public CLI
      Then each matches the file lane's output and exit code
      And every archive case is refused as local-only and leaves the stream as it found it

    @executable
    Scenario: E2 · A status change is observed on the recorded Linear board and in the repository
      Given the seed is published to the recorded Linear board
      When "aof work status 16 active" runs
      Then the recorded board holds exactly one project for 16, in the status the definition maps active to
      And the local record of 16 says active

    @executable
    Scenario: The file lanes and the other board lanes still run beside the Linear lane
      When the work-stream golden cases are counted by lane
      Then the file lanes, the Azure board lane and the alternate board lane each keep their 209/05 counts
      And the Linear board lane holds one case per accepted capture

    @executable
    Scenario: The recorded workspace carries no credential
      When the Linear recordings and a replayed board's state file are searched
      Then no client secret, access token or Authorization header value is found

    @manual
    Scenario: The extra lane stays inside the gate's unit limit
      Given work-stream.test.mjs declares independent cases
      When the sharded gate runs the work-stream file once
      Then VERIFICATION records the Linear lane's chunk count and wall time, and no chunk reaches the unit limit
