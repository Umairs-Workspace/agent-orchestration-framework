# 227/01 · Native helper models — example map

## R1 · The Codex tier pin controls the named build helper
- E1 · A light-tier Codex pin of gpt-6.2-sol and a legacy pin of sonnet produce a light helper with model gpt-6.2-sol [proposed]
- E2 · A standard helper with only a legacy sonnet pin inherits the Codex session model [proposed]

## R2 · Incompatible aliases are omitted and diagnosed against their tier
- E3 · A Codex standard-tier pin of haiku produces a diagnostic naming that tier and config path, and its rendered TOML omits the model [proposed]
- E4 · A native pin on light still reaches its own TOML when the standard tier has an incompatible alias [proposed]

## R3 · Claims about spawn-time overrides come from the driven tool
- E5 · The driven tool offers named-agent selection without a model argument, so the named tier supplies its configured model [proposed]
- E6 · A driven turn publishes a spawn schema with a model field, and the verification record identifies the runtime and the observed field [proposed]

## Questions

<!-- ADR-003 settles inheritance, alias handling and evidence for per-call capabilities.
-->
