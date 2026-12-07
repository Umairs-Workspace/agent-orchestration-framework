# 221/00 · Example map

## R1 · Resolve the configured advisor consistently

- E1 · A project sets only the model gpt-6.2-astra. When a Codex parent checks availability, discovery reports a Codex one-shot with effort high and reads no brief. [proposed]
- E2 · A project selects runtime claude, model sonnet and effort low. When a Codex parent checks availability, discovery reports that Claude model and effort without starting a process. [proposed]
- E3 · An existing advisor block names a private ID with no runtime and no catalogue evidence. When a Codex parent checks availability, the existing Codex one-shot remains selectable. [proposed]

## R2 · Consult through the route owned by the runtime pair

- E4 · A Claude parent has a configured Claude advisor. When the parent invokes the advice verb, the verb directs it to the session's native advisor and starts zero children. [proposed]
- E5 · A Codex parent selects a Claude advisor and submits one brief. When Claude returns an envelope with a summary string and structured_output of kind check, the parent receives the structured advice, requested model, effort and elapsed time. [proposed]
- E6 · A Claude parent and a Codex parent each select a Codex advisor. When each submits one brief, each gets one ephemeral Codex child and the same typed result contract. [proposed]

## R3 · Keep consultation bounded and optional

- E7 · A Claude advisor one-shot starts with parent session markers in the supplied environment. When the fixture inspects child environment and argv, the child lacks parent identity and has the advisor guard, native advisor disabled, no tools or persisted session, a schema and the selected effort. [proposed]
- E8 · The Claude process fails sign-in and echoes part of the brief. When the parent receives the result, it receives a failure outcome without that diagnostic or a second launch. [proposed]
- E9 · No advisor is configured in an identified parent, or the caller is an unrecognized shell or guarded child. When the caller checks availability, it receives disabled or ignored respectively and no process starts. [proposed]
