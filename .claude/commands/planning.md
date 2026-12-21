---
description: Create a careful implementation plan before coding and persist it in .agents/plans/
argument-hint: [task description] [skip plan-review]
disable-model-invocation: true
allowed-tools: Bash(mkdir:*), Bash(sh .agents/scripts/harness-mode.sh:*), Bash(sh .agents/scripts/build-corpus-pack.sh:*), Bash(sh .agents/scripts/run-review-agent.sh:*)
---

Create an implementation plan for:

$ARGUMENTS

@.agents/commands/planning.md
@.agents/rules/plan-creation.md
