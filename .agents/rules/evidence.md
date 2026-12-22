# Rule: Evidence

**Evidence** is what the implementing agent observed of the behavior a change touched, recorded
before the review so that the reviewer and the human can see the change working: a screenshot of
each changed screen, the observed return of each changed backend behavior, and a **schema delta**
when the database schema changed. It is not **Validation** — the acceptance commands' pass/fail,
which the ship-note already reports — and not the **Review report**, which holds a reviewer's
findings. Design: `.agents/specs/2026-12-13-ship-note-evidence.md`; reasoning: ADR-0026.

This file is the single reference for evidence. The commands that announce, capture, review or
record it cite its sections instead of restating them.

---

## The three kinds

| Kind | Applies when the change alters… | Evidence |
|------|---------------------------------|----------|
| UI | what a user sees: a page, a screen, a component | up to 3 screenshots, each with a caption |
| Backend | what a caller receives: an endpoint, a handler, a function's return | one call record per changed behavior |
| Database | the schema: a migration, a schema file | the schema delta |

The kinds are not exclusive: one change can need all three. What is classified is the change —
the diff and its plan — never a test. A kind the change does not touch is `Not applicable`.

## The evidence recipe

`.agents/evidence-recipe.md` says how to capture each kind in this project: how to start the app
and sign in, how to invoke the backend, where the schema lives. It is project-owned: the scaffold
seeds it where it is absent and never rewrites it (ADR-0026). Read it on demand — when writing a
plan's Expected evidence and when capturing — never as an always-on import.

A recipe section still at its `_Not yet documented_` placeholder captures nothing of that kind:
record `Not captured — evidence recipe not filled in`.

## Expected evidence

A plan announces the evidence it expects in an `### Expected evidence` subsection at the end of
its `## Validation Criteria` (a plan file) or `## Acceptance Criteria` (an issue or a local
issue):

````markdown
### Expected evidence

- **UI:** `<URL>` — <what must be visible> — covers <criterion>. One line per screenshot, at most 3. Or `None`.
- **Backend:** `<test or call>` — expected return <…>. One line per behavior. Or `None`.
- **Database:** <the tables that change>. Or `None`.
````

Write it from the plan's own acceptance criteria, and announce only what the recipe can capture.
A plan without the subsection — any plan written before it existed — is still valid: the
implementer then decides from the diff.

## Capturing

- **Who and when.** The implementing agent, at the end of `/execute-issue` Phase 2, once the
  acceptance checks pass — headless epic children follow the same phase — and again after every
  rework round. Always before the review.
- **Where.** `.agents/evidence/<id>/`, where `<id>` is the issue number in GitHub mode and
  `local-<n>` in local mode. The files stay in the working tree and are committed with the work:
  by the runner for an epic child, by the user otherwise. A rework round deletes the directory's
  files and captures again; the history keeps the earlier ones.
- **What.** Capture what the plan announces; without an announcement, decide from the diff.
  Always write `evidence.md`, even when every kind is `Not applicable`, so the record is never
  ambiguous.
- **Evidence alone is not a change.** The plain run's check for an agent that changed nothing,
  and `--review`'s check for an empty diff, ignore `.agents/evidence/`, so a child that
  implemented nothing still fails them. A rework round may change only the evidence: a human can
  reject a child for its evidence alone.
- **Best-effort.** A kind that cannot be captured is recorded as `Not captured — <reason>`.
  Capturing never fails the phase and never blocks a review or an integration.

### Environment

Capturing never mutates shared state and never touches a non-local environment (S24):

- only the local development environment, with seed or QA data — never staging or production,
  and never a real account;
- no migration applied, and no reset of a database other processes share: the main checkout and
  every worktree may use the same local database. A screen that needs an unapplied migration is
  `Not captured — needs migration <name>`;
- the app on a free port, since sibling epic children run at the same time. Stop every process
  started for the capture before finishing.

### Screenshots

- At most **3 PNGs** per issue, at a fixed **1280×800** viewport, one per acceptance criterion
  that involves UI, named `<nn>-<kebab-description>.png` (`01-empty-cart.png`).
- Each has a caption in `evidence.md`: the URL, what should be visible, and the criterion it
  covers. A reviewer that cannot read images works from the captions.

### Call records

