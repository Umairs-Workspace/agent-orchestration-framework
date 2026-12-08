---
doc: security
---
# 227 · Review permissions and evidence

| Boundary | Failure | Control |
| --- | --- | --- |
| AOF helper definition → native filesystem policy | A writable helper is presented as a read-only judge and can modify the work it judges. | ADR-002 and FF-22702 keep the judge out of the Codex render. Story 00 also covers the review and design instructions that select a reviewer. |
| Installed checkout → fresh review thread | A stale v1 role or mixed set of procedures supplies the wrong review instructions. | ADR-004 and story 02’s missing, mixed-version and stale-role cases cover both preflight and launch. |

A fresh review thread separates the reviewer from the builder’s conversation. The existing report validation and worktree comparison can reject an incomplete or modifying review. They do not grant read-only filesystem access. Check the report identity and change comparison in the normal review drive during verification.
