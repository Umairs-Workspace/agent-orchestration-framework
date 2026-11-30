# 214 · A Codex operator can draw and approve Claude Design mocks — example map

## R1 · A hosted draft is identified by a readable page and revision

- E1 · Inventory board b1 on m12 changes from “Stock” in v1 to “Stock on hand” in v2. Reading v2 returns b1 with the revised text and the installed system tokens [proposed]
- E2 · Claude returns local HTML or a plausible URL without a readable Design version. The operator sees where the draw failed and retains the previous baseline [proposed]

## R2 · Both entry points draw on the configured milestone page

- E3 · For unrefined milestone 12, the direct mocks request and interactive refine both resolve the existing page “12 · Inventory” and start from its existing board [proposed]
- E4 · A direct request for completed milestone 12 stops before launching Claude [proposed]
- E9 · A project has a configured system and no canvas. Its first request records one project canvas and opens m12. Retry uses that same canvas [proposed]
- E10 · Two accessible systems are both titled “Inventory”. Name resolution stops before creating a canvas and identifies both candidates [proposed]
- E11 · With the practice disabled, Codex refine follows its ordinary workflow and a direct mocks request explains how to enable drawing [proposed]

## R3 · Approval belongs to the reviewed revision

- E5 · Revise updates b1 on the same page. Later leaves the draft there and preserves the approved v1 files [proposed]
- E6 · The operator approves v2 after the live page advances to v3. Only readable v2 may be imported under that approval. Otherwise Codex presents v3 for review [proposed]

## R4 · An approved import is reusable evidence

- E7 · Approving v2 produces an offline frame and a README naming v2, the system version, approval and one gap. Subsequent refine names that frame in DESIGN.md [proposed]
- E8 · Claude disconnects after publishing v2. Retry finds that draft on the same page and leaves the current baseline intact until approval [proposed]
- E12 · The v2 import succeeds and Chromium is unavailable. After Chromium becomes available, retry captures the existing v2 import and records its frames without another draw or approval [proposed]

## R5 · Codex launches the matching design-system command in interactive Claude Code

- E13 · Calling `$aof-design-system mocks 12` in Codex opens Claude with `/aof:design-system mocks 12` in the project directory [proposed]
- E14 · Calling `$aof-design-system extract` before a system is configured opens Claude’s extraction workflow and preserves any supplied export directories [proposed]
- E15 · Claude asks a follow-up. The operator replies in Codex, the original Claude session receives the reply, and Codex reports the outcome [proposed]

## Questions

- Q1 · technical · defaulted STORY.md#acceptance · How is the interactive transport verified? An authenticated draw, revision and independent read-back exercise the installed Codex entry point.
