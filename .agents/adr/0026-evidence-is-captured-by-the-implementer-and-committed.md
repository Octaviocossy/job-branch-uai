# Evidence is captured by the implementer and committed with the work

A ship-note recorded what changed and whether the acceptance commands passed, but nothing showed
the changed behavior working, and nothing showed how a project's database schema grows. Every
executed issue now carries **evidence**: a screenshot of each changed screen, the observed return
of each changed backend behavior, and a **schema delta** — a Mermaid `erDiagram` of the touched
tables plus a totals line — when the schema changed. The plan announces the evidence it expects;
the **implementing agent** captures it at the end of its run, and again after every rework round,
before the review. Capturing is best-effort
and never gates anything. The evidence is **committed with the work** under
`.agents/evidence/<issue>/`, so the ship-note can embed the images and the Spec axis receives them
by path (S9).

## Considered Options

- **The reviewer captures it.** Rejected: a reviewer is read-only by definition (ADR-0012) and
  receives every source already materialized (S9). Starting an app and writing screenshots is
  neither.
- **A serial `--evidence` runner stage before `--review`.** It avoids port and shared-database
  collisions between parallel children, but it adds a stage to the runner contract and lengthens
  every epic. Rejected for now: capturing never mutates shared state, so a capture that would
  need to is recorded as not captured, with the reason.
- **Capturing at ship-note time.** Rejected: the reviewer would never see the evidence, and an
  epic's orchestrator would have to start every child's app itself, after integration.
- **Keeping screenshots local and gitignored.** Rejected: GitHub's API cannot attach an image to
  a comment, so a GitHub ship-note could only print a path nobody else can open, and an epic
  child's worktree is removed on integration.
- **An orphan `evidence` branch.** It keeps binaries out of `main`, but it cannot exist in local
  mode (S22) and it adds another writer of remote branches.

## Consequences

Binaries enter the history and never leave it, so a capture is capped: at most three PNGs per
issue, at a fixed 1280×800 viewport. A rework replaces them; the history keeps the earlier ones.
A ship-note embeds an image through its commit SHA only once that commit is pushed — always true
for an epic child in GitHub mode, not necessarily after `/execute-issue`, which commits nothing —
and otherwise prints the path. The implementer produces evidence of its own work, which is why
the evidence informs the Spec axis as a judgement call and never as a hard violation (S2). A
project declares how to capture in `.agents/evidence-recipe.md`, a project-owned file the scaffold
sync seeds where it is absent — not in `AGENTS.md`, which a sync never touches once the project
has edited it, so an existing consumer would never receive a new section there. Until the recipe
is filled in, every ship-note says so.

The number is provisional for consumers, like 0023–0025, until scaffold ADR numbering is settled.

> Raised by: design interrogation on ship-note evidence, 2026-12-13. See
> `.agents/specs/2026-12-13-ship-note-evidence.md`.
