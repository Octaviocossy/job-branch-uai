# Evaluations react to branch events, and a sweep covers a lost one

Closing an Application must cancel its unfinished EvaluacionTecnica (invariant 32), and the two live
in different modules. The `evaluaciones` module listens to the events that `branches` already emits
and applies its own transition, instead of `branches` updating the evaluation inside the
transaction that closes the Application: the lifecycle then has one home, its state classes, and
`branches` does not know that evaluations exist.

## Considered Options

- **One transaction.** The two could never disagree, and this codebase has precedents of a
  repository writing another module's table. Rejected: `branches` would change an evaluation's state
  without going through its state classes, so the rules would live in two places.
- **The event alone.** Events here are emitted after the commit and are not stored, so a crash at
  that moment would leave an unfinished evaluation on a closed Application for good.

## Consequences

- For a moment, a closed Application may still hold an unfinished evaluation. Starting, answering,
  delivering, correcting and issuing a verdict therefore each check that the Application is open.
- The job that closes overdue evaluations every minute also cancels those whose Application is
  closed. That sweep is what makes invariant 32 hold after a crash; it is not redundant with the
  listener.
