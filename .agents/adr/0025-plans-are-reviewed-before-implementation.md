# Every plan passes a plan review before anything implements it

The only agentic review was the review gate, which runs after implementation and checks the diff
against the plan, so a wrong plan was implemented faithfully and then passed. Every plan that
`/planning`, `/create-issue` or `/spec-breakdown` writes now passes a **plan review** first. Two
reviewer processes are dispatched exactly as the review gate's are — through
`run-review-agent.sh`, under `REVIEW_AGENT_EXEC_CMD`, with every source written to disk first and
named by path. The **Code axis** asks whether the proposed code fits the repository and its
standards. The **Business axis** asks whether the plan serves its goal and respects the product's
domain: its design spec or requirement, the product vocabulary, the product invariants and the
ADRs. The review runs on drafts, before an issue is created or a local ID is allocated. A hard
violation pre-selects rework and the human decides, as on the interactive gate. The canonical
procedure is `/review-plan`.

What is reviewed is the plan, never the `/grill` design spec. The spec carries no code, and every
decision in it is the user's own. The plan is written by the agent alone, from the spec or from a
one-line requirement; it is what the implementer executes and what the Spec axis later measures
the diff against.

## Considered Options

- **Reviewing the design spec** at the end of `/grill`, alone or as a second checkpoint.
  Rejected: it holds no proposed code to validate, and a reviewer second-guessing decisions the
  user has just made is a weaker signal than the user.
- **Reusing the Standards and Spec axes on a plan instead of a diff.** Rejected: the business
  check would be split between the Spec axis and the invariants the Standards axis reads, and
  both axes would change meaning under the post-implementation gate that depends on them.
- **One reviewer covering both concerns.** Rejected for the reasons in ADR-0014: one axis can
  mask the other (S3), and a single process hides which axis failed or hung.
- **Reviewing after the issues are created.** Rejected: unreviewed plans would be published,
  every rework round would rewrite published issues, and a rework that merges or splits children
  would collide with the rule against deleting or renumbering a written local issue.
- **One review per child of a breakdown.** Rejected: decomposition errors — a settled decision
  no child covers, two siblings editing one file without a dependency edge, a wrong wave — only
  show across children, and it costs two processes per child.

## Consequences

`/planning`, `/create-issue` and `/spec-breakdown` dispatch external reviewers and wait on a human
decision before they finish. `skip plan-review` at the call site is the only way past it, and
S23 makes skipping it by omission a hard violation. `/spec` pauses twice before execution: at
the plan review, on the drafts, and in Phase 2, on the created breakdown.

The plan review report is an artifact, like the review report (S12): nothing reads it back, and
nothing downstream checks that a plan review ran. `/update-issue` does not re-run it;
`/review-plan` re-reviews any plan on demand.

The number is provisional for consumers, like 0023 and 0024, until scaffold ADR numbering is
settled.

> Raised by: design interrogation on the plan review, 2026-12-13. See
> `.agents/specs/2026-12-13-plan-review.md`.
