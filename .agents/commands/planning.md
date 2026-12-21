# Command: planning

Create a thorough implementation plan for a requested feature, migration, or refactor, and persist it in `.agents/plans/`.

## Purpose

This command produces a plan file that:
- Can be picked up by any model (including less capable ones) and executed without ambiguity
- Gives the user a reviewable artifact before any code is written
- Serves as a lightweight architectural decision record after implementation

## Instructions

`$ARGUMENTS` may contain the token `skip plan-review`, anywhere, surrounded by whitespace.
Strip it; the trimmed remainder is the task description. Note whether it was present.

When invoked with a task description:

1. **Inspect context** — read the relevant source files, rules, and existing plans to understand the current state. Do not skip this step even for seemingly simple tasks.
   - **Check `.agents/specs/` first.** If a settled design spec exists for this work (header
     `Status: **settled**`, written by `/grill` — see `.agents/rules/design-interrogation.md`),
     read it and source the plan's `## Context` and `## Architecture Decisions` from its
     `## Settled Decisions` table rather than re-deriving them. Honor its
     `## Explicitly Out of Scope`. With a settled spec in hand, `## Open Questions` should come
     out as "None." — anything still open there is a sign the interrogation was cut short.
2. **Draft the plan** — produce a complete plan following `.agents/rules/plan-creation.md` exactly. Be exhaustive: another model will execute this with zero prior context.
3. **Save the plan** — write it to `.agents/plans/[yyyy-mm-dd]-[short-kebab-description].md` with status `draft`.
4. **Plan review** — unless `skip plan-review` was given, run the procedure in
   `.agents/commands/review-plan.md`, following its **When another command runs this
   procedure** section. Hand it:
   - the plan file just saved, as the plan text, reviewed in place;
   - as the source, the settled spec read in step 1, or without one, the task description
     written to `.worktrees/.plan-drafts/<plan-stem>/requirement.md`;
   - `<plan-stem>`, the plan file's name without `.md`, as the slug.

   Rework rounds edit the plan file in place. On **approve**, go to step 5. Otherwise stop:
   the plan stays `draft` and is not presented.
5. **Present for review** — respond with the file path and a concise summary. Name the plan
   review report (`.worktrees/<plan-stem>.plan-review.md`) and its last decision, or say plainly
   that the plan review was skipped with `skip plan-review`. Do not implement until the user
   explicitly approves.

## Rules

- Do not edit any production files.
- The plan is not presented until a plan review has seen it. `skip plan-review` at the call site
  is the only exception, and it is stated when the plan is presented (ADR-0025).
- Do not write any implementation code.
- Prefer small, incremental steps.
- Include every file likely to change, ordered by dependency.
- Include open questions only when they genuinely block execution.
- Follow the full plan structure defined in `.agents/rules/plan-creation.md`.
