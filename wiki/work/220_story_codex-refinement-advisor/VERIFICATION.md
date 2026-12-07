# Story 220 verification

On 2026-12-06, the source CLI sent a synthetic refinement question to `gpt-6.2-astra` at high effort. The supplied specification required UTF-8. The advisor returned `answered` with kind `supported`, cited section 2, and explained why an ASCII-only decoder would reject valid input. The call took 6,019 ms with model access enabled. A run under the restricted development sandbox returned `failed`.

The one-shot runner, project configuration, CLI, runtime rendering and launch architecture suites passed 60 cases. These include all three advice kinds, malformed and oversized output, timeout, missing executable, Claude callers, recursive calls and configuration validation. All eight work-init snapshot scenarios matched. The installed Codex procedure was refreshed and a second update dry run reported 240 skips.

The runtime instructions give the parent responsibility for limiting consultations and verifying source citations. The live check exercised the advisor call. Its effect on the quality of real Sol-authored contracts has yet to be measured.

The registry and application assembly checks passed, including 368 native cases. The unit run passed 1,674 cases and reported one failure in the existing wiki doctor test. That test expected an empty findings list and received a Claude folder-trust warning. It passed when rerun with an isolated Claude home. Story validation reported zero findings.

## Verification evidence

On 2026-12-06, AOF recorded run `20261206T145425198Z-5b2207aa6fda-15013` as green. All 103 cases in the six selected suites passed. The following evidence maps to `tasks/00_consult-during-refinement.feature`.

| Scenario | Evidence |
| --- | --- |
| Consult on a material uncertainty | The execution suite exercised all three answer kinds and checked the model and elapsed time. The earlier live Astra call cited the supplied specification. A separate CLI probe piped a retention-policy question to an instrumented Codex executable and received its operator question after exactly one launch. |
| An advisor is unavailable | The execution suite exercised a missing executable, a timeout and unreadable responses. The rendered refinement procedure directs the parent to continue ordinary refinement in these cases. |
| Keep consultation scoped to Codex autonomous refinement | The three-runtime render test found the consultation instruction only in the Codex refinement procedure and checked the autonomous trigger, one consultation per decision, source verification and human sign-off. The work-init snapshots also matched. |
| Omit consultation | The CLI probe counted zero launches for an unconfigured Codex caller and zero for a Claude caller with an advisor configured. It used the same executable that recorded the positive control. |

Scoped work validation returned zero findings. Loop validation returned zero errors and 33 warnings. The scoped doctor reported zero errors and three warnings covering the stream numbering gap, unchecked dependency edges and the missing rubric report. The scenario mapping above supplies the traceability check.

## Accept decision

Accepted on 2026-12-06. All four executable scenarios passed and there were no open blockers or human UAT scenarios. The one-consultation rule and citation check are instructions for the parent. The tests establish what AOF installs and how the CLI behaves. They do not measure how often Sol follows those instructions in production.
