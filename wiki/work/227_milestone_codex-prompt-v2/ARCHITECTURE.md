---
doc: architecture
---
# 227 · Version 2 renders for Codex

## ADR-001: Select four native skills through the version 2 overlay

**Accepted 2026-12-08.** The overlay already selects the common v2 commands, but its Codex variant and attached procedures still point to the original workflow. Keep the four native skill IDs and installation paths. Point those eight sections at one v2-only Codex source. Put shared execution rules in one Codex-only v2 workflow reference, selected by the overlay. The original reference stays available to the remaining role-based commands. Both the entry and the attached procedure carry a machine-readable HTML comment `<!-- aof-prompt-version: 2 -->` for the driver to distinguish a refreshed install from a mixed checkout.

Keep the four entry points small. Each loads its own procedure and the shared v2 contract. The procedures use the existing guides, native invocations and the practice slots from milestone 225. Include the Codex twins of applicable practice contributions at the point the operator uses them. With the practice disabled its contributed instructions disappear. Scope any helper-availability wording in the common guides to its runtime. Preserve the shared meaning of the gates, the solo override, the v2 default, shell ownership, question delivery and the dispatch bound. The review procedure reaches continue’s installed gate ladder and review lenses. Never instruct an operator to open a retired skill path.

The base descriptor, legacy workflow, installed v1 goldens and eight existing role agents are compatibility inputs. The v2 overlay already supports extra references and attached variant sections (`packages/core/src/work/bundle.mjs:176` and `packages/core/src/work/bundle.mjs:288`). Copying the full role collection into a second workflow would create another source to maintain for commands outside this milestone.

This supersedes the Codex-specific limits in 225/00’s delivered “Version 2 removes nothing and changes only the four lifecycle commands” and “Version 2 adds exactly the guides and the three tier helpers” scenarios. The 227/00 contract owns the new changed-file set and the additional native reference. Keep the original feature as the record of the first slice.

## ADR-002: Keep interactive and independent reviews distinguishable

**Accepted by the operator 2026-12-08.** Codex inherits the parent’s sandbox. Omit the Codex judge from the overlay and keep protected project settings intact. Interactive reviews perform the lenses in the current session and explicitly label the result **inline self-review**. This also applies to design judgements. When the loop schedules an independent review it runs the lenses in its fresh Codex review session. The review session owns its report and the driver retains its change comparison. Describe that as independence of context. Only a future native restriction with a successful read and a denied write in a writable parent could justify advertising an enforced judge. See the [runtime findings](RESEARCH.md).

This follows the installed-helper scope of m225/ADR-002 and m225/ADR-004. The two build tiers keep their existing scope. Neither a QA role nor a writable helper may stand in for the absent judge.

## ADR-003: Bind helper models in the named agent definitions

**Accepted 2026-12-08.** Project the native tier pins from `work.agents.runtimes.codex.models` through the existing `projectBundleResources` path in `packages/core/src/work/bundle.mjs:617`. An unpinned Codex build helper inherits its session model. Legacy model pins continue to steer their existing runtimes. Use the existing native-model classification and diagnostics where applicable. A Claude-family alias selected for a Codex tier is reported to the operator with its tier and config path and is omitted from the generated model field. A valid Codex tier pin survives rendering and project validation. Keep session and review-phase model selection on their existing keys.

Named helper invocation is the baseline. Any explicit per-call override requires the actual launcher to expose the field and support the requested setting. AOF cannot infer that capability from App Server’s model list. Check the driven surface during manual verification, recording the runtime version, field presence or absence and named-tier route. The docs and pinned sources in RESEARCH explain why either schema is legitimate.

## ADR-004: Preflight the installed review assets for the selected version

**Accepted 2026-12-08.** Use `promptVersionFromConfig` on the active checkout’s project config. Supply the same resolved version to the loop preflight, the direct review plan and the drive inside its checkout. At v1 keep the current native role check, role text and review-selection behaviour. At v2 validate the native review entry and attachment, the continue entry and attachment that own the gate ladder, the v2 shared reference and the installed reporting, structural and behavioural review guides. Check the v2 markers on the entries and attachments. Refuse missing or mismatched assets with the existing update remedy before starting a review. A stale QA file cannot satisfy a v2 preflight.

For v2 pass the native review skill and guide references into the existing review drive. Omit the legacy role and its injected TOML so a stale `aof-qa` pin cannot steer the review phase. Preserve the phase’s own model/effort, fresh-thread boundary, report identity, change snapshot and settlement. Tests exercise both preflight sites and the actual launch prompt. The two callers are visible at `packages/work-loop/src/commands/drive.mjs:137` and `packages/work-loop/src/commands/runtime-invocation.mjs:177`. Fixtures for a refreshed v2 checkout can omit the legacy QA file even though normal installation still retains it.

## Fitness functions

| ID | Invariant | Enforced by and planned red probe | Source |
| --- | --- | --- | --- |
| FF-22701 | The four v2 Codex lifecycle skills resolve their native entries, procedures and shared contract. An unset or v1 selector reproduces the legacy output. | `test/arch/bundle/acd-codex-v2-lifecycle.test.mjs` (pending). Redirect only the v2 review attachment to the v1 section and require the control to identify review. | ADR-001 |
| FF-22702 | The Codex render omits the unenforced judge, including under a judge model pin. Generated instructions send judgements to the agreed review route. | `test/arch/bundle/acd-codex-v2-lifecycle.test.mjs` (pending). Enable Codex on the judge member in a fixture and require the unexpected TOML to fail the control. | ADR-002 |

Story 00 registers the new control file in `test/arch/bundle/index.mjs` alongside its subject. The existing prompt-version suite owns the functional render cases. Record the actual failure messages in VERIFICATION.md when the controls land.

## Story boundaries

The root graph rebuilt on 2026-12-08 at 19:17:17 UTC with 24,095 nodes, 53,253 edges and zero extraction egress. Impact found both the drive and runtime-invocation callers of the native asset checker. Those callers and their review tests belong together in 02. The model and warning modules feed the adapter and project inspection, so 01 owns the end-to-end model diagnosis. The graph does not cover the JSON descriptors or guide prose. Inspection of the overlay, practice manifests, loader and actual rendered outputs grounds 00.

The three write sets are disjoint. 00 and 02 share an interface fixed by ADR-001 and ADR-004. Driver fixtures can exercise it independently, followed by a real installed-project review at milestone verification. The milestone retains its dependency on 225, whose practice slots, helper coverage and tier reporting supply the baseline.

Architect recall `7b6ad52c-36b4-4cd7-87d2-4724b06293cf` informed the runtime boundary and effective-model checks. Product-owner recall `0d38790d-c21d-4859-a2a9-d60e2fb047ad` surfaced the earlier missed Codex variant and incomplete refine-skill coverage. Story 00 checks the installed attachment as well as the entry, with practices enabled and disabled.
