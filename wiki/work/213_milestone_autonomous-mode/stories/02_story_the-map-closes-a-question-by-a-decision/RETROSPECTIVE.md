---
doc: retrospective
promotionFrom: 1
---
# 213/02 · Retrospective

## R1 · Verify the exact public command

**Kind:** misunderstanding · **Area:** contract · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened:** A build-door scenario originally called continue with an unsupported dry-run flag.
- **Why:** The fixture ran the ordinary command on disposable records and inspected its result.
- **Lesson:** Exercise the documented verb against disposable state before freezing an example.
- **Refs:** STORY.md, build and review; run 20261129T170609483Z-0000.json.
