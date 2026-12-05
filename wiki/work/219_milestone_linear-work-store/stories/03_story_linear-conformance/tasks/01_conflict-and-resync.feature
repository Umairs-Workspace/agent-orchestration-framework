@cli @work @board @work-stream
Feature: The loop over a recorded Linear board stops on a competing edit and resumes after resync
  Rule: R2 · A competing edit stops the workflow whether it lands before or during AOF's write, and resync restores the values
    @executable
    Scenario: E3 · An edit seen before the write is refused, and the loop resumes after resync
      Given the loop drives story 03/01 over the recorded Linear board
      And a recorded teammate retitles 03/01's issue before AOF's next status write
      When the loop reaches that write
      Then no update for 03/01's issue reaches the recorded board and the loop halts board-conflict naming 03/01
      When the operator runs "aof work resync-board 03/01" and resumes the loop
      Then the issue's title is AOF's again and the loop drives its next phase

    @executable
    Scenario: E4 · An edit overwritten by AOF's write is caught by the next poll
      Given the loop drives story 03/01 over the recorded Linear board
      And a recorded teammate moves 03/01's issue to Done between AOF's read and its write
      When AOF's write lands and the next poll reads the recorded issue history
      Then a stop is recorded on 03/01 for the teammate's change and the loop halts board-conflict
      When the operator runs "aof work resync-board 03/01" and resumes the loop
      Then the issue holds AOF's status again and the loop drives its next phase

    @executable
    Scenario Outline: Each phase's status change reaches the recorded Linear board
      Given the loop drives story 03/01 over the recorded Linear board
      When the loop moves 03/01 to <status>
      Then 03/01's issue is in workflow state <state> and its revision is acknowledged

      Examples:
        | status      | state       |
        | in-progress | In Progress |
        | in-review   | In Review   |

    @executable
    Scenario: A deleted issue stops the loop and resync does not recreate it
      Given the loop drives story 03/01 over the recorded Linear board
      When a recorded teammate moves 03/01's issue to the trash
      Then the loop halts board-conflict, the message says the item was deleted on the board, and resync creates no issue
