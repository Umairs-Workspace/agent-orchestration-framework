# 227/00 · Retrospective

## R1 · Build the verification CLI in the checkout under test

The verification harness initially reused a CLI bundle built in the removed implementation worktree. It still resolved assets there. Building the CLI in the merged checkout and using the test runner’s fresh-run option produced a green record for all 136 selected cases.