For each changed backend behavior: the test that exercises it, the command that ran it, and the
**actual return** — status and body, or the return value — truncated to 20 lines, with secrets,
tokens and personal data redacted. Where no test covers the behavior, a direct invocation (an
HTTP call or a script) against the local app, and its return.

### Schema delta

- A Mermaid `erDiagram` of the tables the change touches and their direct foreign-key neighbours.
  Mark each changed column with a comment: `"added"`, `"changed"` or `"dropped"`. A new table's
  columns are all `"added"`; a dropped table is listed under the diagram instead of drawn.
- Under the diagram, a list of what an ER diagram cannot show: indexes, policies, functions,
  triggers, views.
- One totals line, before → after: `Tables 14→15 · columns 120→124 · indexes 30→31`. Count
  "before" at the fixed point and "after" in the working tree — the branch tip once the work
  is committed, since capture runs just before the commit — from the schema sources the
  recipe names.

## `evidence.md`

````markdown
# Evidence — #<id>

> Captured: <YYYY-MM-DD>
> Expected evidence: announced in <plan or issue> | none announced — chosen from the diff

## UI

### 01-<kebab-description>.png

- URL: `<url>`
- Shows: <what is visible>
- Covers: <acceptance criterion>

![<what is visible>](01-<kebab-description>.png)

## Backend

### <behavior>

- Test: `<test name>` — `<command>` — passed
- Returned:

  ```
  <status and body, or the return value — at most 20 lines, redacted>
  ```

## Database

```mermaid
erDiagram
  ORDER ||--o{ ORDER_LINE : contains
  ORDER {
    uuid id PK
    text note "added"
  }
```

- Not in the diagram: <index, policy, function or trigger changes>, or `None`
- Totals: Tables <a>→<b> · columns <c>→<d> · indexes <e>→<f>
````

A section with nothing to record holds one line: `Not applicable`, or `Not captured — <reason>`.
Captions and records are artifacts, so they are written in English (S20); the text a screenshot
shows is product content (ADR-0024).

## Reviewing

- The **Spec axis** receives `evidence.md` by path (S9), with the screenshots beside it, and
  checks it against the plan's Expected evidence and acceptance criteria. Evidence that
  contradicts a criterion and a gap against the announcement are **judgement calls**. Evidence — present, partial or missing — is never a hard violation (S2).
- The **Standards axis** is never handed the evidence. The committed files do appear in the diff
  both axes read (spec decision 9, as amended); the Standards axis neither checks nor reports on
  them.
- In a plan review, the **Business axis** checks the Expected evidence: it covers the criteria
  that involve UI, backend or database, the recipe can capture it, and it stays within the cap.
  Its findings are judgement calls too.
- Where a human decides — the `/review-branch` gate and the `/supervise-epic` per-child decision
  — the evidence is shown beside the two axes, never merged into them, and never counted in the
  gate line (S10).

## In the ship-note

The ship-note carries an **Evidence** block right after **Validation**: the UI, Backend and
Database sections of `evidence.md`, copied, with each image link rewritten.

- **GitHub mode** — embed
  `https://github.com/<owner>/<repo>/blob/<sha>/.agents/evidence/<id>/<file>.png?raw=true`, where
  `<sha>` is the last commit that touched the file (`git log -1 --format=%H <ref> -- <path>`),
  only when that commit is on a remote branch (`git branch -r --contains <sha>` prints a branch
  after `git fetch origin`). Otherwise print the path followed by `(not pushed yet)`.
- **Local mode** — a relative link from the plan file: `../evidence/<id>/<file>.png`, followed
  by `(not committed yet)` when the file is untracked or has an uncommitted change
  (`git status --porcelain -- <path>` prints something). For an epic child, add that the file
  is on the epic branch until that branch is merged.
- Never a link to a branch name: it breaks once the branch is deleted.

Without an `evidence.md`, the block still shows all three kinds: each of **UI**, **Backend** and **Database** reads `Not captured — no evidence.md recorded` (spec decision 2). Evidence files are left out
of **Files changed**: they are the record, not the work.

---

## Cross-agent applicability

| Agent | Enforcement mechanism |
|-------|-----------------------|
| Claude Code | Cited by path from `plan-creation.md`, `/execute-issue`, `/ship-note`, `/review-branch`, `/execute-epic`, `/supervise-epic` and the runner's prompts |
| OpenCode | The same canonical specs |
