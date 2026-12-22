---
name: code-and-business-review
description: "Use when a plan — a .agents/plans/ file, an issue body, or an epic's whole breakdown — needs reviewing before anything implements it, on two axes: Code (does the proposed code fit this repository as it is and follow its standards?) and Business (does the plan serve its goal and respect the product's domain?). Runs each axis in isolation and reports them side by side without merging them. Not a review of a diff — that is standards-and-spec-review."
---

Two-axis review of a **plan**, or of a breakdown's set of plans (the epic and its children):

- **Code** — does the proposed code fit this repository as it is, and follow its standards?
- **Business** — does the plan serve its goal, and respect the product's domain?

The subject is never a diff — that is `standards-and-spec-review` — and never the design spec
`/grill` writes (`.agents/adr/0025-plans-are-reviewed-before-implementation.md`).

## Code axis

**Sources:**

- the **corpus pack** (`.worktrees/.corpus-pack.md`), the complete standards sources;
- the plan file or files;
- read access to the repository **for the files, functions, scripts, flags and patterns the plan
  names**. Those are the subject being verified, not sources to hunt for.

When the invoker names no corpus pack, read the standards sources it would hold instead:
`AGENTS.md`, `.agents/rules/*.md`, `.agents/ubiquitous-language.md`,
`.agents/ubiquitous-language-scaffold.md`, `.agents/ubiquitous-language-invariants.md`,
`.agents/ubiquitous-language-invariants-scaffold.md` and `.agents/adr/*.md`.

**Brief:**

> Report (a) every file, function, script, flag or pattern the plan names that does not exist or
> does not match the repository as it is — quote the plan line and the real path; (b) gaps in
> Affected Files: files the steps change that the table omits, or rows no step touches; (c) every
> place the proposed code or approach would breach a documented standard — cite the file and the
> rule; (d) proposed code that would not work as written against the current code. For a
> breakdown, also report two children that change one file without a dependency edge between them
> (`.agents/rules/parallel-orchestration.md` › Decomposition Heuristics, shared-artifact
> dependency), and any dependency cycle. Say for each finding whether it is a hard violation or a
> judgement call. Under 400 words.

What the plan creates — or, in a breakdown, what a child it depends on creates — is expected to
be absent today, and its absence is no finding.

## Business axis

**Sources:**

- the plan file or files;
- the design spec the plan came from (`.agents/specs/*.md`) or, when there is none, the
  requirement text the invoker wrote to disk;
- the product vocabulary, `.agents/ubiquitous-language.md`;
- the product invariants, `.agents/ubiquitous-language-invariants.md`;
- the ADRs, `.agents/adr/*.md`;
- the evidence contract, `.agents/rules/evidence.md` (its Expected evidence and Reviewing
  sections);
- the evidence recipe, `.agents/evidence-recipe.md`.

**Brief:**

> Report (a) goals, requirements or settled decisions the plan does not cover, or covers only in
> part; (b) work the plan adds that was not asked for, and anything under the spec's Explicitly
> Out of Scope; (c) contradictions of a settled decision; (d) domain terms used against their
> product-vocabulary definition, or an alias to avoid; (e) breaches of a product invariant or an
> ADR; (f) in a plan or issue drafted under this harness — which `plan-creation.md` rule 9 and
> the `/create-issue` and `/spec-breakdown` templates require to carry one — an
> `### Expected evidence` subsection that is missing, leaves out an acceptance criterion
> involving UI, backend or database, announces what the recipe cannot capture, or announces more
> than 3 screenshots — always a judgement call. A plan written before the subsection existed is
> not reported for lacking it. Quote the spec or requirement line and the plan line for each
> finding. For a breakdown, also report a settled decision no child covers, and a child doing
> another child's work. Under 400 words.

When the product vocabulary and product invariants are still empty templates, review against the
spec or requirement alone and say so; the ADRs still apply. With no spec and no requirement,
review against the plan's own Goal and report "no spec available".

## Severity

Both axes label every finding, so the findings can be counted.

- **Hard violation** — a breach of `.agents/ubiquitous-language-invariants.md`, of
  `.agents/ubiquitous-language-invariants-scaffold.md`, or of an ADR (S2, unchanged).
- **Judgement call** — everything else, including a contradiction of the design spec.

There is no Fowler smell baseline here: it applies to code, and the plan's code meets it later,
as a diff, under `standards-and-spec-review`.

## Isolation

Each axis runs in its own process or sub-agent. Neither ever sees the other's findings, and the
two reports are never merged or reranked (S3, S4). The corpus pack goes to the Code axis only.
Both axes may read the ADRs: sources may be shared, findings never (S4).

## Single-axis invocation

When the invoker names one axis, read the sources it names and run that axis alone. Dispatch no
sub-agent and report nothing about the other axis. The report is the entire final message: no
preamble, no heading, no gate line. A headless run never blocks: if a named source is missing,
say so in the report and go on.

## Whole-skill invocation

The in-session path, which `/review-plan` falls back to when no external reviewer is configured.
Spawn the two axes as parallel sub-agents in one message — in Claude Code the Agent tool with
`subagent_type: general-purpose`, in OpenCode its native sub-agents. Hand each axis its sources by
path. Present the reports under `## Code` and `## Business` without reranking, and end with one
count line per axis: its hard violations and its judgement calls.

## Read-only

The skill writes no file, commits nothing and never touches GitHub. Whoever drives the review
writes the report.
