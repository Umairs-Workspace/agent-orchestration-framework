---
doc: state
updated: 2026-12-09
---
# 227 · Version 2 renders for Codex — State

## Progress

- [x] [00 · The four Codex lifecycle skills run the version 2 workflow](stories/00_story_native-lifecycle-skills/STORY.md)
- [x] [01 · Codex build helpers honour native tier models](stories/01_story_native-helper-models/STORY.md)
- [x] [02 · The loop reviews a Codex build with the assets it installed](stories/02_story_review-drive-assets/STORY.md)

2026-12-08 · All three story contracts are ready for review. The lifecycle story has six task features, the helper-model story has three, and the loop-review story has three. Each story has an example map and a build brief. Implementation is blocked on milestone 225, which supplies the version-scoped practice and helper baseline.

## Notes & decisions in flight

- 2026-12-08 · The operator explicitly authorised starting 227 in a separate worktree while 225 ran its gate. The base is `6e91e309`, which includes 225’s implementation and accepted story records.

- 2026-12-08: the operator confirmed Codex is required as part of the version 2 work, whatever the
  spike finds. It is not deferred.

- 2026-12-08: The operator chose labelled inline self-review for interactive Codex work and a fresh Codex session for independent loop review. The native role loader inherits the parent sandbox. See ADR-002 and RESEARCH.md.

## Build review

- 227/00 · **Inline self-review**. Followed the native entries through their attachments to the installed guides, checked enabled and disabled practices, and exercised both architecture controls against deliberately broken fixtures. The lifecycle and practice suites passed 118 cases in `20261209T002304912Z-dcfb31d91a1f-52586`. A clean Codex v1 install updated exactly eight existing files, added 17, then restored the 94-file snapshot including an operator note. The corrected design-system fixture passed all 11 cases in `20261209T002155752Z-095d4b1f9d03-30615`. Story validate returned no findings and doctor reported zero errors.

- 227/01 · **Inline self-review**. Checked native overrides against the portable defaults and both tiers against the installed Codex and Claude definitions. The renderer and validator share the same alias decision. Cases cover independent pins, inheritance, and tier-specific diagnostic paths. The focused helper and drive record `20261208T235931146Z-80ca4cf19fb0-21683` is green. Story validate returned no findings and doctor reported zero errors. Verification owns the live driven tool signature.

- 227/02 · **Inline self-review**. Walked both preflight callers, the independent drive and the native thread options. The change preserves the phase settings and report settlement boundary. The nine v2 integration cases in `20261209T000603461Z-a73919b3250d-34930` passed. They cover a complete review, missing or mixed installations, stale identities and a production edit. The existing resumed-loop subprocess timed out in that run; it passed separately with the regression runner’s CLI bundle built from this worktree. Story validate returned no findings and doctor reported zero errors. The live-account build and independent review remain for verification.

The final AOF failure recheck passed all 410 cases across 12 suites in `20261209T002510691Z-d15d797589ff-58204`. The milestone and all three story build runs are closed. All 12 task boxes are checked. Acceptance still depends on 225, the two live checks and the milestone regression gate.

## Verification

The cascade used the ADR defaults for version markers, named-tier pins and version-specific review preflight. The recorded interactive review choice settled the remaining policy question. Doctor flagged six map rules in 227/00 against its four-rule guideline. The six tasks isolate each command, practice rendering and version switching while keeping the shared overlay under one owner.

The two agent-run checks cover the actual driven spawn signature and an installed loop review. [Live procedures](UAT.md)

- [x] `@executable` suite green
- [x] Fitness functions green
- [x] `@manual` signed off

## Feedback (for retro)

- The autonomous shell-out black-box case (`b01-b04 and h01-h03`) hit its 240-second subprocess timeout on both this checkout and the baseline. AOF classified it as pre-existing in record `20261209T002130305Z-dcfb31d91a1f-54224`.

2026-12-09 · All three stories accepted. Both agent-run checks passed under their contracted criteria. The named helper selector was unavailable on the live turn. The initial gate on `265532d3` exposed F-01, a stale audit record. The boundary scan and both owning suites passed after the repair. The full gate on `2519b8c3` exposed F-02 and F-03. All three findings have passing focused checks. Milestone acceptance awaits the confirming gate. See [verification](VERIFICATION.md).
