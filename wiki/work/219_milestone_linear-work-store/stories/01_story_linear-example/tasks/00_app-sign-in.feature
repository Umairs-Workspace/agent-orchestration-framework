@cli @work @board @adapter
Feature: A control node signs in as the Linear app and names every failure without a secret
  Rule: R1 · Each control node signs in as the Linear app from its own credentials, and every failure is named without a secret
    @executable
    Scenario: E1 · The app token is minted once and reused until it expires
      Given a control node whose ~/.aof/credentials/linear.json holds the app's client ID and secret with owner-only permissions
      When the Linear adapter reads the team's items twice within the token's expires_in
      Then one client-credentials grant is requested, with scopes read and write
      And both reads carry that app token

    @executable
    Scenario: E2 · Missing credentials are named before any request
      Given no ~/.aof/credentials/linear.json exists for the executing user
      When "aof work board-access" runs for a workspace selecting the Linear example
      Then it fails at the sign-in stage with linear-board-auth-missing naming the credentials path
      And no request reaches Linear

    @executable
    Scenario: E3 · A rotated secret is re-minted once and then named as refused
      Given the node holds an app token minted before the app's secret was rotated
      When the next read is answered 401 and the one new grant request is refused
      Then "aof work board-access" fails at the sign-in stage with linear-board-auth-refused
      And neither the client secret nor either token appears in the message or the JSON answer

    @executable
    Scenario: E4 · A team the app cannot see is a board-access failure, not a sign-in failure
      Given the app's grant succeeds but the app was never added to the private team ENG
      When "aof work board-access" runs
      Then it fails at the board stage with linear-board-access naming ENG

    @executable
    Scenario: E15 · The example keeps Linear-board items on control nodes
      Given the Linear example definition
      When the workspace's board access is read
      Then it reads as control, so the control node never assigns its items to a mesh worker

    @executable
    Scenario Outline: The credentials file is checked before a grant is requested
      Given the credentials file <state>
      When the adapter needs a token
      Then it <answer>

      Examples:
        | state                                               | answer                                                          |
        | holds clientId and clientSecret, mode 0600          | requests one grant                                              |
        | is missing                                          | fails with linear-board-auth-missing naming the path            |
        | is not valid JSON                                   | fails with linear-board-auth-missing naming the path            |
        | has no clientSecret                                 | fails with linear-board-auth-missing naming clientSecret        |
        | is readable by group or others on macOS or Linux    | fails with linear-board-auth-missing naming the permissions fix |
        | is readable by others on Windows                    | requests one grant                                              |

    @executable
    Scenario Outline: A 401 re-mints at most once
      Given the node holds an app token
      When a request is answered 401 and the new grant <grant>
      Then the adapter <answer>

      Examples:
        | grant                                        | answer                                                     |
        | succeeds and the retried request succeeds    | answers the request with the new token                     |
        | succeeds and the retried request is also 401 | fails with linear-board-auth-refused and mints no third    |
        | is refused                                   | fails with linear-board-auth-refused                       |

    @executable
    Scenario: No secret or token reaches a recording or a log
      When the Linear recordings and every message the adapter's tests capture are searched
      Then no client secret, access token or Authorization header value is found
