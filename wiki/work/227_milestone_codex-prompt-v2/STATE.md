---
doc: state
---
# 227 · Version 2 renders for Codex — State

## Progress

- [ ] [00 · The four Codex lifecycle skills run the version 2 workflow](stories/00_story_native-lifecycle-skills/STORY.md)
- [ ] [01 · Codex build helpers honour native tier models](stories/01_story_native-helper-models/STORY.md)
- [ ] [02 · The loop reviews a Codex build with the assets it installed](stories/02_story_review-drive-assets/STORY.md)

2026-12-08 · All three story contracts are ready for review. The lifecycle story has six task features, the helper-model story has three, and the loop-review story has three. Each story has an example map and a build brief. Implementation is blocked on milestone 225, which supplies the version-scoped practice and helper baseline.

## Notes & decisions in flight

- 2026-12-08: the operator confirmed Codex is required as part of the version 2 work, whatever the
  spike finds. It is not deferred.

- 2026-12-08: The operator chose labelled inline self-review for interactive Codex work and a fresh Codex session for independent loop review. The native role loader inherits the parent sandbox. See ADR-002 and RESEARCH.md.

## Verification

The cascade used the ADR defaults for version markers, named-tier pins and version-specific review preflight. The recorded interactive review choice settled the remaining policy question. Doctor flagged six map rules in 227/00 against its four-rule guideline. The six tasks isolate each command, practice rendering and version switching while keeping the shared overlay under one owner.

The two agent-run checks cover the actual driven spawn signature and an installed loop review. [Live procedures](UAT.md)

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
