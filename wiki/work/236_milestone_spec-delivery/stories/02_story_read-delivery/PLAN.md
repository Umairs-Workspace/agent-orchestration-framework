# 236/02 · Read delivery and outstanding assumptions on the board and CLI — build plan

## Mechanism

Use a bounded summary on the board read path and exact CLI lookup. Preserve the default list output. Bind the existing card and detail to that projection, keeping delivery separate from lifecycle status.

## Verification step

Compare a local, remote and archived item across the board and CLI. Exercise refresh, a missing register and a failed read. Render the two surfaces at all design widths for review.

## Out of scope

No board editing, configuration switch or disclosure of feedback text.
