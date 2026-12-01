---
doc: retrospective
promotionFrom: 1
---
# 214 · Codex draws Claude Design mocks — Retrospective

## R1 · Check the version returned by the read-back

**Kind:** near-miss · **Area:** contract · **Stage:** verify · **Owner:** developer · **Raised by:** verifier · **Promoted to:** prompt:packages/design-system/assets/fragments/design-system/refine.md

A fixture supplied newer board bytes with an earlier approval. The importer had only one version field, so it could label those bytes with the reviewed version. Keep the version shown at approval and compare it with the receipt from the subsequent pull before replacing any local file. [Finding F-02](VERIFICATION.md#findings)
