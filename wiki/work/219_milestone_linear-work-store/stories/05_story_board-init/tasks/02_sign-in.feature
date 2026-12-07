@cli @work @board
Feature: Init signs this node in through the template's adapter
  Rule: R3 · Init signs this node in through the template's adapter
    @executable
    Scenario: E7 · Missing credentials are asked for and checked
      Given no Linear credentials file, and a terminal
      When "aof work board init linear" runs and the operator types a client ID and a client secret
      Then the secret is not echoed
      And ~/.aof/credentials/linear.json is written at mode 0600 in a 0700 directory
      And a token is minted with them before init continues

    @executable
    Scenario: E8 · Accepted credentials are not asked for again
      Given a credentials file the recorded workspace accepts
      When init runs
      Then nothing is asked about sign-in

    @executable
    Scenario: E9 · A refused secret is asked for again and not kept
      Given the recorded workspace answers 401 to the first secret typed and accepts the second
      When init runs in a terminal
      Then the operator is told the secret was refused and asked again
      And the credentials file holds only the accepted secret

    @executable
    Scenario: E10 · Without a terminal nothing is prompted
      Given no credentials file and no terminal
      When "aof work board init linear" runs
      Then it fails naming the credentials file and saying to run the command in a terminal
      And no prompt is written

    @executable
    Scenario Outline: E11 · The Azure template checks the az sign-in
      Given the azure-devops template and "az" <state>
      When init runs
      Then sign-in <outcome>

      Examples:
        | example | state      | outcome                   |
        | E11     | signed in  | passes                    |
        | E11     | signed out | fails naming "az login"   |

  Rule: R7 · No secret leaves the credentials file
    @executable
    Scenario: E22 · Init's answer carries no credential
      When init runs with --json and with its human output, over the recorded workspace
      Then neither the answer, the messages nor the recorded responses carry a client secret, a token or an Authorization value
