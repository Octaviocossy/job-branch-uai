# Spec: Iteration 1 — what is settled before PR #55 merges

> Status: **settled**
> Created: 2026-12-22
> Grilled: 2026-12-22 — 2 rounds, 8 decisions
> Suggested next: /create-issue

## Goal

Close what the reviews of epic #44 left open, so that PR #55 can merge: decide on the data backfill
in migration `0010`, fix the remarks that a user or a reader would notice, and place the rest.

## Settled Decisions

| # | Decision | Chosen | Rationale |
|---|----------|--------|-----------|
| 1 | Does the data backfill in `0010_hito_audit.sql` stay? | It stays. Decision 14 of the iteration 1 spec is amended to say so | It does nothing on an empty database, it ran on a developer database without errors and both database test tiers pass |
| 2 | Which review remarks are fixed before the merge? | The three dialogs that override the new height limit, the unread link that is not gated by its route's permission, the wrong sentence in ADR-0104 and the CV actions table of the manual | They are small and a user or a reader notices them |
| 3 | What happens to the other remarks? | They go to a follow-up issue | Races between two writes, the UTC date and repeated technology spellings are unlikely in this product and not worth delaying the merge |
| 4 | How do the fixes enter? | A tenth child of epic #44, run and reviewed like the others | Only the runner writes the epic branch (S5) |
| 5 | When does that child run? | Before the screens are checked | The person then looks at the corrected screens |
| 6 | Who checks the screens on the real application? | The user, with a list; the encryption key and the database reset are theirs to run | The user's choice |
| 7 | What happens to the outdated architecture guide written by a teammate? | A personal, updated copy in Spanish that git ignores; the committed guide only gets an English notice that it is outdated. **Amended on 2026-12-22, after #56:** the updated Spanish version replaces the committed guide (invariant 28, ADR-0105) | S20 asks for English in committed files and the user studies in Spanish; the document is not the user's |
| 8 | What does the personal copy cover? | What became false, plus what iteration 1 built, with the focus on patterns and architecture | The user studies it for a final exam on those |

## Explicitly Out of Scope

- Rewriting or translating the committed architecture guide. Amended: see decision 7.
- Undoing or changing migration `0010`.
- Fixing the edge cases of decision 3 before the merge.
- Iteration 2, whose spec needs its own amendment before it is broken down.

## Glossary Changes

None.

## ADRs Raised

None.

## Residual Unknowns

None.
