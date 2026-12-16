---
doc: retrospective
promotionFrom: 1
---
# 232/02 · Retrospective

### R1 · Preserve direct commands for unknown items

- **Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** existing CLI suite · **Promoted to:** control:232/FF-23203
- **What happened:** Adding decision guidance broke the direct build command for a reference that resolves to no item.
- **Why:** The command could already print a local instruction for an unknown reference. Looking up guidance assumed an item was always present.
- **Lesson:** Test the existing fallback path with guidance enabled and skip item-specific enrichment when resolution returns nothing.
- **Refs:** Build 20261216T184852964Z-0002, test/loop/autonomous-shell-out-prompt.test.mjs and test/work/lifecycle/guidance-brief.test.mjs.
