# 222/00 · Example map

## R1 · Review has its own effective runtime, model and effort

- E1 · Continue uses gpt-6.2-sol at medium effort and review selects gpt-6.2-astra at high effort. When the operator inspects the loop plan, continue shows Sol at medium and review shows Astra at high. [proposed]
- E2 · Continue uses gpt-6.2-sol at medium effort and only review effort is high. When the operator inspects the loop plan, review shows the same Codex model at high effort and continue still shows medium. [proposed]
- E3 · Continue selects a Codex model and the review model is a supported Claude model with no explicit review runtime. When the loop resolves the declaration, the review choice identifies Claude and the effective Claude model. [proposed]

## R2 · Resume the review selection that belongs to the loop

- E4 · A recorded loop builds on Codex and reviews on Claude. When the project changes its review model before resume, the resumed review uses the original Claude choice. [proposed]
- E5 · A historical declaration pins continue to Sol at medium and contains no review entry. When an operator resumes after configuring a different review model, the resolved review inherits the recorded Sol and medium and the historical record stays readable. [proposed]

## R3 · Code review runs only when it is turned on

- E6 · Settings carry `work.agents.codeReview: {}` and continue uses Sol at medium. When the operator inspects the loop plan, code review is on and shows Sol at medium. [proposed]
- E7 · Settings carry no `codeReview` block. When the operator runs the loop with `--model code-review=opus:high`, the plan shows code review on with Opus at high for that run only. [proposed]
- E8 · Settings carry no `codeReview` block. When the operator runs the loop with an unqualified `--model opus:high`, refine, continue and verify use Opus at high and code review stays off. [proposed]
- E9 · Settings carry no `codeReview` block. When the operator runs the loop with only `--thinking code-review=high`, the loop refuses before minting a run and names `--model code-review=…`. [proposed]
- E10 · Settings carry a `codeReview` block. When the operator runs the loop with `--no-code-review`, the plan shows code review off for that run, and a resume keeps it off. [proposed]
