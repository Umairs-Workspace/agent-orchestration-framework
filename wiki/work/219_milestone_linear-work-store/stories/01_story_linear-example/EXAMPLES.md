# 219/01 · Linear example — example map

## R1 · Each control node signs in as the Linear app from its own credentials, and every failure is named without a secret
- E1 · On a control node, ~/.aof/credentials/linear.json holds the app's client ID and secret with owner-only permissions. The first read mints an app token with scopes read,write, and a second read within the token's expires_in sends no second mint [stated Q1]
- E2 · The credentials file is missing. board-access fails at the sign-in stage with linear-board-auth-missing naming the path, and no request reaches Linear [proposed]
- E3 · The secret was rotated after the node minted its token. The next read gets a 401, the adapter mints once more, Linear refuses the grant, and board-access fails at sign-in with linear-board-auth-refused. Neither the secret nor either token appears in the message [proposed]
- E4 · The app was never added to the private team ENG. Sign-in succeeds and board-access fails at the board stage with linear-board-access naming ENG [proposed]
- E15 · The example definition declares that only control nodes reach the board, so a mesh worker, which holds no credentials file, is never given a Linear-board item [stated Q6]

## R2 · The definition maps the stream onto one team, and the adapter checks the team before any write
- E5 · Milestone 17 "Checkout" in progress becomes project "17 · Checkout" in team ENG with status In Progress and label AOF type/milestone. Its story 17/02 "Pay by card" becomes issue "17/02 · Pay by card" in that project, in workflow state Todo with label AOF type/story [proposed]
- E6 · Team ENG has no Blocked workflow state. The first write is refused naming the missing Blocked state for issues, and nothing is written [proposed]
- E7 · Backlog item dark-mode, not started, becomes a project in the Backlog status with no sort order, and reads back as a backlog item with no number [proposed]
- E8 · A teammate removes "17/02 · " from the issue's title. The read reports the issue as faulted with a missing ref and names its Linear ID [proposed]

## R3 · Writes use the board key as the Linear ID, and every tracked change advances the revision
- E9 · 17/02's board key is 3f1c9a2e-7b4d-4c1a-9e2f-5a6b7c8d9e01. Its create sends that UUID as the issue ID. The reply is lost, the retry reads the ID, finds the issue and creates no second one [proposed]
- E10 · Issue 17/02 was updated at 2026-12-04T10:00:00Z, and a blocks relation was added at 10:05:00Z without advancing updatedAt. The issue's revision reads 1796378700000, the relation's time [proposed]
- E11 · Story 17/02 depends on milestone 18, which is a project. The write is refused with linear-board-relation-unsupported naming 17/02 and 18, and dryRun reports that change as not representable while writing nothing [proposed]
- E12 · Linear rebalances sort orders and moves 17/02 from 2 to 2.5. Its order among the linked items is unchanged, so its rank and revision are unchanged and no stop follows [proposed]

## R4 · The change feed reports every tracked change since its cursor, and who made it
- E13 · The cursor is 10:00:00Z. A teammate changes 17/02's state at 10:00:30Z and the app retitles 17/03 at 10:01:00Z. The feed returns both, marks only the teammate's change foreign and moves the cursor to 10:01:00Z. The next poll reads back over its overlap and reports neither change again [proposed]
- E14 · A teammate moves issue 17/02 to the trash. The feed reports it deleted [proposed]

## Questions
- Q1 · business · answered · Each node keeps the Linear app's client secret (the client-credentials grant), and AOF's writes appear in Linear as the app. Rotating the secret stops every node until each is given the new one. Is that acceptable, or should nodes share one authorization through the authorization-code grant, whose 24-hour token and 30-day refresh token must be refreshed in turn and renewed in a browser when they lapse? Answer: control nodes hold the secret and sign in with client credentials. Mesh worker nodes never hold it.
- Q2 · technical · defaulted ADR-004 · Where does a node keep the credentials? In ~/.aof/credentials/linear.json under the executing user's home, as JSON with clientId and clientSecret. The recorded tests inject the file. On macOS and Linux a file that group or others can read is refused as linear-board-auth-missing, with the fix in the message.
- Q3 · technical · defaulted ADR-003 · What are the example's status names? Issues use Backlog, Todo, In Progress, Blocked, In Review, Done and Canceled. Projects use Backlog, Planned, In Progress, Blocked, In Review, Completed, Paused and Canceled. Blocked and In Review are an administrator's setup, which the README names.
- Q4 · technical · defaulted ADR-003 · What if A5 shows that project history names no actor? Project observations then carry no foreign mark. Top-level items rely on the read before each write, and VERIFICATION and the README record the gap.
- Q5 · technical · defaulted ADR-003 · What is the poll interval? 30 s in the definition until A3 is measured, then the shortest interval that keeps every control node within a quarter of the hourly budget.
- Q6 · business · answered · A mesh worker holds no Linear secret, so it cannot write to or poll a Linear board itself. What does a worker do with an item from a Linear-board workspace? Answer: Linear-board items run on control nodes only in this milestone. Dispatch never sends one to a worker, and workers never poll or write that board. Routing a worker's board writes through the control node is a later item.
