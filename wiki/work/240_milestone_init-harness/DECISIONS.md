---
doc: decisions
---
# Decisions

## D1 · Which operation can change which files?

- **Stage:** refine
- **Settles:** 240/01 Q1
- **Decision:** Use aof harness init for project setup. Preview without writing. Keep all installation writes within the project. An existing installation is preserved. Refuse unsafe or conflicting destinations before writing. History is never implicit.
- **Evidence:** The operator requested the removal of the global installer after the initial build. SPEC.md#scope and ADR-001.
- **Why:** Operators need to bootstrap a single checkout without granting access to other conversations or changing every project.
- **Taken:** run 20261217T182130290Z-0000, amended after the operator rejected the global installer

## D2 · How much evidence is enough to suggest a change?

- **Stage:** refine
- **Settles:** 240/02 Q1
- **Decision:** Review only explicitly requested local history for the exact checkout. Return counts and opaque references. Treat broad topics as leads. Check current project evidence, distinguish repeated corrections from different requests and surface contradictions before suggesting action. A separate request reveals a specific excerpt. The operator decides what to share or take forward. No automatic approval or policy changes.
- **Evidence:** The operator will trial a real repository and evaluate the usefulness of the recommendations. SPEC.md#demonstration and ADR-002.
- **Why:** Generic advice can obscure the actual correction. Unreviewed history may be sensitive, misleading or obsolete.
- **Taken:** run 20261217T182130290Z-0000
