## Coverage

- 6 runs found for this item, 3 carrying a loop declaration (50%).

## What ran

- **loop:autonomous-cascade** (`5eddf918-8b6a-458b-8b8d-85be84ad61a9`) — 1 cycle against a declared ceiling of 3; phases `continue`; 3 attempts; ended `failed` — agent_error.

## The graph

```mermaid
flowchart LR
  command_work_next[/"command:work:next"/]
  loop_autonomous_cascade["loop:autonomous-cascade · Advance a work range to done"]
  prose_packages_acd_assets_agents_aof_developer_md[/"prose:packages/acd/assets/agents/aof-developer.md"/]
  prose_packages_acd_assets_agents_aof_product_owner_md[/"prose:packages/acd/assets/agents/aof-product-owner.md"/]
  prose_packages_acd_assets_agents_aof_qa_md[/"prose:packages/acd/assets/agents/aof-qa.md"/]
  loop_autonomous_cascade -->|actuator| prose_packages_acd_assets_agents_aof_developer_md
  loop_autonomous_cascade -->|actuator| prose_packages_acd_assets_agents_aof_product_owner_md
  loop_autonomous_cascade -->|actuator| prose_packages_acd_assets_agents_aof_qa_md
  loop_autonomous_cascade -->|reference| command_work_next
```

