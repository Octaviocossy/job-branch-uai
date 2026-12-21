---
description: Review a plan before anything implements it, on the Code and Business axes, and loop rework rounds until you approve
argument-hint: [plan path | #<issue> | local-<n> | epic]
disable-model-invocation: true
allowed-tools: Bash(git:*), Bash(mkdir:*), Bash(gh issue view:*), Bash(sh .agents/scripts/harness-mode.sh:*), Bash(sh .agents/scripts/local-issues.sh:*), Bash(sh .agents/scripts/build-corpus-pack.sh:*), Bash(sh .agents/scripts/run-review-agent.sh:*)
---

Harness mode, then the repository remote (state the mode before writing anything; stop on `Mode: refused`; in GitHub mode parse owner/repo from the `Remote:` line):
!`sh .agents/scripts/harness-mode.sh`

Current branch:
!`git rev-parse --abbrev-ref HEAD`

Target: $ARGUMENTS

@.agents/commands/review-plan.md
@.agents/rules/issue-resolution.md
@.agents/rules/local-mode.md
